// Optional Darkoi sign-in for cloud saves (PLAN item 215).
// The game itself is public. Only /auth/* and /api/saves/* come here, from functions/_middleware.ts.
// Any active Darkoi account may sign in (owner 2026-12-13: "ai có tài khoản Darkoi cũng đăng nhập được").
// Missing settings never block play: the game keeps saving on the device and says cloud saves are off.

import { CALLBACK_PATH, GAME_ORIGIN, authorizeUrl, exchangeCode, revokeTokens } from './darkoiAccounts';
import {
  CHECK_PATH, CHECK_RECHECK_MS, LOGOUT_PATH, OFFLINE_GRACE_MS, PENDING_COOKIE, PENDING_MAX_MS, RECHECK_MS,
  SESSION_COOKIE, SESSION_MAX_MS, json, readPending, readSession, redirect, safeReturnTo, verify, withCookies,
  type GateDeps, type Session,
} from './darkoiGate';
import { cookieHeader, cookieKey, randomToken, readCookie, seal, sha256Base64Url, unseal } from './sealedCookie';
import { page, pages } from './gatePages';
import { handleSaves, isSavesPath, type SaveStore } from './cloudSaves';
import { handleSavesD1, type SaveDb } from './cloudSavesD1';

export const LOGIN_PATH = '/auth/login';

export interface AccountEnv {
  SESSION_SECRET?: string;
  /** Cloud saves in Cloudflare D1 (PLAN item 216); used whenever it is bound. */
  WE_SAVES_DB?: SaveDb;
  /** Older place for saves: the admin page's Workers KV namespace, keys starting with `save:`. Used only without WE_SAVES_DB. */
  WE_ADMIN_KV?: SaveStore;
}

export const isAccountPath = (path: string): boolean => path.startsWith('/auth/') || isSavesPath(path);

const back: { href: string; label: string } = { href: '/', label: 'Back to the game' };
const notSetUp = (): Response =>
  page(503, 'Cloud saves are not set up', ['The game still saves on this device. Signing in needs the SESSION_SECRET setting in Cloudflare Pages.'], [back]);

export async function handleAccount(request: Request, env: AccountEnv, deps: GateDeps): Promise<Response> {
  const url = new URL(request.url);
  const navigation = request.method === 'GET' && !url.pathname.startsWith('/api/') && url.pathname !== CHECK_PATH;

  // Darkoi only knows this address as the way back after sign-in.
  if (url.origin !== GAME_ORIGIN) {
    if (navigation) return redirect(`${GAME_ORIGIN}${url.pathname}${url.search}`, 308);
    return json(200, { state: 'unavailable' });
  }

  const key = await cookieKey(deps.crypto, env.SESSION_SECRET);
  if (!key) return navigation ? notSetUp() : json(503, { state: 'not-configured' });

  const now = deps.now();
  const clearSession = cookieHeader(SESSION_COOKIE, '', 0);
  const clearPending = cookieHeader(PENDING_COOKIE, '', 0);
  const saveSession = async (s: Session): Promise<string> =>
    cookieHeader(SESSION_COOKIE, await seal(deps.crypto, key, SESSION_COOKIE, { v: 1, ...s }), (s.expiresAt - now) / 1000);

  if (url.pathname === LOGIN_PATH) {
    if (request.method !== 'GET') return pages.forbidden();
    const state = randomToken(deps.crypto, 16);
    const verifier = randomToken(deps.crypto, 32);
    const returnTo = safeReturnTo(url.searchParams.get('to') ?? '/');
    const pending = await seal(deps.crypto, key, PENDING_COOKIE, { v: 1, state, verifier, at: now, returnTo });
    return redirect(authorizeUrl(state, await sha256Base64Url(deps.crypto, verifier)), 302, [cookieHeader(PENDING_COOKIE, pending, PENDING_MAX_MS / 1000)]);
  }

  if (url.pathname === CALLBACK_PATH) {
    if (request.method !== 'GET') return pages.forbidden();
    const pending = readPending(await unseal(deps.crypto, key, PENDING_COOKIE, readCookie(request, PENDING_COOKIE)));
    const state = url.searchParams.get('state');
    if (!pending || !state || pending.state !== state || !(now - pending.at >= 0 && now - pending.at <= PENDING_MAX_MS)) {
      return withCookies(pages.signInFailed(), [clearPending]);
    }
    const code = url.searchParams.get('code');
    if (url.searchParams.get('error') || !code) return redirect(pending.returnTo, 303, [clearPending]);
    const tokens = await exchangeCode(deps.fetch, now, code, pending.verifier);
    if (!tokens) return withCookies(pages.signInFailed(), [clearPending]);
    const verdict = await verify(deps, null, tokens, { expiresAt: now + SESSION_MAX_MS, checkedAt: now });
    if (verdict === 'offline') {
      await revokeTokens(deps.fetch, tokens);
      return withCookies(pages.offline(), [clearPending]);
    }
    if (!verdict.ok) {
      if (verdict.revoke) await revokeTokens(deps.fetch, verdict.revoke);
      return withCookies(verdict.response(), [clearPending, clearSession]);
    }
    return redirect(pending.returnTo, 303, [clearPending, await saveSession(verdict.session)]);
  }

  const session = readSession(await unseal(deps.crypto, key, SESSION_COOKIE, readCookie(request, SESSION_COOKIE)));
  const live = session && session.expiresAt > now ? session : null;
  const stale = session && !live ? [clearSession] : [];

  if (url.pathname === LOGOUT_PATH) {
    if (request.method !== 'POST') return pages.forbidden();
    if (!sameSite(request)) return json(403, { error: 'forbidden' });
    if (session) await revokeTokens(deps.fetch, session);
    return json(200, { state: 'signed-out' }, [clearSession]);
  }

  // Asks accounts again when the last answer is old, so a locked account stops syncing.
  const confirm = async (maxAge: number): Promise<{ session: Session; cookies: string[] } | { response: Response }> => {
    if (!live) return { response: json(401, { state: 'signed-out' }, stale) };
    if (now - live.checkedAt < maxAge) return { session: live, cookies: [] };
    const verdict = await verify(deps, null, live, live);
    if (verdict === 'offline') {
      return now - live.checkedAt < OFFLINE_GRACE_MS ? { session: live, cookies: [] } : { response: json(503, { state: 'offline' }) };
    }
    if (!verdict.ok) {
      if (verdict.revoke) await revokeTokens(deps.fetch, verdict.revoke);
      return { response: json(403, { state: 'refused' }, [clearSession]) };
    }
    return { session: verdict.session, cookies: [await saveSession(verdict.session)] };
  };

  if (url.pathname === CHECK_PATH) {
    if (!live) return json(200, { state: 'signed-out' }, stale);
    const result = await confirm(CHECK_RECHECK_MS);
    if ('response' in result) return result.response.status === 401 || result.response.status === 403
      ? json(200, { state: 'signed-out' }, [clearSession])
      : result.response;
    return json(200, { state: 'active', handle: result.session.handle }, result.cookies);
  }

  if (isSavesPath(url.pathname)) {
    if (request.method !== 'GET' && !sameSite(request)) return json(403, { error: 'forbidden' });
    const result = await confirm(RECHECK_MS);
    if ('response' in result) return result.response;
    if (env.WE_SAVES_DB) return withCookies(await handleSavesD1(request, env.WE_SAVES_DB, result.session.playerId, now), result.cookies);
    if (!env.WE_ADMIN_KV) return json(503, { error: 'not-configured' }, result.cookies);
    return withCookies(await handleSaves(request, env.WE_ADMIN_KV, result.session.playerId, now), result.cookies);
  }

  return json(404, { error: 'not-found' });
}

/** Changes only from this site's own pages (no sign-out or save from another site's page). */
function sameSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin === GAME_ORIGIN || (origin === null && request.headers.get('sec-fetch-site') === 'same-origin');
}
