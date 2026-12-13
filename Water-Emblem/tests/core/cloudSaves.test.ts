// PLAN item 215: optional Darkoi sign-in and cloud copies of the save files.
import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import { SESSION_COOKIE } from '../../server/darkoiGate';
import { cookieKey, seal } from '../../server/sealedCookie';
import { DAILY_WRITES, MIN_WRITE_GAP_MS, saveKey, type SaveStore } from '../../server/cloudSaves';
import { LOGIN_PATH, handleAccount, type AccountEnv } from '../../server/playerAccount';
import { routeSite } from '../../server/publicSite';

const crypto = webcrypto as unknown as Crypto;
const SITE = 'https://we.darkoi.com';
const SECRET = 'y'.repeat(48);
const T0 = Date.UTC(2026, 11, 13, 6, 0, 0);

function memoryStore(failPuts = false): SaveStore & { data: Map<string, string>; puts: number } {
  const data = new Map<string, string>();
  const store = {
    data,
    puts: 0,
    get: async (key: string) => data.get(key) ?? null,
    put: async (key: string, value: string) => {
      if (failPuts) throw new Error('KV put() limit exceeded for the day');
      store.puts += 1;
      data.set(key, value);
    },
  };
  return store;
}

const noNetwork = async (): Promise<Response> => { throw new Error('offline'); };
const deps = (now = T0) => ({ fetch: noNetwork, now: () => now, crypto });

async function sessionFor(playerId: string, checkedAt = T0): Promise<string> {
  const key = await cookieKey(crypto, SECRET);
  if (!key) throw new Error('no key');
  return seal(crypto, key, SESSION_COOKIE, {
    v: 1, playerId, handle: playerId, accessToken: 'at', refreshToken: 'rt',
    accessExpiresAt: T0 + 3_000_000, checkedAt, expiresAt: T0 + 86_400_000,
  });
}

const save = (timestamp: number, chapterId = 'chapter_01') => ({
  version: '6.0.0', timestamp, chapterId, turnState: { turnNumber: 3, activePhase: 'player_phase' }, extendedUnits: [],
});

async function call(env: AccountEnv, path: string, init: { method?: string; body?: object; player?: string; origin?: string } = {}, now = T0) {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.player) headers.cookie = `${SESSION_COOKIE}=${await sessionFor(init.player)}`;
  if (init.method && init.method !== 'GET') headers.origin = init.origin ?? SITE;
  const req = new Request(`${SITE}${path}`, { method: init.method ?? 'GET', headers, body: init.body ? JSON.stringify(init.body) : undefined });
  const res = await handleAccount(req, env, deps(now));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe('optional sign-in never blocks the game', () => {
  it('serves the game to anyone even when sign-in is not set up', async () => {
    const res = await routeSite(new Request(`${SITE}/`), {}, async () => new Response('game'), { ...deps(), keys: undefined });
    expect(await res.text()).toBe('game');
  });

  it('says cloud saves are off when the secret is missing', async () => {
    const check = await call({}, '/auth/check');
    expect(check.status).toBe(503);
    expect(check.body.state).toBe('not-configured');
    const login = await handleAccount(new Request(`${SITE}${LOGIN_PATH}`), {}, deps());
    expect(login.status).toBe(503);
    expect(await login.text()).toContain('Cloud saves are not set up');
  });

  it('reports signed out, not an error, to a player who never signed in', async () => {
    const check = await call({ SESSION_SECRET: SECRET }, '/auth/check');
    expect(check.status).toBe(200);
    expect(check.body.state).toBe('signed-out');
  });

  it('starts a Darkoi sign-in for any player and comes back to the game', async () => {
    const res = await handleAccount(new Request(`${SITE}${LOGIN_PATH}?to=/`), { SESSION_SECRET: SECRET }, deps());
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toContain('accounts.darkoi.com');
  });

  it('answers the check on other hosts without sending players away', async () => {
    const res = await handleAccount(new Request('https://water-emblem.pages.dev/auth/check'), { SESSION_SECRET: SECRET }, deps());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ state: 'unavailable' });
  });
});

describe('cloud copies of the save files', () => {
  it('needs a sign-in', async () => {
    const res = await call({ SESSION_SECRET: SECRET, WE_ADMIN_KV: memoryStore() }, '/api/saves');
    expect(res.status).toBe(401);
  });

  it('keeps each player apart and lists what each file holds', async () => {
    const store = memoryStore();
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: store };
    const put = await call(env, '/api/saves/slot2', { method: 'PUT', body: { save: save(100), base: null }, player: 'p_a' });
    expect(put.status).toBe(200);
    const mine = await call(env, '/api/saves', { player: 'p_a' });
    expect(mine.body.slots).toEqual({ slot1: null, slot2: { timestamp: 100, chapterId: 'chapter_01', turnNumber: 3 }, slot3: null });
    const theirs = await call(env, '/api/saves', { player: 'p_b' });
    expect(theirs.body.slots).toEqual({ slot1: null, slot2: null, slot3: null });
    const got = await call(env, '/api/saves/slot2', { player: 'p_a' });
    expect((got.body.save as { timestamp: number }).timestamp).toBe(100);
  });

  it('refuses a write when the cloud changed since the last sync, unless the player chose it', async () => {
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: memoryStore() };
    await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(100), base: null }, player: 'p_a' });
    const clash = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(200), base: null }, player: 'p_a' }, T0 + MIN_WRITE_GAP_MS);
    expect(clash.status).toBe(409);
    expect(clash.body.cloud).toEqual({ timestamp: 100, chapterId: 'chapter_01', turnNumber: 3 });
    const forced = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(200), base: null, force: true }, player: 'p_a' }, T0 + MIN_WRITE_GAP_MS);
    expect(forced.status).toBe(200);
    const stored = JSON.parse(env.WE_ADMIN_KV.data.get(saveKey('p_a', 'slot1')) ?? '{}');
    expect(stored.previous.timestamp).toBe(100);
  });

  it('limits writes per file so the free daily allowance lasts', async () => {
    const store = memoryStore();
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: store };
    await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(1), base: null }, player: 'p_a' });
    const soon = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(2), base: 1 }, player: 'p_a' }, T0 + 1000);
    expect(soon.status).toBe(429);
    let base = 1;
    for (let i = 1; i < DAILY_WRITES; i += 1) {
      const r = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(base + 1), base }, player: 'p_a' }, T0 + i * MIN_WRITE_GAP_MS);
      expect(r.status).toBe(200);
      base += 1;
    }
    const over = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(base + 1), base }, player: 'p_a' }, T0 + DAILY_WRITES * MIN_WRITE_GAP_MS);
    expect(over.status).toBe(429);
    expect(over.body.error).toBe('daily-limit');
    expect(store.puts).toBe(DAILY_WRITES);
  });

  it('says the store is unavailable when Cloudflare refuses the write', async () => {
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: memoryStore(true) };
    const res = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(1), base: null }, player: 'p_a' });
    expect(res.status).toBe(503);
  });

  it('refuses writes from another site and broken saves', async () => {
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: memoryStore() };
    const foreign = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: save(1), base: null }, player: 'p_a', origin: 'https://evil.example' });
    expect(foreign.status).toBe(403);
    const broken = await call(env, '/api/saves/slot1', { method: 'PUT', body: { save: { version: 1 }, base: null }, player: 'p_a' });
    expect(broken.status).toBe(400);
    const slot = await call(env, '/api/saves/main', { player: 'p_a' });
    expect(slot.status).toBe(404);
  });
});
