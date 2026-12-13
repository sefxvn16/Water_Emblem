// Cloud copies of the three save files for a signed-in Darkoi player (PLAN item 215).
// Since PLAN item 216 the site uses cloudSavesD1.ts when a D1 database is bound; this KV
// version stays for a site that only has the KV namespace, and shares its checks with it.
// One Workers KV value per player and file, holding the save, the copy it replaced and a
// small write count. Cloudflare's free plan allows 1,000 KV writes a day for the whole site,
// so each file takes at most one write every MIN_WRITE_GAP_MS and DAILY_WRITES a day (5 files, so 100 a player).
// Refusals never lose anything: the game keeps its own copy on the device and tries later.

import { SECURITY_HEADERS } from './gatePages';

export const SAVES_API = '/api/saves';
export const CLOUD_SLOTS = ['slot1', 'slot2', 'slot3'] as const;
/** The two stage-clear saves (PLAN item 218); listed apart so the battle-file list keeps its shape. */
export const CLEAR_SLOTS = ['clear_auto', 'clear_pick'] as const;
const ALL_SLOTS: readonly string[] = [...CLOUD_SLOTS, ...CLEAR_SLOTS];
export const MIN_WRITE_GAP_MS = 20_000;
export const DAILY_WRITES = 20;
// D1 keeps a row up to 2,000,000 bytes, so a save stays a little under that.
export const MAX_SAVE_BYTES = 1_900_000;

/** The part of a Workers KV namespace this file uses. */
export interface SaveStore {
  get(key: string, type: 'text'): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface SaveMeta {
  timestamp: number;
  chapterId: string;
  turnNumber: number;
}

interface Stored {
  v: 1;
  save: Record<string, unknown>;
  previous: Record<string, unknown> | null;
  storedAt: number;
  day: string;
  writes: number;
}

export const isSavesPath = (path: string): boolean => path === SAVES_API || path.startsWith(`${SAVES_API}/`);
export const saveKey = (playerId: string, slot: string): string => `save:${encodeURIComponent(playerId)}:${slot}`;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The few fields the server checks; the game checks the whole save when it loads it. */
export function saveMeta(save: unknown): SaveMeta | null {
  if (!isRecord(save) || typeof save.version !== 'string' || typeof save.chapterId !== 'string') return null;
  if (typeof save.timestamp !== 'number' || !Number.isInteger(save.timestamp) || save.timestamp < 0) return null;
  const turn = isRecord(save.turnState) ? save.turnState.turnNumber : null;
  if (typeof turn !== 'number' || !Number.isFinite(turn)) return null;
  return { timestamp: save.timestamp, chapterId: save.chapterId, turnNumber: turn };
}

export function reply(status: number, body: object): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' } });
}

async function readStored(store: SaveStore, key: string): Promise<Stored | null> {
  const text = await store.get(key, 'text');
  if (text === null) return null;
  try {
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || raw.v !== 1 || !saveMeta(raw.save) || typeof raw.storedAt !== 'number') return null;
    return {
      v: 1,
      save: raw.save as Record<string, unknown>,
      previous: isRecord(raw.previous) ? raw.previous : null,
      storedAt: raw.storedAt,
      day: typeof raw.day === 'string' ? raw.day : '',
      writes: typeof raw.writes === 'number' ? raw.writes : 0,
    };
  } catch {
    return null;
  }
}

export interface PutBody {
  save: Record<string, unknown>;
  meta: SaveMeta;
  /** Cloud copy's timestamp at the device's last sync; null when it had none. */
  base: number | null;
  force: boolean;
}

/** Reads and checks the body of a PUT; a Response when it is refused. */
export async function readPut(request: Request): Promise<PutBody | Response> {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_SAVE_BYTES) return reply(413, { error: 'too-large' });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, { error: 'bad-body' });
  }
  if (!isRecord(body)) return reply(400, { error: 'bad-body' });
  const meta = saveMeta(body.save);
  const base = body.base === null || typeof body.base === 'number' ? body.base : undefined;
  if (!meta || base === undefined || !isRecord(body.save)) return reply(400, { error: 'bad-body' });
  return { save: body.save, meta, base, force: body.force === true };
}

export const slotOf = (path: string): string | null => {
  const slot = path.slice(SAVES_API.length + 1);
  return ALL_SLOTS.includes(slot) ? slot : null;
};

export async function handleSaves(request: Request, store: SaveStore, playerId: string, now: number): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path === SAVES_API) {
    if (request.method !== 'GET') return reply(405, { error: 'method' });
    const slots: Record<string, SaveMeta | null> = {};
    const clears: Record<string, SaveMeta | null> = {};
    for (const slot of ALL_SLOTS) {
      const stored = await readStored(store, saveKey(playerId, slot));
      const list = (CLEAR_SLOTS as readonly string[]).includes(slot) ? clears : slots;
      list[slot] = stored ? saveMeta(stored.save) : null;
    }
    return reply(200, { slots, clears });
  }

  const slot = slotOf(path);
  if (!slot) return reply(404, { error: 'not-found' });
  const key = saveKey(playerId, slot);

  if (request.method === 'GET') {
    const stored = await readStored(store, key);
    return reply(200, { save: stored?.save ?? null });
  }
  if (request.method !== 'PUT') return reply(405, { error: 'method' });

  const put = await readPut(request);
  if (put instanceof Response) return put;
  const { meta, base } = put;
  const body = { save: put.save, force: put.force };

  const current = await readStored(store, key);
  const cloud = current ? saveMeta(current.save) : null;
  // Both sides changed since the last sync: the player chooses (like Steam Cloud's prompt).
  if (cloud && cloud.timestamp !== base && body.force !== true) return reply(409, { error: 'conflict', cloud });
  if (cloud && cloud.timestamp === meta.timestamp) return reply(200, { timestamp: meta.timestamp });

  const day = new Date(now).toISOString().slice(0, 10);
  const writes = current && current.day === day ? current.writes : 0;
  if (current && now - current.storedAt < MIN_WRITE_GAP_MS) {
    return reply(429, { error: 'too-soon', retryAfterMs: MIN_WRITE_GAP_MS - (now - current.storedAt) });
  }
  if (writes >= DAILY_WRITES) return reply(429, { error: 'daily-limit' });

  const next: Stored = { v: 1, save: body.save, previous: current?.save ?? null, storedAt: now, day, writes: writes + 1 };
  try {
    await store.put(key, JSON.stringify(next));
  } catch {
    // Usually the site's daily write allowance is used up; the device copy stays the real one.
    return reply(503, { error: 'store-unavailable' });
  }
  return reply(200, { timestamp: meta.timestamp });
}
