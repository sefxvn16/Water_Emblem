// Darkoi sign-in gate for the hosted game (PLAN item 184).
// Runs as Cloudflare Pages middleware (functions/_middleware.ts) in front of every file of the site,
// so nothing of the game is served until the server has seen a Darkoi sign-in for a player on the
// ALLOWED_PLAYER_IDS list. It fails closed: missing settings, a forged cookie or a refused token
// never reach the game. Local `npm run dev`, `vite preview` and CI do not run it.

import {
  CALLBACK_PATH, GAME_ORIGIN, askSession, authorizeUrl, exchangeCode, refreshTokens, revokeTokens,
  type Account, type Fetcher, type Tokens,
} from './darkoiAccounts';
import { cookieHeader, cookieKey, randomToken, readCookie, seal, sha256Base64Url, unseal } from './sealedCookie';
import { SECURITY_HEADERS, lockDay, pages } from './gatePages';

export const SESSION_COOKIE = '__Host-we-session';
export const PENDING_COOKIE = '__Host-we-pending';
export const CHECK_PATH = '/auth/check';
export const LOGOUT_PATH = '/auth/logout';

export const PENDING_MAX_MS = 15 * 60 * 1000;
/** A session lives as long as the refresh token: 30 days (accounts R27). */
export const SESSION_MAX_MS = 30 * 24 * 60 * 60 * 1000;
/** Page loads ask accounts again after this long, so a lock takes effect without signing in again. */
export const RECHECK_MS = 5 * 60 * 1000;
/** The game's own background check asks accounts again after this long. */
export const CHECK_RECHECK_MS = 60 * 1000;
/** While accounts cannot be reached, a session checked this recently still opens the game. */
export const OFFLINE_GRACE_MS = 60 * 60 * 1000;

export interface GateEnv {
  SESSION_SECRET?: string;
  ALLOWED_PLAYER_IDS?: string;
}

export interface GateDeps {
  fetch: Fetcher;
  now: () => number;
  crypto: Crypto;
}

export interface Session extends Tokens {
  playerId: string;
  handle: string;
  checkedAt: number;
  expiresAt: number;
}

export interface Pending {
  state: string;
  verifier: string;
  at: number;
  returnTo: string;
}

export function allowedPlayers(raw: string | undefined): Set<string> {
  return new Set((raw ?? '').split(/[\s,]+/).map((s) => s.trim()).filter((s) => s.length > 0));
}

/** Only a path on this site, never another host and never the sign-in routes themselves. */
export function safeReturnTo(path: string): string {
  if (path.length > 2048 || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\') || path.startsWith('/auth/')) return '/';
  return path;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export function readSession(v: Record<string, unknown> | null): Session | null {
  if (!v || v.v !== 1) return null;
  const playerId = str(v.playerId), accessToken = str(v.accessToken), handle = str(v.handle);
  const accessExpiresAt = num(v.accessExpiresAt), checkedAt = num(v.checkedAt), expiresAt = num(v.expiresAt);
  const refreshToken = v.refreshToken === null ? null : str(v.refreshToken);
  if (!playerId || !accessToken || handle === null || accessExpiresAt === null || checkedAt === null || expiresAt === null) return null;
  if (v.refreshToken !== null && refreshToken === null) return null;
  return { playerId, handle, accessToken, refreshToken, accessExpiresAt, checkedAt, expiresAt };
}

export function readPending(v: Record<string, unknown> | null): Pending | null {
  if (!v || v.v !== 1) return null;
  const state = str(v.state), verifier = str(v.verifier), returnTo = str(v.returnTo), at = num(v.at);
  return state && verifier && returnTo !== null && at !== null ? { state, verifier, at, returnTo: safeReturnTo(returnTo) } : null;
}

const isNavigation = (request: Request): boolean =>
  request.method === 'GET' &&
  (request.headers.get('sec-fetch-mode') === 'navigate' || (request.headers.get('accept') ?? '').includes('text/html'));

export function withCookies(response: Response, cookies: string[]): Response {
  if (cookies.length === 0) return response;
  const out = new Response(response.body, response);
  for (const c of cookies) out.headers.append('Set-Cookie', c);
  return out;
}

export function redirect(location: string, status: 302 | 303 | 308, cookies: string[] = []): Response {
  const res = new Response(null, { status, headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  return withCookies(res, cookies);
}

export function json(status: number, body: object, cookies: string[] = []): Response {
  return withCookies(new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, 'Content-Type': 'application/json' } }), cookies);
}

/** The game's files, marked private so no shared cache keeps a copy meant for a signed-in player. */
function privateCopy(response: Response, cookies: string[]): Response {
  const out = new Response(response.body, response);
  out.headers.set('Cache-Control', 'private, no-cache');
  for (const c of cookies) out.headers.append('Set-Cookie', c);
  return out;
}

export type Verdict =
  | { ok: true; session: Session }
  | { ok: false; response: () => Response; revoke: Tokens | null };

/** Asks accounts who holds these tokens and whether they may play; refreshes the access token when needed.
 * `allowed` null lets any active Darkoi account in (cloud saves, PLAN item 215). */
export async function verify(deps: GateDeps, allowed: Set<string> | null, tokens: Tokens, base: { expiresAt: number; checkedAt: number }): Promise<Verdict | 'offline'> {
  const now = deps.now();
  let current = tokens;
  if (current.accessExpiresAt <= now + 30_000) {
    const r = await refreshTokens(deps.fetch, now, current);
    if (r.refused) return { ok: false, response: () => pages.signInFailed(), revoke: null };
    if (!r.tokens) return 'offline';
    current = r.tokens;
  }
  let answer = await askSession(deps.fetch, current.accessToken);
  if (answer.state === 'unauthorized') {
    const r = await refreshTokens(deps.fetch, now, current);
    if (r.refused) return { ok: false, response: () => pages.signInFailed(), revoke: null };
    if (!r.tokens) return 'offline';
    current = r.tokens;
    answer = await askSession(deps.fetch, current.accessToken);
    if (answer.state === 'unauthorized') return { ok: false, response: () => pages.signInFailed(), revoke: null };
  }
  if (answer.state === 'offline') return 'offline';
  return judge(answer, allowed, current, { expiresAt: base.expiresAt, checkedAt: now });
}

function judge(account: Account, allowed: Set<string> | null, tokens: Tokens, times: { expiresAt: number; checkedAt: number }): Verdict {
  if (account.state === 'locked') {
    return { ok: false, response: () => pages.locked(account.reason, lockDay(account.expiresAt)), revoke: tokens };
  }
  if (account.state === 'anonymous') return { ok: false, response: () => pages.unfinished(), revoke: tokens };
  if (allowed && !allowed.has(account.playerId)) return { ok: false, response: () => pages.notAllowed(account.handle), revoke: tokens };
  return { ok: true, session: { ...tokens, playerId: account.playerId, handle: account.handle, ...times } };
}

export async function handleRequest(request: Request, env: GateEnv, next: () => Promise<Response>, deps: GateDeps): Promise<Response> {
  const url = new URL(request.url);

  // One address only: it is the only callback address registered with accounts.
  if (url.origin !== GAME_ORIGIN) return redirect(`${GAME_ORIGIN}${url.pathname}${url.search}`, 308);

  const key = await cookieKey(deps.crypto, env.SESSION_SECRET);
  const allowed = allowedPlayers(env.ALLOWED_PLAYER_IDS);
  if (!key || allowed.size === 0) return pages.notConfigured();

  const clearSession = cookieHeader(SESSION_COOKIE, '', 0);
  const clearPending = cookieHeader(PENDING_COOKIE, '', 0);
  const now = deps.now();

  const saveSession = async (s: Session): Promise<string> =>
    cookieHeader(SESSION_COOKIE, await seal(deps.crypto, key, SESSION_COOKIE, { v: 1, ...s }), (s.expiresAt - now) / 1000);

  const refuse = async (verdict: Extract<Verdict, { ok: false }>, extra: string[] = []): Promise<Response> => {
    if (verdict.revoke) await revokeTokens(deps.fetch, verdict.revoke);
    return withCookies(verdict.response(), [clearSession, ...extra]);
  };

  if (url.pathname === CALLBACK_PATH) {
    if (request.method !== 'GET') return pages.forbidden();
    const pending = readPending(await unseal(deps.crypto, key, PENDING_COOKIE, readCookie(request, PENDING_COOKIE)));
    const state = url.searchParams.get('state');
    if (!pending || !state || pending.state !== state || !(now - pending.at >= 0 && now - pending.at <= PENDING_MAX_MS)) {
      return withCookies(pages.signInFailed(), [clearPending]);
    }
    const code = url.searchParams.get('code');
    if (url.searchParams.get('error') || !code) return withCookies(pages.cancelled(), [clearPending]);
    const tokens = await exchangeCode(deps.fetch, now, code, pending.verifier);
    if (!tokens) return withCookies(pages.signInFailed(), [clearPending]);
    const verdict = await verify(deps, allowed, tokens, { expiresAt: now + SESSION_MAX_MS, checkedAt: now });
    if (verdict === 'offline') {
      await revokeTokens(deps.fetch, tokens);
      return withCookies(pages.offline(), [clearPending]);
    }
    if (!verdict.ok) return refuse(verdict, [clearPending]);
    return redirect(pending.returnTo, 303, [clearPending, await saveSession(verdict.session)]);
  }

  const session = readSession(await unseal(deps.crypto, key, SESSION_COOKIE, readCookie(request, SESSION_COOKIE)));
  const live = session && session.expiresAt > now && allowed.has(session.playerId) ? session : null;

  if (url.pathname === LOGOUT_PATH) {
    if (request.method === 'GET') return pages.signOutAsk();
    if (request.method !== 'POST') return pages.forbidden();
    // Only this site's own form may sign out (no sign-out from another site's page).
    const origin = request.headers.get('origin');
    const sameSite = origin === GAME_ORIGIN || (origin === null && request.headers.get('sec-fetch-site') === 'same-origin');
    if (!sameSite) return pages.forbidden();
    if (session) await revokeTokens(deps.fetch, session);
    return withCookies(pages.signedOut(), [clearSession]);
  }

  if (url.pathname === CHECK_PATH) {
    if (!live) return json(401, { state: 'signed-out' }, session ? [clearSession] : []);
    if (now - live.checkedAt < CHECK_RECHECK_MS) return json(200, { state: 'active', handle: live.handle });
    const verdict = await verify(deps, allowed, live, live);
    if (verdict === 'offline') {
      return now - live.checkedAt < OFFLINE_GRACE_MS ? json(200, { state: 'active', handle: live.handle }) : json(503, { state: 'offline' });
    }
    if (!verdict.ok) {
      if (verdict.revoke) await revokeTokens(deps.fetch, verdict.revoke);
      return json(403, { state: 'refused' }, [clearSession]);
    }
    return json(200, { state: 'active', handle: verdict.session.handle }, [await saveSession(verdict.session)]);
  }

  if (live) {
    if (!isNavigation(request) || now - live.checkedAt < RECHECK_MS) return privateCopy(await next(), []);
    const verdict = await verify(deps, allowed, live, live);
    if (verdict === 'offline') return now - live.checkedAt < OFFLINE_GRACE_MS ? privateCopy(await next(), []) : pages.offline();
    if (!verdict.ok) return refuse(verdict);
    return privateCopy(await next(), [await saveSession(verdict.session)]);
  }

  // No session: a page load goes to Darkoi to sign in; anything else is refused.
  const stale = session ? [clearSession] : [];
  if (!isNavigation(request)) {
    return withCookies(new Response('Sign-in required', { status: 401, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' } }), stale);
  }
  const state = randomToken(deps.crypto, 16);
  const verifier = randomToken(deps.crypto, 32);
  const pending = await seal(deps.crypto, key, PENDING_COOKIE, { v: 1, state, verifier, at: now, returnTo: safeReturnTo(`${url.pathname}${url.search}`) });
  return redirect(authorizeUrl(state, await sha256Base64Url(deps.crypto, verifier)), 302, [...stale, cookieHeader(PENDING_COOKIE, pending, PENDING_MAX_MS / 1000)]);
}
