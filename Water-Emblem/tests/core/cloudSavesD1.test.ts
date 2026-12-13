// PLAN item 216: cloud saves in Cloudflare D1.
import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import { SESSION_COOKIE } from '../../server/darkoiGate';
import { cookieKey, seal } from '../../server/sealedCookie';
import { DAILY_WRITES, MAX_SAVE_BYTES, MIN_WRITE_GAP_MS, type SaveStore } from '../../server/cloudSaves';
import { OLDER_VERSIONS, type SaveDb, type SaveStatement } from '../../server/cloudSavesD1';
import { handleAccount, type AccountEnv } from '../../server/playerAccount';

const crypto = webcrypto as unknown as Crypto;
const SITE = 'https://we.darkoi.com';
const SECRET = 'z'.repeat(48);
const T0 = Date.UTC(2026, 11, 13, 7, 0, 0);

type Value = string | number | null;
const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

interface Row { player_id: string; slot: string; ts: number; chapter_id: string; turn_number: number; save: string; stored_at: number; day: string; writes: number; generation: number }
interface Ver { player_id: string; slot: string; ts: number; chapter_id: string; turn_number: number; save: string; replaced_at: number }

/**
 * Stands in for the D1 binding (CI runs Node 20, which has no SQLite). It knows each statement
 * cloudSavesD1.ts sends and applies the same guard: the row is still the one read, waited long
 * enough and has writes left. batch() applies all statements or none, as D1 does. Any other
 * SQL throws, so a changed query has to change here too. The same tests were also run against
 * real SQLite (node:sqlite on Node 22) while building item 216; that copy is outside the repo.
 */
function fakeD1(failAll = false): SaveDb & { rows: Map<string, Row>; previous: Map<string, Ver> } {
  const rows = new Map<string, Row>();
  const previous = new Map<string, Ver>();
  const id = (p: Value, s: Value): string => `${String(p)}|${String(s)}`;
  const guard = (r: Map<string, Row>, g: Value[]): Row | null => {
    const [p, s, ts, latest, day, max] = g;
    const row = r.get(id(p ?? null, s ?? null));
    return row && row.ts === ts && row.stored_at <= Number(latest) && (row.day !== day || row.writes < Number(max)) ? row : null;
  };
  const apply = (text: string, v: Value[], r: typeof rows, pr: typeof previous): number => {
    const sql = text.replace(/\s+/g, ' ').trim();
    if (sql.startsWith('CREATE TABLE IF NOT EXISTS')) return 0;
    if (sql.startsWith('INSERT INTO cloud_saves (')) {
      const [p, s, ts, ch, turn, save, at, day] = v;
      if (r.has(id(p ?? null, s ?? null))) return 0;
      r.set(id(p ?? null, s ?? null), { player_id: String(p), slot: String(s), ts: Number(ts), chapter_id: String(ch), turn_number: Number(turn), save: String(save), stored_at: Number(at), day: String(day), writes: 1, generation: 0 });
      return 1;
    }
    if (sql.startsWith('INSERT INTO cloud_save_versions')) {
      const row = guard(r, v.slice(1));
      if (!row) return 0;
      const keep = Number(/generation % (\d+)/.exec(sql)?.[1]);
      pr.set(`${id(row.player_id, row.slot)}|${row.generation % keep}`, { player_id: row.player_id, slot: row.slot, ts: row.ts, chapter_id: row.chapter_id, turn_number: row.turn_number, save: row.save, replaced_at: Number(v[0]) });
      return 1;
    }
    if (sql.startsWith('UPDATE cloud_saves SET')) {
      const [ts, ch, turn, save, at, day] = v;
      const row = guard(r, v.slice(7));
      if (!row) return 0;
      r.set(id(row.player_id, row.slot), { ...row, ts: Number(ts), chapter_id: String(ch), turn_number: Number(turn), save: String(save), stored_at: Number(at), writes: row.day === day ? row.writes + 1 : 1, day: String(day), generation: row.generation + 1 });
      return 1;
    }
    throw new Error(`unexpected SQL: ${sql}`);
  };
  const read = (text: string, v: Value[]): Record<string, unknown>[] => {
    const sql = text.replace(/\s+/g, ' ').trim();
    if (sql === 'SELECT slot, ts, chapter_id, turn_number FROM cloud_saves WHERE player_id = ?') return [...rows.values()].filter((r) => r.player_id === v[0]).map((r) => ({ ...r }));
    if (sql === 'SELECT save FROM cloud_saves WHERE player_id = ? AND slot = ?' || sql.startsWith('SELECT ts, chapter_id, turn_number, stored_at, day, writes FROM cloud_saves WHERE player_id = ? AND slot = ?')) {
      const row = rows.get(id(v[0] ?? null, v[1] ?? null));
      return row ? [{ ...row }] : [];
    }
    const mine = (s: Ver): boolean => s.player_id === v[0] && s.slot === v[1];
    if (sql === 'SELECT ts, chapter_id, turn_number FROM cloud_save_versions WHERE player_id = ? AND slot = ? ORDER BY ts DESC') {
      return [...previous.values()].filter(mine).sort((a, b) => b.ts - a.ts).map((s) => ({ ...s }));
    }
    if (sql === 'SELECT save FROM cloud_save_versions WHERE player_id = ? AND slot = ? AND ts = ?') {
      return [...previous.values()].filter((s) => mine(s) && s.ts === v[2]).map((s) => ({ ...s }));
    }
    throw new Error(`unexpected SQL: ${sql}`);
  };
  const statement = (text: string, values: Value[] = []): SaveStatement & { text: string; values: Value[] } => ({
    text,
    values,
    bind: (...v: Value[]) => statement(text, v),
    first: async <T,>() => { await pause(); if (failAll) throw new Error('D1_ERROR: daily row read limit'); return (read(text, values)[0] ?? null) as T | null; },
    all: async <T,>() => { await pause(); if (failAll) throw new Error('D1_ERROR: daily row read limit'); return { results: read(text, values) as T[] }; },
    run: async () => { await pause(); return { meta: { changes: apply(text, values, rows, previous) } }; },
  });
  return {
    rows,
    previous,
    prepare: (text) => statement(text),
    batch: async (statements) => {
      await pause();
      if (failAll) throw new Error('D1_ERROR: daily row write limit');
      // All or nothing: work on copies, then keep them.
      const r = new Map(rows);
      const pr = new Map(previous);
      const out = statements.map((s) => {
        const st = s as ReturnType<typeof statement>;
        return { meta: { changes: apply(st.text, st.values, r, pr) } };
      });
      rows.clear(); r.forEach((v, k) => rows.set(k, v));
      previous.clear(); pr.forEach((v, k) => previous.set(k, v));
      return out;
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
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1(), WE_ADMIN_KV: kv };
    expect((await putSave(env, 'slot1', { save: save(100), base: null })).status).toBe(200);
    expect(kv.puts).toBe(0);
    const rows = [...env.WE_SAVES_DB.rows.values()].map(({ player_id, slot, ts, chapter_id, turn_number, writes }) => ({ player_id, slot, ts, chapter_id, turn_number, writes }));
    expect(rows).toEqual([{ player_id: 'p_a', slot: 'slot1', ts: 100, chapter_id: 'chapter_02', turn_number: 5, writes: 1 }]);
  });

  it('keeps each player apart, lists the files and gives back the same save', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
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
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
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
    expect([...env.WE_SAVES_DB.previous.values()].map((s) => s.ts)).toEqual([100]);

    // The device that lost finds the other copy when it tries again, and the player chooses.
    const loser = winner === 200 ? save(250, 'phone') : save(200, 'pc');
    const retry = await putSave(env, 'slot1', { save: loser, base: 100 }, 'p_a', later + MIN_WRITE_GAP_MS);
    expect(retry.status).toBe(409);
    expect((retry.body.cloud as { timestamp: number }).timestamp).toBe(winner);
    const forced = await putSave(env, 'slot1', { save: loser, base: 100, force: true }, 'p_a', later + MIN_WRITE_GAP_MS);
    expect(forced.status).toBe(200);
    expect([...env.WE_SAVES_DB.previous.values()].map((s) => s.ts).sort()).toEqual([100, winner]);
  });

  it('keeps the per-file limits so the free daily allowance lasts', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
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
    expect(env.WE_SAVES_DB.rows.get('p_a|slot1')?.writes).toBe(1);
  });

  it('refuses a save too big for one D1 row, counted in bytes', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
    const big = JSON.stringify({ save: save(1, 'ă'.repeat(Math.ceil(MAX_SAVE_BYTES / 2))), base: null });
    expect(big.length).toBeLessThan(MAX_SAVE_BYTES);
    const res = await call(env, '/api/saves/slot1', { method: 'PUT', raw: big, player: 'p_a' });
    expect(res.status).toBe(413);
  });

  it('says the store is unavailable when D1 refuses, so the device keeps its copy', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1(true) };
    expect((await putSave(env, 'slot1', { save: save(1), base: null })).status).toBe(503);
    expect((await call(env, '/api/saves', { player: 'p_a' })).status).toBe(503);
  });
});

// PLAN item 217: the cloud keeps the last copies of each file so a player can go back.
describe('older copies of cloud saves', () => {
  it('keeps the four copies before the current one, newest first, and gives each one back', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
    await putSave(env, 'slot2', { save: save(1, 'v1'), base: null });
    for (let n = 2; n <= 7; n += 1) {
      const res = await putSave(env, 'slot2', { save: save(n, `v${n}`), base: n - 1 }, 'p_a', T0 + n * MIN_WRITE_GAP_MS);
      expect(res.status).toBe(200);
    }
    expect(OLDER_VERSIONS).toBe(4);
    expect(env.WE_SAVES_DB.previous.size).toBe(OLDER_VERSIONS);
    const list = await call(env, '/api/saves/slot2/versions', { player: 'p_a' });
    expect((list.body.versions as { timestamp: number }[]).map((v) => v.timestamp)).toEqual([6, 5, 4, 3]);
    const old = await call(env, '/api/saves/slot2/versions/4', { player: 'p_a' });
    expect(old.body.save).toEqual(save(4, 'v4'));
    expect((await call(env, '/api/saves/slot2/versions/2', { player: 'p_a' })).status).toBe(404);
  });

  it('shows a player only their own older copies, and only after sign-in', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
    await putSave(env, 'slot1', { save: save(1), base: null });
    await putSave(env, 'slot1', { save: save(2), base: 1 }, 'p_a', T0 + MIN_WRITE_GAP_MS);
    expect((await call(env, '/api/saves/slot1/versions', { player: 'p_b' })).body.versions).toEqual([]);
    expect((await call(env, '/api/saves/slot1/versions/1', { player: 'p_b' })).status).toBe(404);
    expect((await call(env, '/api/saves/slot1/versions', {})).status).toBe(401);
    expect((await call(env, '/api/saves/slot9/versions', { player: 'p_a' })).status).toBe(404);
    expect((await call(env, '/api/saves/slot1/versions', { method: 'PUT', body: {}, player: 'p_a' })).status).toBe(405);
  });

  it('does not keep a copy when the write is refused, so a lost race leaves the history as it was', async () => {
    const env = { SESSION_SECRET: SECRET, WE_SAVES_DB: fakeD1() };
    await putSave(env, 'slot1', { save: save(1), base: null });
    expect((await putSave(env, 'slot1', { save: save(2), base: 1 }, 'p_a', T0 + 1000)).status).toBe(429);
    expect((await putSave(env, 'slot1', { save: save(3), base: 99 }, 'p_a', T0 + MIN_WRITE_GAP_MS)).status).toBe(409);
    expect(env.WE_SAVES_DB.previous.size).toBe(0);
  });
});
