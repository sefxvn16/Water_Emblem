// Server-side calls to the Darkoi account service for the sign-in gate (PLAN item 184).
// Contract: Master-site SiteDesign/10_GAME_INTEGRATION.md and accounts spec R15, R27 (branch cs/game-oidc).
// These calls run on Cloudflare, not in the player's browser, and send no Origin header and no cookie.
// The game never receives an email: who is playing comes only from GET /api/game/session.

export const ACCOUNTS_ORIGIN = 'https://accounts.darkoi.com';
export const CLIENT_ID = 'water-emblem';
export const GAME_ORIGIN = 'https://we.darkoi.com';
export const CALLBACK_PATH = '/auth/callback';
export const REDIRECT_URI = `${GAME_ORIGIN}${CALLBACK_PATH}`;
export const SCOPE = 'openid offline_access';

const AUTHORIZE = `${ACCOUNTS_ORIGIN}/api/auth/oauth2/authorize`;
const TOKEN = `${ACCOUNTS_ORIGIN}/api/auth/oauth2/token`;
const REVOKE = `${ACCOUNTS_ORIGIN}/api/auth/oauth2/revoke`;
const SESSION = `${ACCOUNTS_ORIGIN}/api/game/session`;

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export interface Tokens {
  accessToken: string;
  refreshToken: string | null;
  accessExpiresAt: number;
}

export type Account =
  | { state: 'active'; playerId: string; handle: string }
  | { state: 'locked'; reason: string; expiresAt: string | null }
  | { state: 'anonymous' };

export function authorizeUrl(state: string, challenge: string): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  return `${AUTHORIZE}?${q.toString()}`;
}

const form = (fields: Record<string, string>): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
  body: new URLSearchParams(fields).toString(),
});

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

async function readObject(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await res.json();
    return body !== null && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function tokensFrom(body: Record<string, unknown> | null, now: number, previous: string | null): Tokens | null {
  if (!body || typeof body.access_token !== 'string' || !body.access_token) return null;
  const life = typeof body.expires_in === 'number' && Number.isFinite(body.expires_in) && body.expires_in > 0 ? body.expires_in : 3600;
  return {
    accessToken: body.access_token,
    refreshToken: typeof body.refresh_token === 'string' && body.refresh_token ? body.refresh_token : previous,
    accessExpiresAt: now + life * 1000,
  };
}

/** Trades an authorization code for tokens; null when accounts refuses or cannot be reached. */
export async function exchangeCode(fetch: Fetcher, now: number, code: string, verifier: string): Promise<Tokens | null> {
  try {
    const res = await fetch(TOKEN, form({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI, client_id: CLIENT_ID, code_verifier: verifier }));
    return res.ok ? tokensFrom(await readObject(res), now, null) : null;
  } catch {
    return null;
  }
}

/** A new access token. `refused` tells a refusal (sign out) apart from a network problem. */
export async function refreshTokens(fetch: Fetcher, now: number, tokens: Tokens): Promise<{ tokens: Tokens | null; refused: boolean }> {
  if (!tokens.refreshToken) return { tokens: null, refused: true };
  let res: Response;
  try {
    res = await fetch(TOKEN, form({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken, client_id: CLIENT_ID }));
  } catch {
    return { tokens: null, refused: false };
  }
  if (!res.ok) return { tokens: null, refused: res.status === 400 || res.status === 401 };
  const next = tokensFrom(await readObject(res), now, tokens.refreshToken);
  return { tokens: next, refused: false };
}

/** The contract's three answers; 'unauthorized' for a refused token and 'offline' when accounts cannot answer. */
export async function askSession(fetch: Fetcher, accessToken: string): Promise<Account | { state: 'unauthorized' } | { state: 'offline' }> {
  let res: Response;
  try {
    res = await fetch(SESSION, { headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' } });
  } catch {
    return { state: 'offline' };
  }
  if (res.status === 401) return { state: 'unauthorized' };
  if (!res.ok) return { state: 'offline' };
  const body = await readObject(res);
  if (!body) return { state: 'offline' };
  const player = body.player;
  if (body.state === 'active' && player !== null && typeof player === 'object' && !Array.isArray(player)) {
    const p = player as Record<string, unknown>;
    if (typeof p.playerId === 'string' && p.playerId) return { state: 'active', playerId: p.playerId, handle: text(p.handle) };
  }
  if (body.state === 'locked') {
    const lock = body.lock !== null && typeof body.lock === 'object' && !Array.isArray(body.lock) ? (body.lock as Record<string, unknown>) : {};
    return { state: 'locked', reason: text(lock.reason), expiresAt: typeof lock.expiresAt === 'string' ? lock.expiresAt : null };
  }
  if (body.state === 'anonymous') return { state: 'anonymous' };
  return { state: 'offline' };
}

/** Revokes both tokens; failures are ignored because the game forgets the tokens either way. */
export async function revokeTokens(fetch: Fetcher, tokens: Tokens): Promise<void> {
  const revoke = (token: string, hint: string) =>
    fetch(REVOKE, form({ token, token_type_hint: hint, client_id: CLIENT_ID })).catch(() => null);
  await Promise.all([
    tokens.refreshToken ? revoke(tokens.refreshToken, 'refresh_token') : null,
    revoke(tokens.accessToken, 'access_token'),
  ]);
}
