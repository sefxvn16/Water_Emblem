// Cloud copies of the save files kept in Cloudflare D1 (PLAN item 216).
// Same answers as the Workers KV version in cloudSaves.ts, with two differences that matter
// when a player moves between devices:
// - D1 is one database with strong consistency, so a device always reads the newest copy.
//   KV can show another Cloudflare location an old copy for 60 seconds or more, and two writes
//   to one key simply overwrite each other (developers.cloudflare.com/kv/concepts/how-kv-works).
// - A write only lands when the cloud copy is still the one the device last synced with:
//   the check and the write run in one D1 batch, which is a single SQL transaction
//   (developers.cloudflare.com/d1/worker-api/d1-database/#batch), so nothing in between can be lost.
// The free plan allows 100,000 D1 rows written a day, against 1,000 KV writes shared with
// the admin page; the per-file limits stay as they are so one player cannot use it all.

import {
  CLEAR_SLOTS, CLOUD_SLOTS, DAILY_WRITES, MIN_WRITE_GAP_MS, SAVES_API, readPut, reply, saveMeta, slotOf, type SaveMeta,
} from './cloudSaves';

/** The part of a D1 database binding this file uses. */
export interface SaveStatement {
  bind(...values: (string | number | null)[]): SaveStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface SaveDb {
  prepare(sql: string): SaveStatement;
  batch(statements: SaveStatement[]): Promise<{ meta: { changes: number } }[]>;
}

/** Created on first use, so setting up only needs the database and its binding. */
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS cloud_saves (
    player_id TEXT NOT NULL,
    slot TEXT NOT NULL,
    ts INTEGER NOT NULL,
    chapter_id TEXT NOT NULL,
    turn_number INTEGER NOT NULL,
    save TEXT NOT NULL,
    stored_at INTEGER NOT NULL,
    day TEXT NOT NULL,
    writes INTEGER NOT NULL,
    generation INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (player_id, slot)
  )`,
  // PLAN item 217: the copies a file replaced, so a player can go back after a bad save.
  // Each write fills position generation % OLDER_VERSIONS, so a file never holds more rows.
  `CREATE TABLE IF NOT EXISTS cloud_save_versions (
    player_id TEXT NOT NULL,
    slot TEXT NOT NULL,
    position INTEGER NOT NULL,
    ts INTEGER NOT NULL,
    chapter_id TEXT NOT NULL,
    turn_number INTEGER NOT NULL,
    save TEXT NOT NULL,
    replaced_at INTEGER NOT NULL,
    PRIMARY KEY (player_id, slot, position)
  )`,
];

/** Older copies kept per file in the cloud; with the current one a player has 5 (PLAN item 217). */
export const OLDER_VERSIONS = 4;

const ready = new WeakMap<SaveDb, Promise<void>>();

function ensureSchema(db: SaveDb): Promise<void> {
  let done = ready.get(db);
  if (!done) {
    done = db.batch(SCHEMA.map((sql) => db.prepare(sql))).then(() => undefined);
    done.catch(() => ready.delete(db));
    ready.set(db, done);
  }
  return done;
}

interface Row {
  ts: number;
  chapter_id: string;
  turn_number: number;
  stored_at: number;
  day: string;
  writes: number;
}

const metaOf = (row: Pick<Row, 'ts' | 'chapter_id' | 'turn_number'>): SaveMeta =>
  ({ timestamp: row.ts, chapterId: row.chapter_id, turnNumber: row.turn_number });

const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);

/** The write goes through only if the row is still what was read, waited long enough and has writes left today. */
const GUARD = 'player_id = ? AND slot = ? AND ts = ? AND stored_at <= ? AND (day <> ? OR writes < ?)';

export async function handleSavesD1(request: Request, db: SaveDb, playerId: string, now: number): Promise<Response> {
  try {
    await ensureSchema(db);
    return await route(request, db, playerId, now);
  } catch {
    // Daily allowance used up or D1 not reachable: the device copy stays the real one.
    return reply(503, { error: 'store-unavailable' });
  }
}

async function route(request: Request, db: SaveDb, playerId: string, now: number): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path === SAVES_API) {
    if (request.method !== 'GET') return reply(405, { error: 'method' });
    const { results } = await db.prepare('SELECT slot, ts, chapter_id, turn_number FROM cloud_saves WHERE player_id = ?')
      .bind(playerId).all<Row & { slot: string }>();
    const slots: Record<string, SaveMeta | null> = {};
    const clears: Record<string, SaveMeta | null> = {};
    for (const slot of CLOUD_SLOTS) {
      const row = results.find((r) => r.slot === slot);
      slots[slot] = row ? metaOf(row) : null;
    }
    for (const slot of CLEAR_SLOTS) {
      const row = results.find((r) => r.slot === slot);
      clears[slot] = row ? metaOf(row) : null;
    }
    return reply(200, { slots, clears });
  }

  const versions = versionPath(path);
  if (versions) {
    if (request.method !== 'GET') return reply(405, { error: 'method' });
    return versions.ts === null ? listVersions(db, playerId, versions.slot) : getVersion(db, playerId, versions.slot, versions.ts);
  }

  const slot = slotOf(path);
  if (!slot) return reply(404, { error: 'not-found' });

  if (request.method === 'GET') {
    const row = await db.prepare('SELECT save FROM cloud_saves WHERE player_id = ? AND slot = ?').bind(playerId, slot).first<{ save: string }>();
    if (!row) return reply(200, { save: null });
    try {
      const save: unknown = JSON.parse(row.save);
      return reply(200, { save: saveMeta(save) ? save : null });
    } catch {
      return reply(200, { save: null });
    }
  }
  if (request.method !== 'PUT') return reply(405, { error: 'method' });

  const put = await readPut(request);
  if (put instanceof Response) return put;
  return write(db, playerId, slot, put.save, put.meta, put.base, put.force, now);
}

/** /api/saves/slotN/versions and /api/saves/slotN/versions/<time>. */
function versionPath(path: string): { slot: string; ts: number | null } | null {
  const match = /^\/api\/saves\/(slot[1-3]|clear_auto|clear_pick)\/versions(?:\/(\d{1,15}))?$/.exec(path);
  const slot = match?.[1];
  if (!slot || !slotOf(`${SAVES_API}/${slot}`)) return null;
  const ts = match?.[2];
  return { slot, ts: ts === undefined ? null : Number(ts) };
}

async function listVersions(db: SaveDb, playerId: string, slot: string): Promise<Response> {
  const { results } = await db.prepare(`SELECT ts, chapter_id, turn_number FROM cloud_save_versions
    WHERE player_id = ? AND slot = ? ORDER BY ts DESC`).bind(playerId, slot).all<Row>();
  return reply(200, { versions: results.map(metaOf) });
}

async function getVersion(db: SaveDb, playerId: string, slot: string, ts: number): Promise<Response> {
  const row = await db.prepare('SELECT save FROM cloud_save_versions WHERE player_id = ? AND slot = ? AND ts = ?')
    .bind(playerId, slot, ts).first<{ save: string }>();
  if (!row) return reply(404, { error: 'not-found' });
  try {
    const save: unknown = JSON.parse(row.save);
    return saveMeta(save) ? reply(200, { save }) : reply(404, { error: 'not-found' });
  } catch {
    return reply(404, { error: 'not-found' });
  }
}

async function current(db: SaveDb, playerId: string, slot: string): Promise<Row | null> {
  return db.prepare('SELECT ts, chapter_id, turn_number, stored_at, day, writes FROM cloud_saves WHERE player_id = ? AND slot = ?')
    .bind(playerId, slot).first<Row>();
}

async function write(
  db: SaveDb, playerId: string, slot: string, save: Record<string, unknown>, meta: SaveMeta,
  base: number | null, force: boolean, now: number,
): Promise<Response> {
  const row = await current(db, playerId, slot);
  // Both sides changed since the last sync: the player chooses (like Steam Cloud's prompt).
  if (row && row.ts !== base && !force) return reply(409, { error: 'conflict', cloud: metaOf(row) });
  if (row && row.ts === meta.timestamp) return reply(200, { timestamp: meta.timestamp });

  const day = dayOf(now);
  if (row && now - row.stored_at < MIN_WRITE_GAP_MS) {
    return reply(429, { error: 'too-soon', retryAfterMs: MIN_WRITE_GAP_MS - (now - row.stored_at) });
  }
  if (row && row.day === day && row.writes >= DAILY_WRITES) return reply(429, { error: 'daily-limit' });

  const text = JSON.stringify(save);
  let changed: number;
  if (!row) {
    const [inserted] = await db.batch([
      db.prepare(`INSERT INTO cloud_saves (player_id, slot, ts, chapter_id, turn_number, save, stored_at, day, writes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT (player_id, slot) DO NOTHING`)
        .bind(playerId, slot, meta.timestamp, meta.chapterId, meta.turnNumber, text, now, day),
    ]);
    changed = inserted?.meta.changes ?? 0;
  } else {
    const guard = [playerId, slot, row.ts, now - MIN_WRITE_GAP_MS, day, DAILY_WRITES];
    const [, updated] = await db.batch([
      // Keeps the copy being replaced as one of the older versions, under the same guard,
      // so both happen or neither does; the oldest of the four is the one overwritten.
      db.prepare(`INSERT INTO cloud_save_versions (player_id, slot, position, ts, chapter_id, turn_number, save, replaced_at)
        SELECT player_id, slot, generation % ${OLDER_VERSIONS}, ts, chapter_id, turn_number, save, ? FROM cloud_saves WHERE ${GUARD}
        ON CONFLICT (player_id, slot, position) DO UPDATE SET ts = excluded.ts, chapter_id = excluded.chapter_id,
        turn_number = excluded.turn_number, save = excluded.save, replaced_at = excluded.replaced_at`)
        .bind(now, ...guard),
      db.prepare(`UPDATE cloud_saves SET ts = ?, chapter_id = ?, turn_number = ?, save = ?, stored_at = ?,
        writes = CASE WHEN day = ? THEN writes + 1 ELSE 1 END, day = ?, generation = generation + 1 WHERE ${GUARD}`)
        .bind(meta.timestamp, meta.chapterId, meta.turnNumber, text, now, day, day, ...guard),
    ]);
    changed = updated?.meta.changes ?? 0;
  }
  if (changed === 1) return reply(200, { timestamp: meta.timestamp });

  // Another device wrote in between: answer from what is there now.
  const after = await current(db, playerId, slot);
  if (after && after.ts === meta.timestamp) return reply(200, { timestamp: meta.timestamp });
  if (after && now - after.stored_at < MIN_WRITE_GAP_MS) {
    return reply(429, { error: 'too-soon', retryAfterMs: MIN_WRITE_GAP_MS - (now - after.stored_at) });
  }
  return after ? reply(409, { error: 'conflict', cloud: metaOf(after) }) : reply(503, { error: 'store-unavailable' });
}
