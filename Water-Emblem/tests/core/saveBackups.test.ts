// PLAN item 217: the device keeps the last copies of each save file so a player can go back.
import { describe, expect, it } from 'vitest';
import { BACKUPS_PER_FILE, listBackups, recordBackup, type BackupRecord, type BackupStore } from '../../src/storage/saveBackups';
import type { SaveGameData } from '../../src/storage/saveLoad';

function memoryStore(): BackupStore & { records: BackupRecord[] } {
  const store = {
    records: [] as BackupRecord[],
    put: async (r: BackupRecord) => {
      store.records = store.records.filter((x) => !(x.slot === r.slot && x.timestamp === r.timestamp)).concat(r);
    },
    forSlot: async (slot: string) => store.records.filter((r) => r.slot === slot),
    remove: async (slot: string, ts: number[]) => {
      store.records = store.records.filter((r) => !(r.slot === slot && ts.includes(r.timestamp)));
    },
  };
  return store;
}

const save = (timestamp: number, turn = 1): SaveGameData => ({
  version: '6.0.0', timestamp, slot: 'slot1', chapterId: 'chapter_02', turnState: { turnNumber: turn, activePhase: 'player_phase' },
  extendedUnits: [], rngSeed: 1, chapterOutcome: 'ongoing', showStoryIntro: false, combatLog: [], gold: 0, villageStates: {},
} as unknown as SaveGameData);

describe('save backups on the device', () => {
  it('keeps the newest five copies of a file, newest first', async () => {
    const store = memoryStore();
    for (let t = 1; t <= 8; t += 1) await recordBackup(store, 'slot1', save(t, t));
    expect(BACKUPS_PER_FILE).toBe(5);
    expect((await listBackups(store, 'slot1')).map((s) => s.timestamp)).toEqual([8, 7, 6, 5, 4]);
  });

  it('keeps each file apart, so saving one file never pushes out the copies of another', async () => {
    const store = memoryStore();
    await recordBackup(store, 'slot2', save(50));
    for (let t = 1; t <= 9; t += 1) await recordBackup(store, 'slot1', save(t));
    expect((await listBackups(store, 'slot2')).map((s) => s.timestamp)).toEqual([50]);
  });

  it('records nothing for an empty file and does not double a copy saved twice', async () => {
    const store = memoryStore();
    await recordBackup(store, 'slot3', null);
    await recordBackup(store, 'slot3', save(7));
    await recordBackup(store, 'slot3', save(7));
    expect(store.records).toHaveLength(1);
  });
});

describe('the list of older copies', () => {
  it('joins device and cloud copies once each, newest first, without the copy in the file now', async () => {
    const { mergeCopies } = await import('../../src/storage/saveBackups');
    const list = mergeCopies(
      [save(50, 5), save(40, 4), save(20, 2)],
      [{ timestamp: 40, chapterId: 'chapter_02', turnNumber: 4 }, { timestamp: 30, chapterId: 'chapter_02', turnNumber: 3 }],
      50,
    );
    expect(list.map((c) => [c.timestamp, c.where, c.data !== null])).toEqual([
      [40, 'this device and cloud', true],
      [30, 'cloud', false],
      [20, 'this device', true],
    ]);
  });
});
