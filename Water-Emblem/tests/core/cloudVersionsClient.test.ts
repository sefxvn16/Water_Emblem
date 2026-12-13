// PLAN item 217: the game asks the cloud for the older copies of a file and checks what comes back.
import { describe, expect, it } from 'vitest';
import { CloudSync, type CloudHost } from '../../src/account/cloudSync';
import type { SaveGameData } from '../../src/storage/saveLoad';

const save = (timestamp: number) => ({
  version: '6.0.0', timestamp, chapterId: 'chapter_01', turnState: { turnNumber: 2, activePhase: 'player_phase' }, extendedUnits: [],
}) as unknown as SaveGameData;
const jsonRes = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function sync(state: string, versions: Record<string, unknown>) {
  const asked: string[] = [];
  const host: CloudHost = {
    fetch: async (url) => {
      asked.push(url);
      if (url === '/auth/check') return jsonRes(200, { state, handle: 'chosen' });
      if (url === '/api/saves') return jsonRes(200, { slots: { slot1: null, slot2: null, slot3: null } });
      if (url === '/api/saves/slot1/versions') return jsonRes(200, {
        versions: Object.values(versions).map((v) => {
          const s = v as { timestamp: unknown; chapterId: unknown; turnState?: { turnNumber: unknown } };
          return { timestamp: s.timestamp, chapterId: s.chapterId, turnNumber: s.turnState?.turnNumber };
        }).reverse(),
      });
      const ts = url.split('/').pop() ?? '';
      if (url.startsWith('/api/saves/slot1/versions/') && ts in versions) return jsonRes(200, { save: versions[ts] });
      return jsonRes(404, { error: 'not-found' });
    },
    storage: { getItem: () => null, setItem: () => undefined },
    readLocal: async () => null,
    writeLocal: async () => true,
    checkSave: (raw) => (typeof raw === 'object' && raw !== null && 'timestamp' in raw ? raw as SaveGameData : null),
    setTimeout: () => undefined,
  };
  return { cloud: new CloudSync(host), asked };
}

describe('older cloud copies in the game', () => {
  it('lists the older copies and gives one back when the player is signed in', async () => {
    const { cloud } = sync('active', { 40: save(40), 30: save(30) });
    await cloud.start();
    expect((await cloud.listVersions('slot1')).map((v) => v.timestamp)).toEqual([40, 30]);
    expect((await cloud.fetchVersion('slot1', 30))?.timestamp).toBe(30);
    expect(await cloud.fetchVersion('slot1', 99)).toBeNull();
  });

  it('refuses a copy whose time is not the one asked for, and drops entries that are not saves', async () => {
    const { cloud } = sync('active', { 30: save(31), junk: { timestamp: 'x' } });
    await cloud.start();
    expect(await cloud.fetchVersion('slot1', 30)).toBeNull();
    expect((await cloud.listVersions('slot1')).map((v) => v.timestamp)).toEqual([31]);
  });

  it('asks the server nothing when the player is signed out', async () => {
    const { cloud, asked } = sync('signed-out', { 40: save(40) });
    await cloud.start();
    expect(await cloud.listVersions('slot1')).toEqual([]);
    expect(await cloud.fetchVersion('slot1', 40)).toBeNull();
    expect(asked).toEqual(['/auth/check']);
  });
});
