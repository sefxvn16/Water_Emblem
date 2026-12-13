// PLAN item 216: cloud saves in Cloudflare D1, checked against a real SQLite database.
import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { SESSION_COOKIE } from '../../server/darkoiGate';
import { cookieKey, seal } from '../../server/sealedCookie';
import { DAILY_WRITES, MAX_SAVE_BYTES, MIN_WRITE_GAP_MS, type SaveStore } from '../../server/cloudSaves';
import type { SaveDb, SaveStatement } from '../../server/cloudSavesD1';
import { handleAccount, type AccountEnv } from '../../server/playerAccount';

const crypto = webcrypto as unknown as Crypto;
const SITE = 'https://we.darkoi.com';
const SECRET = 'z'.repeat(48);
const T0 = Date.UTC(2026, 11, 13, 7, 0, 0);

type Value = string | number | null;
const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** D1's binding shape over node:sqlite; batch() runs as one transaction, like D1. */
function sqliteDb(failAll = false): SaveDb & { sql: DatabaseSync } {
  const sql = new DatabaseSync(':memory:');
  const statement = (text: string, values: Value[] = []): SaveStatement & { exec: () => { changes: number } } => ({
    bind: (...v: Value[]) => statement(text, v),
    first: async <T,>() => {
      await pause();
      if (failAll) throw new Error('D1_ERROR: daily row read limit');
      return (sql.prepare(text).get(...values) ?? null) as T | null;
    },
    all: async <T,>() => {
      await pause();
      if (failAll) throw new Error('D1_ERROR: daily row read limit');
      return { results: sql.prepare(text).all(...values) as T[] };
    },
    run: async () => {
      await pause();
      return { meta: { changes: Number(sql.prepare(text).run(...values).changes) } };
    },
    exec: () => ({ changes: Number(sql.prepare(text).run(...values).changes) }),
  });
  return {
    sql,
    prepare: (text) => statement(text),
    batch: async (statements) => {
      await pause();
      if (failAll) throw new Error('D1_ERROR: daily row write limit');
      sql.exec('BEGIN');
      try {
        const out = statements.map((s) => ({ meta: (s as ReturnType<typeof statement>).exec() }));
        sql.exec('COMMIT');
        return out;
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

function kvSpy(): SaveStore & { puts: number } {
  const store = { puts: 0, get: async () => null, put: async () => { store.puts += 1; } };
  return store;
}

const noNetwork = async (): Promise<Response> => { throw new Error('offline'); };

async function sessionFor(playerId: string, now: number): Promise<string> {
  const key = await cookieKey(crypto, SECRET);
  if (!key) throw new Error('no key');
  return seal(crypto, key, SESSION_COOKIE, {
    v: 1, playerId, handle: playerId, accessToken: 'at', refreshToken: 'rt',
    accessExpiresAt: now + 3_000_000, checkedAt: now, expiresAt: now + 86_400_000,
  });
}

const save = (timestamp: number, extra = '') => ({
  version: '6.0.0', timestamp, chapterId: 'chapter_02', turnState: { turnNumber: 5, activePhase: 'player_phase' }, extendedUnits: [], note: extra,
});

async function call(env: AccountEnv, path: string, init: { method?: string; body?: object; raw?: string; player?: string } = {}, now = T0) {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.player) headers.cookie = `${SESSION_COOKIE}=${await sessionFor(init.player, now)}`;
  if (init.method && init.method !== 'GET') headers.origin = SITE;
  const body = init.raw ?? (init.body ? JSON.stringify(init.body) : undefined);
  const req = new Request(`${SITE}${path}`, { method: init.method ?? 'GET', headers, body });
  const res = await handleAccount(req, env, { fetch: noNetwork, now: () => now, crypto });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const putSave = (env: AccountEnv, slot: string, body: object, player = 'p_a', now = T0) =>
  call(env, `/api/saves/${slot}`, { method: 'PUT', body, player }, now);

describe('cloud saves in D1', () => {
  it('uses the D1 database when it is bound and leaves the KV namespace alone', async () => {
    const kv = kvSpy();
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: sqliteDb(), WE_ADMIN_KV: kv };
    expect((await putSave(env, 'slot1', { save: save(100), base: null })).status).toBe(200);
    expect(kv.puts).toBe(0);
    const row = env.WE_SAVES_DB.sql.prepare('SELECT player_id, slot, ts, chapter_id, turn_number, writes FROM cloud_saves').all();
    expect(row).toEqual([{ player_id: 'p_a', slot: 'slot1', ts: 100, chapter_id: 'chapter_02', turn_number: 5, writes: 1 }]);
  });

  it('keeps each player apart, lists the files and gives back the same save', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: sqliteDb() };
    await putSave(env, 'slot3', { save: save(300, 'mine'), base: null });
    const mine = await call(env, '/api/saves', { player: 'p_a' });
    expect(mine.body.slots).toEqual({ slot1: null, slot2: null, slot3: { timestamp: 300, chapterId: 'chapter_02', turnNumber: 5 } });
    const theirs = await call(env, '/api/saves', { player: 'p_b' });
    expect(theirs.body.slots).toEqual({ slot1: null, slot2: null, slot3: null });
    expect((await call(env, '/api/saves/slot3', { player: 'p_b' })).body.save).toBeNull();
    expect((await call(env, '/api/saves/slot3', { player: 'p_a' })).body.save).toEqual(save(300, 'mine'));
    expect((await call(env, '/api/saves', {})).status).toBe(401);
  });

  it('lets only one of two devices replace the same synced copy at once, and keeps the copy it replaced', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: sqliteDb() };
    await putSave(env, 'slot1', { save: save(100), base: null });
    const later = T0 + MIN_WRITE_GAP_MS;
    const [pc, phone] = await Promise.all([
      putSave(env, 'slot1', { save: save(200, 'pc'), base: 100 }, 'p_a', later),
      putSave(env, 'slot1', { save: save(250, 'phone'), base: 100 }, 'p_a', later),
    ]);
    expect([pc.status, phone.status].filter((s) => s === 200)).toHaveLength(1);
    expect([pc.status, phone.status].some((s) => s === 409 || s === 429)).toBe(true);
    const winner = pc.status === 200 ? 200 : 250;
    const list = await call(env, '/api/saves', { player: 'p_a' });
    expect((list.body.slots as Record<string, { timestamp: number }>).slot1?.timestamp).toBe(winner);
    const previous = env.WE_SAVES_DB.sql.prepare('SELECT ts FROM cloud_saves_previous WHERE player_id = ? AND slot = ?').get('p_a', 'slot1');
    expect(previous).toEqual({ ts: 100 });

    // The device that lost finds the other copy when it tries again, and the player chooses.
    const loser = winner === 200 ? save(250, 'phone') : save(200, 'pc');
    const retry = await putSave(env, 'slot1', { save: loser, base: 100 }, 'p_a', later + MIN_WRITE_GAP_MS);
    expect(retry.status).toBe(409);
    expect((retry.body.cloud as { timestamp: number }).timestamp).toBe(winner);
    const forced = await putSave(env, 'slot1', { save: loser, base: 100, force: true }, 'p_a', later + MIN_WRITE_GAP_MS);
    expect(forced.status).toBe(200);
    expect(env.WE_SAVES_DB.sql.prepare('SELECT ts FROM cloud_saves_previous').get()).toEqual({ ts: winner });
  });

  it('keeps the per-file limits so the free daily allowance lasts', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: sqliteDb() };
    await putSave(env, 'slot1', { save: save(1), base: null });
    const soon = await putSave(env, 'slot1', { save: save(2), base: 1 }, 'p_a', T0 + 1000);
    expect(soon.status).toBe(429);
    expect(soon.body.error).toBe('too-soon');
    let base = 1;
    for (let i = 1; i < DAILY_WRITES; i += 1) {
      expect((await putSave(env, 'slot1', { save: save(base + 1), base }, 'p_a', T0 + i * MIN_WRITE_GAP_MS)).status).toBe(200);
      base += 1;
    }
    const over = await putSave(env, 'slot1', { save: save(base + 1), base }, 'p_a', T0 + DAILY_WRITES * MIN_WRITE_GAP_MS);
    expect(over.status).toBe(429);
    expect(over.body.error).toBe('daily-limit');
    const nextDay = await putSave(env, 'slot1', { save: save(base + 1), base }, 'p_a', T0 + 86_400_000);
    expect(nextDay.status).toBe(200);
    expect(env.WE_SAVES_DB.sql.prepare('SELECT writes FROM cloud_saves').get()).toEqual({ writes: 1 });
  });

  it('refuses a save too big for one D1 row, counted in bytes', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: sqliteDb() };
    const big = JSON.stringify({ save: save(1, 'ă'.repeat(Math.ceil(MAX_SAVE_BYTES / 2))), base: null });
    expect(big.length).toBeLessThan(MAX_SAVE_BYTES);
    const res = await call(env, '/api/saves/slot1', { method: 'PUT', raw: big, player: 'p_a' });
    expect(res.status).toBe(413);
  });

  it('says the store is unavailable when D1 refuses, so the device keeps its copy', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: sqliteDb(true) };
    expect((await putSave(env, 'slot1', { save: save(1), base: null })).status).toBe(503);
    expect((await call(env, '/api/saves', { player: 'p_a' })).status).toBe(503);
  });
});
