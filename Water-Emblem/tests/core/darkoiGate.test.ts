// PLAN item 184: Darkoi sign-in gate in front of the hosted game (server/darkoiGate.ts).
import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import {
  CHECK_PATH, LOGOUT_PATH, PENDING_COOKIE, RECHECK_MS, SESSION_COOKIE, handleRequest, safeReturnTo, type GateEnv,
} from '../../server/darkoiGate';
import { CLIENT_ID, REDIRECT_URI } from '../../server/darkoiAccounts';
import { cookieKey, seal } from '../../server/sealedCookie';
import { onRequest } from '../../functions/_middleware';

const crypto = webcrypto as unknown as Crypto;
const SITE = 'https://we.darkoi.com';
const OWNER = 'p_owner';
const ENV: GateEnv = { SESSION_SECRET: 'x'.repeat(48), ALLOWED_PLAYER_IDS: `${OWNER}, p_friend` };
const T0 = Date.UTC(2026, 11, 12, 15, 0, 0);

interface Call { url: string; init: RequestInit | undefined; body: URLSearchParams | null }

const json = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const active = (playerId = OWNER) => json(200, { state: 'active', player: { playerId, handle: 'chosen', avatarUrl: 'x', locale: 'vi' } });
const tokens = (access = 'at-1', refresh = 'rt-1') => json(200, { access_token: access, refresh_token: refresh, expires_in: 3600, id_token: 'idt' });

/** A fake accounts.darkoi.com: answers in order per endpoint, records every call. */
function accounts(answers: { token?: Response[]; session?: Response[]; revoke?: Response[] } = {}) {
  const calls: Call[] = [];
  const queue = { token: [...(answers.token ?? [])], session: [...(answers.session ?? [])], revoke: [...(answers.revoke ?? [])] };
  const fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    const body = typeof init?.body === 'string' ? new URLSearchParams(init.body) : null;
    calls.push({ url, init, body });
    const which = url.endsWith('/oauth2/token') ? 'token' : url.endsWith('/api/game/session') ? 'session' : url.endsWith('/oauth2/revoke') ? 'revoke' : null;
    if (!which) throw new Error(`unexpected call ${url}`);
    const next = queue[which].shift();
    return next ?? (which === 'revoke' ? new Response(null, { status: 200 }) : Promise.reject(new Error('offline')));
  };
  return { calls, fetch };
}

function nav(path: string, cookies: Record<string, string> = {}, extra: Record<string, string> = {}, method = 'GET', origin = SITE): Request {
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
  return new Request(`${origin}${path}`, {
    method,
    headers: { 'sec-fetch-mode': 'navigate', accept: 'text/html', ...(cookie ? { cookie } : {}), ...extra },
  });
}

function asset(path: string, cookies: Record<string, string> = {}): Request {
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
  return new Request(`${SITE}${path}`, { headers: { 'sec-fetch-mode': 'no-cors', accept: '*/*', ...(cookie ? { cookie } : {}) } });
}

const setCookies = (res: Response) => res.headers.getSetCookie();
const cookieValue = (res: Response, name: string) => {
  const line = setCookies(res).find((c) => c.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).split(';')[0] ?? '' : null;
};

function game() {
  let served = 0;
  return {
    next: async () => { served += 1; return new Response('<html>game</html>', { headers: { 'content-type': 'text/html', 'cache-control': 'public, max-age=0' } }); },
    get served() { return served; },
  };
}

const run = (req: Request, fake: ReturnType<typeof accounts>, g = game(), env = ENV, now = T0) =>
  handleRequest(req, env, g.next, { fetch: fake.fetch, now: () => now, crypto });

async function sessionCookie(over: Partial<Record<string, unknown>> = {}): Promise<string> {
  const key = await cookieKey(crypto, ENV.SESSION_SECRET);
  if (!key) throw new Error('no key');
  return seal(crypto, key, SESSION_COOKIE, {
    v: 1, playerId: OWNER, handle: 'chosen', accessToken: 'at-1', refreshToken: 'rt-1',
    accessExpiresAt: T0 + 3_000_000, checkedAt: T0, expiresAt: T0 + 86_400_000, ...over,
  });
}

/** Runs the start of a sign-in and returns what the callback needs. */
async function startSignIn(path = '/?play-stage') {
  const fake = accounts();
  const res = await run(nav(path), fake);
  const location = new URL(res.headers.get('location') ?? '');
  return { res, location, state: location.searchParams.get('state') ?? '', pending: cookieValue(res, PENDING_COOKIE) ?? '' };
}

describe('PLAN 184: the game is only served after a Darkoi sign-in', () => {
  it('a page load without a session goes to accounts.darkoi.com with PKCE, and the game is not served', async () => {
    const g = game();
    const res = await run(nav('/?editor'), accounts(), g);
    expect(res.status).toBe(302);
    const to = new URL(res.headers.get('location') ?? '');
    expect(to.origin + to.pathname).toBe('https://accounts.darkoi.com/api/auth/oauth2/authorize');
    expect(to.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(to.searchParams.get('redirect_uri')).toBe('https://we.darkoi.com/auth/callback');
    expect(to.searchParams.get('scope')).toBe('openid offline_access');
    expect(to.searchParams.get('response_type')).toBe('code');
    expect(to.searchParams.get('code_challenge_method')).toBe('S256');
    expect(to.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(to.searchParams.get('state')).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const pending = setCookies(res).find((c) => c.startsWith(`${PENDING_COOKIE}=`)) ?? '';
    expect(pending).toMatch(/; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=900$/);
    expect(g.served).toBe(0);
  });

  it('files fetched without a session get 401, not the game', async () => {
    const g = game();
    const res = await run(asset('/assets/index.js'), accounts(), g);
    expect(res.status).toBe(401);
    expect(g.served).toBe(0);
  });

  it('missing or weak settings keep everyone out', async () => {
    for (const env of [{}, { SESSION_SECRET: 'short', ALLOWED_PLAYER_IDS: OWNER }, { SESSION_SECRET: 'x'.repeat(48), ALLOWED_PLAYER_IDS: ' , ' }]) {
      const g = game();
      const res = await run(nav('/', { [SESSION_COOKIE]: await sessionCookie() }), accounts(), g, env);
      expect(res.status).toBe(503);
      expect(g.served).toBe(0);
    }
  });

  it('other addresses (pages.dev, previews) are sent to we.darkoi.com', async () => {
    for (const origin of ['https://water-emblem.pages.dev', 'https://abc123.water-emblem.pages.dev']) {
      const res = await run(nav('/?admin', {}, {}, 'GET', origin), accounts());
      expect(res.status).toBe(308);
      expect(res.headers.get('location')).toBe('https://we.darkoi.com/?admin');
    }
  });

  it('a full sign-in for an allowed player trades the code on the server and opens the page asked for', async () => {
    const start = await startSignIn('/?play-stage');
    const fake = accounts({ token: [tokens()], session: [active()] });
    const res = await run(nav(`/auth/callback?code=c-1&state=${start.state}`, { [PENDING_COOKIE]: start.pending }), fake);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/?play-stage');
    const tokenCall = fake.calls[0];
    expect(tokenCall?.body?.get('grant_type')).toBe('authorization_code');
    expect(tokenCall?.body?.get('code')).toBe('c-1');
    expect(tokenCall?.body?.get('client_id')).toBe(CLIENT_ID);
    expect(tokenCall?.body?.get('redirect_uri')).toBe(REDIRECT_URI);
    const challenge = start.location.searchParams.get('code_challenge');
    const verifier = tokenCall?.body?.get('code_verifier') ?? '';
    const digest = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))).toString('base64url');
    expect(digest).toBe(challenge);
    const sessionCall = fake.calls[1];
    const headers = new Headers(sessionCall?.init?.headers);
    expect(headers.get('authorization')).toBe('Bearer at-1');
    expect(headers.has('origin')).toBe(false);
    expect(headers.has('cookie')).toBe(false);
    const session = setCookies(res).find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? '';
    expect(session).toMatch(/; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000$/);
    expect(session).not.toContain('at-1');
    expect(setCookies(res).some((c) => c.startsWith(`${PENDING_COOKIE}=;`) && c.endsWith('Max-Age=0'))).toBe(true);

    const g = game();
    const page = await run(nav('/', { [SESSION_COOKIE]: cookieValue(res, SESSION_COOKIE) ?? '' }), accounts(), g);
    expect(page.status).toBe(200);
    expect(g.served).toBe(1);
    expect(page.headers.get('cache-control')).toBe('private, no-cache');
  });

  it('a Darkoi account that is not on the list is refused and its tokens are revoked', async () => {
    const start = await startSignIn('/');
    const fake = accounts({ token: [tokens()], session: [active('p_stranger')] });
    const res = await run(nav(`/auth/callback?code=c-1&state=${start.state}`, { [PENDING_COOKIE]: start.pending }), fake);
    expect(res.status).toBe(403);
    expect(await res.text()).toContain('not on this game');
    expect(cookieValue(res, SESSION_COOKIE)).toBe('');
    expect(fake.calls.filter((c) => c.url.endsWith('/oauth2/revoke')).map((c) => c.body?.get('token')).sort()).toEqual(['at-1', 'rt-1']);
  });

  it('a locked account is refused with the reason and end date', async () => {
    const start = await startSignIn('/');
    const fake = accounts({ token: [tokens()], session: [json(200, { state: 'locked', lock: { reason: 'Spam <b>', expiresAt: '2027-01-05T00:00:00Z' } })] });
    const res = await run(nav(`/auth/callback?code=c-1&state=${start.state}`, { [PENDING_COOKIE]: start.pending }), fake);
    expect(res.status).toBe(403);
    const html = await res.text();
    expect(html).toContain('Reason: Spam &lt;b&gt;');
    expect(html).toContain('Locked until 2027-01-05.');
    expect(cookieValue(res, SESSION_COOKIE)).toBe('');
  });

  it('a callback with another state, an old request or no request never trades the code', async () => {
    const start = await startSignIn('/');
    const cases = [
      { req: nav(`/auth/callback?code=c-1&state=wrong`, { [PENDING_COOKIE]: start.pending }), now: T0 },
      { req: nav(`/auth/callback?code=c-1&state=${start.state}`, { [PENDING_COOKIE]: start.pending }), now: T0 + 16 * 60 * 1000 },
      { req: nav(`/auth/callback?code=c-1&state=${start.state}`), now: T0 },
      { req: nav(`/auth/callback?code=c-1&state=${start.state}`, { [PENDING_COOKIE]: start.pending.slice(0, -2) + 'AA' }), now: T0 },
    ];
    for (const c of cases) {
      const fake = accounts({ token: [tokens()], session: [active()] });
      const res = await run(c.req, fake, game(), ENV, c.now);
      expect(res.status).toBe(400);
      expect(fake.calls).toHaveLength(0);
      expect(cookieValue(res, SESSION_COOKIE)).toBeNull();
    }
  });

  it('a forged or altered session cookie does not open the game', async () => {
    const real = await sessionCookie();
    const key = await cookieKey(crypto, ENV.SESSION_SECRET);
    if (!key) throw new Error('no key');
    const pendingAsSession = await seal(crypto, key, PENDING_COOKIE, { v: 1, playerId: OWNER, handle: '', accessToken: 'a', refreshToken: null, accessExpiresAt: T0 + 1e7, checkedAt: T0, expiresAt: T0 + 1e7 });
    const otherSecret = await cookieKey(crypto, 'y'.repeat(48));
    if (!otherSecret) throw new Error('no key');
    const foreign = await seal(crypto, otherSecret, SESSION_COOKIE, { v: 1, playerId: OWNER });
    for (const value of [real.slice(0, -3) + 'AAA', pendingAsSession, foreign, 'not-a-cookie']) {
      const g = game();
      const res = await run(asset('/assets/index.js', { [SESSION_COOKIE]: value }), accounts(), g);
      expect(res.status).toBe(401);
      expect(g.served).toBe(0);
    }
  });

  it('a player removed from the list loses access at once, even with a valid session', async () => {
    const g = game();
    const res = await run(asset('/assets/index.js', { [SESSION_COOKIE]: await sessionCookie() }), accounts(), g, { ...ENV, ALLOWED_PLAYER_IDS: 'p_friend' });
    expect(res.status).toBe(401);
    expect(g.served).toBe(0);
  });

  it('after 5 minutes a page load asks accounts again; a lock found then stops the game', async () => {
    const fake = accounts({ session: [json(200, { state: 'locked', lock: { reason: 'r', expiresAt: null } })] });
    const g = game();
    const res = await run(nav('/', { [SESSION_COOKIE]: await sessionCookie() }), fake, g, ENV, T0 + RECHECK_MS + 1);
    expect(res.status).toBe(403);
    expect(await res.text()).toContain('The lock has no end date.');
    expect(g.served).toBe(0);
    expect(cookieValue(res, SESSION_COOKIE)).toBe('');
  });

  it('an expired access token is refreshed before asking who is playing', async () => {
    const fake = accounts({ token: [tokens('at-2', 'rt-2')], session: [active()] });
    const g = game();
    const res = await run(nav('/', { [SESSION_COOKIE]: await sessionCookie({ accessExpiresAt: T0 }) }), fake, g, ENV, T0 + RECHECK_MS + 1);
    expect(res.status).toBe(200);
    expect(g.served).toBe(1);
    expect(fake.calls[0]?.body?.get('grant_type')).toBe('refresh_token');
    expect(fake.calls[0]?.body?.get('refresh_token')).toBe('rt-1');
    expect(new Headers(fake.calls[1]?.init?.headers).get('authorization')).toBe('Bearer at-2');
    expect(cookieValue(res, SESSION_COOKIE)).toBeTruthy();
  });

  it('a refused refresh token ends the session', async () => {
    const fake = accounts({ token: [json(400, { error: 'invalid_grant' })] });
    const g = game();
    const res = await run(nav('/', { [SESSION_COOKIE]: await sessionCookie({ accessExpiresAt: T0 }) }), fake, g, ENV, T0 + RECHECK_MS + 1);
    expect(res.status).toBe(400);
    expect(g.served).toBe(0);
    expect(cookieValue(res, SESSION_COOKIE)).toBe('');
  });

  it('when accounts cannot be reached, a session checked within the hour still plays; an older one does not', async () => {
    const recent = await run(nav('/', { [SESSION_COOKIE]: await sessionCookie() }), accounts(), game(), ENV, T0 + 30 * 60 * 1000);
    expect(recent.status).toBe(200);
    const old = await run(nav('/', { [SESSION_COOKIE]: await sessionCookie() }), accounts(), game(), ENV, T0 + 61 * 60 * 1000);
    expect(old.status).toBe(503);
  });

  it('the background check answers in JSON and reports a refusal', async () => {
    const ok = await run(new Request(`${SITE}${CHECK_PATH}`, { headers: { cookie: `${SESSION_COOKIE}=${await sessionCookie()}` } }), accounts());
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ state: 'active', handle: 'chosen' });
    const none = await run(new Request(`${SITE}${CHECK_PATH}`), accounts());
    expect(none.status).toBe(401);
    expect(none.headers.get('content-type')).toBe('application/json');
    const fake = accounts({ session: [active('p_gone')] });
    const gone = await run(new Request(`${SITE}${CHECK_PATH}`, { headers: { cookie: `${SESSION_COOKIE}=${await sessionCookie()}` } }), fake, game(), ENV, T0 + 61_000);
    expect(gone.status).toBe(403);
  });

  it('sign out works only from this site, revokes both tokens and clears the session', async () => {
    const cookie = { [SESSION_COOKIE]: await sessionCookie() };
    const cross = await run(nav(LOGOUT_PATH, cookie, { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }, 'POST'), accounts());
    expect(cross.status).toBe(403);
    expect(cookieValue(cross, SESSION_COOKIE)).toBeNull();
    const fake = accounts();
    const res = await run(nav(LOGOUT_PATH, cookie, { origin: SITE, 'sec-fetch-site': 'same-origin' }, 'POST'), fake);
    expect(res.status).toBe(200);
    expect(cookieValue(res, SESSION_COOKIE)).toBe('');
    expect(fake.calls.map((c) => c.body?.get('token')).sort()).toEqual(['at-1', 'rt-1']);
    expect(fake.calls.every((c) => c.body?.get('client_id') === CLIENT_ID)).toBe(true);
  });

  it('only paths on this site are used after sign-in', () => {
    expect(safeReturnTo('/?editor')).toBe('/?editor');
    expect(safeReturnTo('//evil.example/x')).toBe('/');
    expect(safeReturnTo('/\\evil.example')).toBe('/');
    expect(safeReturnTo('https://evil.example')).toBe('/');
    expect(safeReturnTo('/auth/logout')).toBe('/');
  });

  it('the Cloudflare Pages entry point serves the game without a sign-in (PLAN 214, 215)', async () => {
    const res = await onRequest({ request: asset('/assets/index.js'), env: ENV, next: async () => new Response('game') });
    expect(res.status).toBe(200);
  });
});
