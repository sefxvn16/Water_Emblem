// PLAN item 215: the game's side of cloud saves (src/account/cloudSync.ts).
import { describe, expect, it } from 'vitest';
import { CloudSync, decide, type CloudHost, type CloudSlot } from '../../src/account/cloudSync';
import type { SaveGameData } from '../../src/storage/saveLoad';

const save = (timestamp: number) => ({
  version: '6.0.0', timestamp, chapterId: 'chapter_01', turnState: { turnNumber: 2, activePhase: 'player_phase' },
  extendedUnits: [],
}) as unknown as SaveGameData;

const jsonRes = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** A fake server and device; `cloud` and `local` hold the copies by file. */
function world(local: Partial<Record<CloudSlot, SaveGameData>>, cloud: Partial<Record<CloudSlot, SaveGameData>>, bases: Record<string, number | null> = {}) {
  const storage = new Map<string, string>([['we-cloud-base:chosen', JSON.stringify(bases)]]);
  const puts: { slot: string; body: { base: number | null; force: boolean } }[] = [];
  const timers: (() => void)[] = [];
  const fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url === '/auth/check') return jsonRes(200, { state: 'active', handle: 'chosen' });
    if (url === '/auth/logout') return jsonRes(200, { state: 'signed-out' });
    if (url === '/api/saves') {
      const slots: Record<string, object | null> = {};
      for (const s of ['slot1', 'slot2', 'slot3'] as CloudSlot[]) {
        const c = cloud[s];
        slots[s] = c ? { timestamp: c.timestamp, chapterId: c.chapterId, turnNumber: c.turnState.turnNumber } : null;
      }
      return jsonRes(200, { slots });
    }
    const slot = url.split('/').pop() as CloudSlot;
    if (init?.method === 'PUT') {
      const body = JSON.parse(String(init.body)) as { save: SaveGameData; base: number | null; force: boolean };
      puts.push({ slot, body });
      const c = cloud[slot];
      if (c && c.timestamp !== body.base && !body.force) {
        return jsonRes(409, { error: 'conflict', cloud: { timestamp: c.timestamp, chapterId: c.chapterId, turnNumber: 2 } });
      }
      cloud[slot] = body.save;
      return jsonRes(200, { timestamp: body.save.timestamp });
    }
    return jsonRes(200, { save: cloud[slot] ?? null });
  };
  const host: CloudHost = {
    fetch,
    storage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => { storage.set(k, v); } },
    readLocal: async (slot) => local[slot] ?? null,
    writeLocal: async (slot, data) => { local[slot] = data; return true; },
    checkSave: (raw) => (raw && typeof raw === 'object' ? (raw as SaveGameData) : null),
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
  };
  const base = () => JSON.parse(storage.get('we-cloud-base:chosen') ?? '{}') as Record<string, number | null>;
  return { host, local, cloud, puts, base, storage, timers };
}

describe('choosing what to do with a file', () => {
  it('follows the side that changed since the last sync', () => {
    expect(decide(5, 5, 5)).toBe('same');
    expect(decide(6, 5, 5)).toBe('push');
    expect(decide(5, 6, 5)).toBe('pull');
    expect(decide(null, 6, null)).toBe('pull');
    expect(decide(6, null, null)).toBe('push');
    expect(decide(7, 8, 5)).toBe('conflict');
    expect(decide(7, 8, null)).toBe('conflict');
  });

  it('never deletes a copy because the other side deleted it', () => {
    expect(decide(null, 5, 5)).toBe('same');
    expect(decide(5, null, 5)).toBe('same');
  });
});

describe('syncing when the game opens', () => {
  it('uploads new device files and downloads new cloud files', async () => {
    const w = world({ slot1: save(10) }, { slot2: save(20) });
    const sync = new CloudSync(w.host);
    await sync.start();
    expect(sync.current.state).toBe('active');
    expect(w.cloud.slot1?.timestamp).toBe(10);
    expect(w.local.slot2?.timestamp).toBe(20);
    expect(w.base()).toMatchObject({ slot1: 10, slot2: 20 });
    expect(sync.current.conflicts).toEqual([]);
  });

  it('asks the player when both copies changed, and keeps the replaced device copy once', async () => {
    const w = world({ slot1: save(30) }, { slot1: save(40) }, { slot1: 10 });
    const sync = new CloudSync(w.host);
    await sync.start();
    expect(sync.current.conflicts.map((c) => [c.slot, c.local.timestamp, c.cloud.timestamp])).toEqual([['slot1', 30, 40]]);
    expect(w.local.slot1?.timestamp).toBe(30);
    await sync.resolve('slot1', 'cloud');
    expect(w.local.slot1?.timestamp).toBe(40);
    expect(JSON.parse(w.storage.get('we-cloud-replaced:slot1') ?? '{}').timestamp).toBe(30);
    expect(sync.current.conflicts).toEqual([]);
  });

  it('can keep the device copy instead', async () => {
    const w = world({ slot3: save(30) }, { slot3: save(40) }, { slot3: 10 });
    const sync = new CloudSync(w.host);
    await sync.start();
    await sync.resolve('slot3', 'device');
    expect(w.cloud.slot3?.timestamp).toBe(30);
    expect(w.puts.at(-1)?.body.force).toBe(true);
  });

  it('stays quiet where no server runs (local play)', async () => {
    const w = world({}, {});
    w.host.fetch = async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
    const sync = new CloudSync(w.host);
    await sync.start();
    expect(sync.current.state).toBe('unavailable');
  });
});

describe('uploading after a save', () => {
  it('uploads only the file the player saved, against the last synced copy', async () => {
    const w = world({ slot1: save(10) }, { slot1: save(10) }, { slot1: 10 });
    const sync = new CloudSync(w.host);
    await sync.start();
    expect(w.puts).toHaveLength(0);
    w.local.slot1 = save(11);
    sync.onLocalSaved('slot1');
    await new Promise((r) => setTimeout(r, 0));
    expect(w.puts).toEqual([{ slot: 'slot1', body: expect.objectContaining({ base: 10, force: false }) }]);
    expect(w.base().slot1).toBe(11);
    sync.onLocalSaved('main');
    await new Promise((r) => setTimeout(r, 0));
    expect(w.puts).toHaveLength(1);
  });

  it('keeps the save on the device and says so when the daily uploads are used up', async () => {
    const w = world({ slot1: save(10) }, {}, {});
    const sync = new CloudSync(w.host);
    await sync.start();
    w.local.slot1 = save(11);
    const real = w.host.fetch;
    w.host.fetch = async (url, init) => (init?.method === 'PUT' ? jsonRes(429, { error: 'daily-limit' }) : real(url, init));
    expect(await sync.push('slot1')).toBe(false);
    expect(sync.current.message).toContain('used up');
    expect(w.base().slot1).toBe(10);
  });

  it('tries once more after a "too soon" answer', async () => {
    const w = world({ slot1: save(10) }, {}, {});
    const sync = new CloudSync(w.host);
    await sync.start();
    const real = w.host.fetch;
    let refused = false;
    w.host.fetch = async (url, init) => {
      if (init?.method === 'PUT' && !refused) { refused = true; return jsonRes(429, { error: 'too-soon', retryAfterMs: 5000 }); }
      return real(url, init);
    };
    w.local.slot1 = save(12);
    expect(await sync.push('slot1')).toBe(false);
    expect(w.timers).toHaveLength(1);
    w.timers[0]!();
    await new Promise((r) => setTimeout(r, 0));
    expect(w.cloud.slot1?.timestamp).toBe(12);
  });
});
