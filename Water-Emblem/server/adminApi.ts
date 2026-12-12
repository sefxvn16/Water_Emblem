// The admin page's server side on Cloudflare Pages (PLAN item 210).
// Every request to /admin and /api/admin/* comes here from functions/_middleware.ts, never
// through the player sign-in. Each one must carry a valid Cloudflare Access token for an
// email on ADMIN_EMAILS (server/accessAuth.ts); missing settings refuse everything.
// The record (names, pictures, numbers) is kept in Workers KV, binding WE_ADMIN_KV:
// one current record and the one before it, so the last save can be undone.

import type { JWTVerifyGetKey } from 'jose';
import { checkAdminPack, type AdminPack } from '../src/core/content/adminPack';
import { adminBases } from '../src/content/contentSources';
import { ADMIN_API, ADMIN_PATH, ADMIN_RESTORE_API } from '../src/content/adminPaths';
import { accessConfig, remoteKeys, verifyAccess, type AccessEnv } from './accessAuth';
import { GAME_ORIGIN } from './darkoiAccounts';
import { SECURITY_HEADERS, page } from './gatePages';

/** The part of a Workers KV namespace this file uses. */
export interface AdminStore {
  get(key: string, type: 'text'): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface AdminEnv extends AccessEnv {
  WE_ADMIN_KV?: AdminStore;
}

export interface AdminDeps {
  now: () => number;
  /** Public keys of the Access team; tests pass local keys. */
  keys?: (issuer: string) => JWTVerifyGetKey;
}

export const RECORD_KEY = 'admin-record';
export const PREVIOUS_KEY = 'admin-record-previous';
/** A Workers KV value may be 25 MiB; keep well under it. */
export const MAX_BODY_BYTES = 20 * 1024 * 1024;

export interface StoredRecord {
  readonly pack: AdminPack;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

function json(status: number, body: object): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' } });
}

const refuse = (status: number, error: string): Response => json(status, { error });

/** A stored record, or null when there is none or it cannot be read (then it is treated as none). */
export async function readRecord(store: AdminStore, key = RECORD_KEY): Promise<StoredRecord | null> {
  const text = await store.get(key, 'text');
  if (text === null) return null;
  try {
    const raw: unknown = JSON.parse(text);
    if (typeof raw !== 'object' || raw === null) return null;
    const record = raw as Record<string, unknown>;
    const checked = checkAdminPack(record.pack, adminBases);
    if (!checked.ok || typeof record.updatedAt !== 'string' || typeof record.updatedBy !== 'string') return null;
    return { pack: checked.pack, updatedAt: record.updatedAt, updatedBy: record.updatedBy };
  } catch {
    return null;
  }
}

/** Writes must come from the admin page itself, never from another site's page. */
function sameSiteWrite(request: Request): boolean {
  if (request.headers.get('origin') !== GAME_ORIGIN) return false;
  const site = request.headers.get('sec-fetch-site');
  return site === null || site === 'same-origin';
}

async function readBody(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  const text = await request.text();
  return new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES ? null : text;
}

async function save(request: Request, store: AdminStore, email: string, now: number): Promise<Response> {
  if (!sameSiteWrite(request)) return refuse(403, 'cross-site');
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return refuse(415, 'json-only');
  const text = await readBody(request);
  if (text === null) return refuse(413, 'too-large');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, 'not-json');
  }
  if (typeof body !== 'object' || body === null) return refuse(400, 'not-json');
  const { pack, baseUpdatedAt } = body as { pack?: unknown; baseUpdatedAt?: unknown };
  const checked = checkAdminPack(pack, adminBases);
  if (!checked.ok) return json(422, { error: 'invalid', detail: checked.error });
  const current = await readRecord(store);
  // The page says which record it started from; a newer one (another tab, another device) is not overwritten.
  if ((current?.updatedAt ?? null) !== (typeof baseUpdatedAt === 'string' ? baseUpdatedAt : null)) {
    return json(409, { error: 'stale', updatedAt: current?.updatedAt ?? null });
  }
  const record: StoredRecord = { pack: checked.pack, updatedAt: new Date(now).toISOString(), updatedBy: email };
  const previous = await store.get(RECORD_KEY, 'text');
  if (previous !== null) await store.put(PREVIOUS_KEY, previous);
  await store.put(RECORD_KEY, JSON.stringify(record));
  return json(200, { updatedAt: record.updatedAt, updatedBy: email, hasPrevious: previous !== null });
}

async function restore(request: Request, store: AdminStore, email: string, now: number): Promise<Response> {
  if (!sameSiteWrite(request)) return refuse(403, 'cross-site');
  const previous = await readRecord(store, PREVIOUS_KEY);
  if (!previous) return refuse(404, 'no-previous');
  const current = await store.get(RECORD_KEY, 'text');
  const record: StoredRecord = { pack: previous.pack, updatedAt: new Date(now).toISOString(), updatedBy: email };
  await store.put(RECORD_KEY, JSON.stringify(record));
  if (current !== null) await store.put(PREVIOUS_KEY, current);
  return json(200, { updatedAt: record.updatedAt, updatedBy: email, pack: record.pack, hasPrevious: current !== null });
}

/** Files the admin page loads from outside /admin: the built scripts and the game's pictures. */
export const ADMIN_ASSET_PREFIXES = ['/assets/', '/avatars/', '/maps/', '/icons/', '/audio/'] as const;

/**
 * The admin page's scripts and pictures sit outside /admin, behind the player sign-in.
 * The owner signed in to Access may load them too: the Access cookie is checked like the header
 * (signature, issuer, audience, admin email). Only GET of these folders; never pages or the API.
 */
export async function adminAssetAllowed(request: Request, env: AdminEnv, deps: AdminDeps): Promise<boolean> {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (!ADMIN_ASSET_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) || url.pathname.includes('..')) return false;
  const config = accessConfig(env);
  if (!config) return false;
  return (await verifyAccess(request, config, (deps.keys ?? remoteKeys)(config.issuer), true)).ok;
}

/** The admin page's HTML, never kept by any cache. */
function privatePage(response: Response): Response {
  const out = new Response(response.body, response);
  out.headers.set('Cache-Control', 'no-store');
  out.headers.set('X-Frame-Options', 'DENY');
  out.headers.set('Referrer-Policy', 'no-referrer');
  out.headers.set('X-Content-Type-Options', 'nosniff');
  return out;
}

export async function handleAdmin(request: Request, env: AdminEnv, next: () => Promise<Response>, deps: AdminDeps): Promise<Response> {
  const url = new URL(request.url);
  const config = accessConfig(env);
  if (!config || !env.WE_ADMIN_KV) {
    return page(503, 'Admin page is not set up', ['This page needs TEAM_DOMAIN, POLICY_AUD, ADMIN_EMAILS and the WE_ADMIN_KV binding in Cloudflare Pages.']);
  }
  const verdict = await verifyAccess(request, config, (deps.keys ?? remoteKeys)(config.issuer));
  if (!verdict.ok) return page(403, 'Not allowed', ['This page is only for the game owner, signed in through Cloudflare Access.']);
  const store = env.WE_ADMIN_KV;

  if (url.pathname === ADMIN_PATH || url.pathname.startsWith(`${ADMIN_PATH}/`)) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(405, 'method');
    return privatePage(await next());
  }
  if (url.pathname === ADMIN_API) {
    if (request.method === 'GET') {
      const record = await readRecord(store);
      const previous = await store.get(PREVIOUS_KEY, 'text');
      return json(200, { pack: record?.pack ?? null, updatedAt: record?.updatedAt ?? null, updatedBy: record?.updatedBy ?? null, hasPrevious: previous !== null, email: verdict.email });
    }
    if (request.method === 'PUT') return save(request, store, verdict.email, deps.now());
    return refuse(405, 'method');
  }
  if (url.pathname === ADMIN_RESTORE_API) {
    if (request.method === 'POST') return restore(request, store, verdict.email, deps.now());
    return refuse(405, 'method');
  }
  return refuse(404, 'not-found');
}
