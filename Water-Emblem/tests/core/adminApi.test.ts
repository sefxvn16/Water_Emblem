// PLAN item 210: the admin page's server side (server/adminApi.ts, server/accessAuth.ts,
// server/contentApi.ts, functions/_middleware.ts). Tokens are signed here with a local RSA key,
// the way Cloudflare Access signs them, and checked against that key's public half.
import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWK, type JWTVerifyGetKey } from 'jose';
import {
  MAX_BODY_BYTES, PREVIOUS_KEY, RECORD_KEY, adminAssetAllowed, handleAdmin, type AdminEnv, type AdminStore,
} from '../../server/adminApi';
import { accessConfig } from '../../server/accessAuth';
import { embedRecord } from '../../server/contentApi';
import { readEmbeddedRecord, RECORD_ELEMENT_ID } from '../../src/content/serverPack';
import { onRequest } from '../../functions/_middleware';
import { makeAdminPack } from '../../src/core/content/adminPack';
import { emptyContentPack } from '../../src/core/content/contentPack';
import { emptyTuningPack } from '../../src/core/content/tuningPack';

const SITE = 'https://we.darkoi.com';
const TEAM = 'https://darkoi.cloudflareaccess.com';
const AUD = 'a'.repeat(64);
const OWNER = 'owner@example.com';
const T0 = Date.UTC(2026, 11, 12, 15, 0, 0);

let keys: JWTVerifyGetKey;
let privateKey: CryptoKey;
let otherKey: CryptoKey;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256', { extractable: true });
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair('RS256')).privateKey;
  const jwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' };
  keys = createLocalJWKSet({ keys: [jwk] });
});

interface TokenOptions { iss?: string; aud?: string; email?: string | null; exp?: number; key?: CryptoKey }
async function token(o: TokenOptions = {}): Promise<string> {
  const claims: Record<string, unknown> = o.email === null ? {} : { email: o.email ?? OWNER };
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(o.iss ?? TEAM)
    .setAudience(o.aud ?? AUD)
    .setIssuedAt(now - 10)
    .setExpirationTime(o.exp ?? now + 600)
    .sign(o.key ?? privateKey);
}

function memoryStore(initial: Record<string, string> = {}): AdminStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: async (key: string) => data.get(key) ?? null,
    put: async (key: string, value: string) => { data.set(key, value); },
  };
}

function env(store: AdminStore = memoryStore(), extra: Partial<AdminEnv> = {}): AdminEnv {
  return { TEAM_DOMAIN: TEAM, POLICY_AUD: AUD, ADMIN_EMAILS: `${OWNER}, other@example.com`, WE_ADMIN_KV: store, ...extra };
}

const deps = { now: () => T0, keys: () => keys };
const pagesNext = async () => new Response('<!doctype html><div id="root"></div>', { status: 200, headers: { 'content-type': 'text/html' } });

async function call(path: string, init: RequestInit & { jwt?: string | null } = {}, e: AdminEnv = env()) {
  const headers = new Headers(init.headers);
  const jwt = init.jwt === undefined ? await token() : init.jwt;
  if (jwt) headers.set('Cf-Access-Jwt-Assertion', jwt);
  return handleAdmin(new Request(`${SITE}${path}`, { ...init, headers }), e, pagesNext, deps);
}

const sameSite = { Origin: SITE, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' };
const renamed = () => {
  const content = emptyContentPack();
  return makeAdminPack({ ...content, characters: { marth: { name: 'Hải Đăng' } } }, { ...emptyTuningPack(), items: { iron_sword: { might: 6 } } });
};
const put = (body: unknown, headers: Record<string, string> = sameSite, e?: AdminEnv) =>
  call('/api/admin/content', { method: 'PUT', headers, body: JSON.stringify(body) }, e);

describe('admin access check (PLAN 210)', () => {
  it('refuses everything when a setting is missing or malformed', async () => {
    for (const broken of [{ TEAM_DOMAIN: undefined }, { POLICY_AUD: '' }, { ADMIN_EMAILS: '' }, { TEAM_DOMAIN: 'https://evil.example.com' }, { WE_ADMIN_KV: undefined }]) {
      const response = await call('/api/admin/content', {}, env(memoryStore(), broken));
      expect(response.status, JSON.stringify(broken)).toBe(503);
    }
    expect(accessConfig({ TEAM_DOMAIN: `${TEAM}/`, POLICY_AUD: AUD, ADMIN_EMAILS: 'A@B.C' })?.emails.has('a@b.c')).toBe(true);
  });

  it('refuses a missing, forged, expired, foreign or non-admin token', async () => {
    const now = Math.floor(Date.now() / 1000);
    const cases: Record<string, string | null> = {
      missing: null,
      garbage: 'not.a.token',
      otherKey: await token({ key: otherKey }),
      wrongIssuer: await token({ iss: 'https://other.cloudflareaccess.com' }),
      wrongAudience: await token({ aud: 'b'.repeat(64) }),
      expired: await token({ exp: now - 120 }),
      notAdmin: await token({ email: 'stranger@example.com' }),
      noEmail: await token({ email: null }),
      unsigned: `${btoa(JSON.stringify({ alg: 'none' }))}.${btoa(JSON.stringify({ iss: TEAM, aud: AUD, email: OWNER, exp: now + 600 }))}.`,
    };
    for (const [name, jwt] of Object.entries(cases)) {
      const response = await call('/api/admin/content', { jwt });
      expect(response.status, name).toBe(403);
      const page = await call('/admin', { jwt });
      expect(page.status, `${name} page`).toBe(403);
    }
  });

  it('serves the admin page to the owner, never cached', async () => {
    const response = await call('/admin');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect((await call('/admin', { method: 'POST' })).status).toBe(405);
    expect((await call('/api/admin/other')).status).toBe(404);
  });
});

describe('admin record (PLAN 210)', () => {
  it('saves a checked record, reads it back and gives it to the game', async () => {
    const store = memoryStore();
    const e = env(store);
    const empty = await (await call('/api/admin/content', {}, e)).json();
    expect(empty).toMatchObject({ pack: null, updatedAt: null, hasPrevious: false, email: OWNER });
    const saved = await put({ pack: renamed(), baseUpdatedAt: null }, sameSite, e);
    expect(saved.status).toBe(200);
    const stored = JSON.parse(store.data.get(RECORD_KEY)!);
    expect(stored).toMatchObject({ updatedAt: new Date(T0).toISOString(), updatedBy: OWNER, pack: { content: { characters: { marth: { name: 'Hải Đăng' } } } } });
    const pageHtml = await (await embedRecord(new Response('<html><head></head></html>', { headers: { 'content-type': 'text/html' } }), { WE_ADMIN_KV: store })).text();
    expect(pageHtml).not.toContain(OWNER);
    const block = pageHtml.slice(pageHtml.indexOf('>', pageHtml.indexOf('<script')) + 1, pageHtml.indexOf('</script>'));
    const game = readEmbeddedRecord({ getElementById: (id: string) => (id === RECORD_ELEMENT_ID ? { textContent: block } : null) });
    expect(game).toEqual({ state: 'pack', raw: stored.pack, updatedAt: stored.updatedAt });
  });

  it('refuses a write from another site, a form post, a bad pack and a body that is too large', async () => {
    const store = memoryStore();
    const e = env(store);
    expect((await put({ pack: renamed(), baseUpdatedAt: null }, { ...sameSite, Origin: 'https://evil.example' }, e)).status).toBe(403);
    expect((await put({ pack: renamed(), baseUpdatedAt: null }, { ...sameSite, 'Sec-Fetch-Site': 'cross-site' }, e)).status).toBe(403);
    expect((await put({ pack: renamed(), baseUpdatedAt: null }, { ...sameSite, 'Content-Type': 'text/plain' }, e)).status).toBe(415);
    const bad = await put({ pack: { ...renamed(), tuning: { ...emptyTuningPack(), items: { iron_sword: { might: 500 } } } }, baseUpdatedAt: null }, sameSite, e);
    expect(bad.status).toBe(422);
    const tooBig = await call('/api/admin/content', { method: 'PUT', headers: { ...sameSite, 'Content-Length': String(MAX_BODY_BYTES + 1) }, body: '{}' }, e);
    expect(tooBig.status).toBe(413);
    expect(store.data.size).toBe(0);
  });

  it('does not overwrite a newer record, and can go back to the one before', async () => {
    const store = memoryStore();
    const e = env(store);
    const first = await (await put({ pack: renamed(), baseUpdatedAt: null }, sameSite, e)).json() as { updatedAt: string };
    expect((await put({ pack: makeAdminPack(emptyContentPack(), emptyTuningPack()), baseUpdatedAt: null }, sameSite, e)).status).toBe(409);
    expect((await put({ pack: makeAdminPack(emptyContentPack(), emptyTuningPack()), baseUpdatedAt: first.updatedAt }, sameSite, e)).status).toBe(200);
    expect(JSON.parse(store.data.get(PREVIOUS_KEY)!).pack.content.characters.marth.name).toBe('Hải Đăng');
    expect((await call('/api/admin/content/restore', { method: 'POST', headers: { Origin: 'https://evil.example' } }, e)).status).toBe(403);
    const back = await call('/api/admin/content/restore', { method: 'POST', headers: { Origin: SITE } }, e);
    expect(back.status).toBe(200);
    expect(JSON.parse(store.data.get(RECORD_KEY)!).pack.content.characters.marth.name).toBe('Hải Đăng');
  });
});

describe('admin routes in front of the site (PLAN 210)', () => {
  it('lets the owner signed in to Access load the page scripts, and nothing else', async () => {
    const withCookie = async (path: string, jwt: string) =>
      adminAssetAllowed(new Request(`${SITE}${path}`, { headers: { Cookie: `CF_Authorization=${jwt}` } }), env(), deps);
    expect(await withCookie('/assets/index-abc.js', await token())).toBe(true);
    expect(await withCookie('/avatars/marth.png', await token())).toBe(true);
    expect(await withCookie('/', await token())).toBe(false);
    expect(await withCookie('/api/content', await token())).toBe(false);
    expect(await withCookie('/assets/index-abc.js', await token({ email: 'stranger@example.com' }))).toBe(false);
    expect(await withCookie('/assets/index-abc.js', await token({ key: otherKey }))).toBe(false);
    expect(await adminAssetAllowed(new Request(`${SITE}/assets/index-abc.js`), env(), deps)).toBe(false);
  });

  it('sends admin addresses to the admin check and everything else to the player sign-in', async () => {
    const context = (path: string) => ({ request: new Request(`${SITE}${path}`), env: {}, next: pagesNext });
    const admin = await onRequest(context('/admin'));
    expect(admin.status).toBe(503);
    expect(await admin.text()).toContain('Admin page is not set up');
    const api = await onRequest(context('/api/admin/content'));
    expect(await api.text()).toContain('Admin page is not set up');
    const game = await onRequest(context('/'));
    expect(await game.text()).toContain('Sign-in is not set up');
    const content = await onRequest(context('/api/content'));
    expect(await content.text()).toContain('Sign-in is not set up');
    const otherHost = await onRequest({ request: new Request('https://water-emblem.pages.dev/admin'), env: {}, next: pagesNext });
    expect(otherHost.status).toBe(308);
    expect(otherHost.headers.get('location')).toBe(`${SITE}/admin`);
  });
});
