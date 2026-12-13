// PLAN item 218: five save records a player (three battle files, two stage-clear saves),
// and their cloud copies.
import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import { SESSION_COOKIE } from '../../server/darkoiGate';
import { cookieKey, seal } from '../../server/sealedCookie';
import { CLEAR_SLOTS, CLOUD_SLOTS as SERVER_BATTLE_SLOTS, DAILY_WRITES, type SaveStore } from '../../server/cloudSaves';
import { handleAccount, type AccountEnv } from '../../server/playerAccount';
import { CLOUD_SLOTS, CloudSync, type CloudHost } from '../../src/account/cloudSync';
import type { SaveGameData } from '../../src/storage/saveLoad';
import {
  ALL_SAVE_SLOTS, BATTLE_SAVE_SLOTS, CLEAR_AUTO_SLOT, CLEAR_PICK_SLOT, CLEAR_SAVE_SLOTS, isClearSaveSlot, saveSlotLabel,
} from '../../src/storage/saveSlots';

const crypto = webcrypto as unknown as Crypto;
const SITE = 'https://we.darkoi.com';
const SECRET = 'f'.repeat(48);
const T0 = Date.UTC(2026, 11, 13, 8, 0, 0);

const save = (timestamp: number, chapterId = 'chapter_01') => ({
  version: '6.0.0', timestamp, chapterId, turnState: { turnNumber: 4, activePhase: 'player_phase' }, extendedUnits: [],
});

function memoryStore(): SaveStore & { puts: number } {
  const data = new Map<string, string>();
  const store = {
    puts: 0,
    get: async (key: string) => data.get(key) ?? null,
    put: async (key: string, value: string) => { store.puts += 1; data.set(key, value); },
  };
  return store;
}

async function call(env: AccountEnv, path: string, init: { method?: string; body?: object } = {}) {
  const key = await cookieKey(crypto, SECRET);
  if (!key) throw new Error('no key');
  const session = await seal(crypto, key, SESSION_COOKIE, {
    v: 1, playerId: 'p_a', handle: 'p_a', accessToken: 'at', refreshToken: 'rt',
    accessExpiresAt: T0 + 3_000_000, checkedAt: T0, expiresAt: T0 + 86_400_000,
  });
  const headers: Record<string, string> = { accept: 'application/json', cookie: `${SESSION_COOKIE}=${session}` };
  if (init.method && init.method !== 'GET') headers.origin = SITE;
  const req = new Request(`${SITE}${path}`, { method: init.method ?? 'GET', headers, body: init.body ? JSON.stringify(init.body) : undefined });
  const res = await handleAccount(req, env, { fetch: async () => { throw new Error('offline'); }, now: () => T0, crypto });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe('the five save records', () => {
  it('are three battle files and two stage-clear saves, in that order', () => {
    expect(ALL_SAVE_SLOTS).toEqual(['slot1', 'slot2', 'slot3', 'clear_auto', 'clear_pick']);
    expect(BATTLE_SAVE_SLOTS.map(saveSlotLabel)).toEqual(['File 1', 'File 2', 'File 3']);
    expect(saveSlotLabel(CLEAR_AUTO_SLOT)).toBe('Stage clear (auto)');
    expect(saveSlotLabel(CLEAR_PICK_SLOT)).toBe('Stage clear (your pick)');
    expect(CLEAR_SAVE_SLOTS.every(isClearSaveSlot)).toBe(true);
    expect(BATTLE_SAVE_SLOTS.some(isClearSaveSlot)).toBe(false);
  });

  it('are the same on the server and in the game', () => {
    expect([...SERVER_BATTLE_SLOTS, ...CLEAR_SLOTS]).toEqual([...CLOUD_SLOTS]);
  });
});

describe('cloud copies of the stage-clear saves', () => {
  it('stores them and lists them apart from the battle files', async () => {
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: memoryStore() };
    const put = await call(env, '/api/saves/clear_auto', { method: 'PUT', body: { save: save(500, 'chapter_02'), base: null } });
    expect(put.status).toBe(200);
    const list = await call(env, '/api/saves');
    expect(list.body.slots).toEqual({ slot1: null, slot2: null, slot3: null });
    expect(list.body.clears).toEqual({ clear_auto: { timestamp: 500, chapterId: 'chapter_02', turnNumber: 4 }, clear_pick: null });
    const got = await call(env, '/api/saves/clear_auto');
    expect((got.body.save as { timestamp: number }).timestamp).toBe(500);
  });

  it('still refuses any other file name', async () => {
    const env = { SESSION_SECRET: SECRET, WE_ADMIN_KV: memoryStore() };
    expect((await call(env, '/api/saves/clear_other')).status).toBe(404);
    expect((await call(env, '/api/saves/slot4')).status).toBe(404);
  });

  it('keeps the daily cap at 20 writes a file, so at most 100 a player', () => {
    expect(DAILY_WRITES * CLOUD_SLOTS.length).toBe(100);
  });
});

function host(local: Record<string, SaveGameData>, listing: Record<string, unknown>) {
  const puts: string[] = [];
  const h: CloudHost = {
    fetch: async (url: string, init?: RequestInit) => {
      const json = (body: object) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url === '/auth/check') return json({ state: 'active', handle: 'chosen' });
      if (url === '/api/saves') return json(listing);
      if (init?.method === 'PUT') {
        puts.push(url.split('/').pop() ?? '');
        return json({ timestamp: (JSON.parse(String(init.body)) as { save: SaveGameData }).save.timestamp });
      }
      return json({ save: null });
    },
    storage: { getItem: () => null, setItem: () => {} },
    readLocal: async (slot) => local[slot] ?? null,
    writeLocal: async () => true,
    checkSave: (raw) => (raw && typeof raw === 'object' ? (raw as SaveGameData) : null),
    setTimeout: () => 0,
  };
  return { h, puts };
}

describe('syncing the stage-clear saves', () => {
  const local = { clear_auto: save(70) as unknown as SaveGameData, slot2: save(60) as unknown as SaveGameData };
  const empty = { slot1: null, slot2: null, slot3: null };

  it('uploads them with the battle files', async () => {
    const { h, puts } = host(local, { slots: empty, clears: { clear_auto: null, clear_pick: null } });
    await new CloudSync(h).start();
    expect(puts.sort()).toEqual(['clear_auto', 'slot2']);
  });

  it('leaves them alone on a server that does not list them yet', async () => {
    const { h, puts } = host(local, { slots: empty });
    await new CloudSync(h).start();
    expect(puts).toEqual(['slot2']);
  });
});
