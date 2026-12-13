// Older copies of each save file on this device (PLAN item 217).
// Every time a file is saved, a copy of it goes here and only the newest BACKUPS_PER_FILE stay,
// so a player can go back to an earlier save after a mistake or a broken file, signed in or not.
// The copies live in their own IndexedDB database, so the saves database keeps its schema.
// Deleting a file leaves its copies here, which makes a delete recoverable too.

import Dexie, { type Table } from 'dexie';
import { loadGameState, type SaveGameData } from './saveLoad';
import { onSaved } from './saveEvents';

/** The current copy plus four older ones, the same as the cloud keeps. */
export const BACKUPS_PER_FILE = 5;

export interface BackupRecord {
  slot: string;
  timestamp: number;
  data: SaveGameData;
}

/** The part of the storage the backups need, so tests can use a plain array. */
export interface BackupStore {
  put(record: BackupRecord): Promise<void>;
  forSlot(slot: string): Promise<BackupRecord[]>;
  remove(slot: string, timestamps: number[]): Promise<void>;
}

/** Keeps a copy of what a file holds now, then drops all but the newest BACKUPS_PER_FILE. */
export async function recordBackup(store: BackupStore, slot: string, data: SaveGameData | null): Promise<void> {
  if (!data) return;
  await store.put({ slot, timestamp: data.timestamp, data });
  const all = (await store.forSlot(slot)).sort((a, b) => b.timestamp - a.timestamp);
  const extra = all.slice(BACKUPS_PER_FILE).map((r) => r.timestamp);
  if (extra.length > 0) await store.remove(slot, extra);
}

/** The copies of one file, newest first. */
export async function listBackups(store: BackupStore, slot: string): Promise<SaveGameData[]> {
  const all = await store.forSlot(slot);
  return all.sort((a, b) => b.timestamp - a.timestamp).map((r) => r.data);
}

/** One older copy shown to the player; data is null for a cloud copy not on this device yet. */
export interface Copy {
  timestamp: number;
  chapterId: string;
  turnNumber: number;
  where: string;
  data: SaveGameData | null;
}

/** Device copies first, cloud copies added when this device does not have them; newest first, current copy left out. */
export function mergeCopies(device: SaveGameData[], cloud: { timestamp: number; chapterId: string; turnNumber: number }[], current: number | null): Copy[] {
  const byTime = new Map<number, Copy>();
  for (const d of device) {
    byTime.set(d.timestamp, { timestamp: d.timestamp, chapterId: d.chapterId, turnNumber: d.turnState.turnNumber, where: 'this device', data: d });
  }
  for (const c of cloud) {
    const known = byTime.get(c.timestamp);
    if (known) known.where = 'this device and cloud';
    else byTime.set(c.timestamp, { ...c, where: 'cloud', data: null });
  }
  return [...byTime.values()].filter((c) => c.timestamp !== current).sort((a, b) => b.timestamp - a.timestamp);
}

class BackupDatabase extends Dexie {
  backups!: Table<BackupRecord, [string, number]>;

  constructor() {
    super('water_emblem_backups');
    this.version(1).stores({ backups: '[slot+timestamp], slot' });
  }
}

let database: BackupDatabase | null = null;
const db = (): BackupDatabase => (database ??= new BackupDatabase());

export const deviceBackups: BackupStore = {
  put: async (record) => { await db().backups.put(record); },
  forSlot: (slot) => db().backups.where('slot').equals(slot).toArray(),
  remove: async (slot, timestamps) => { await db().backups.bulkDelete(timestamps.map((t): [string, number] => [slot, t])); },
};

let started = false;
/** Records a copy after every save; a failure never stops the save itself. */
export function startSaveBackups(): void {
  if (started) return;
  started = true;
  onSaved((slot) => {
    void loadGameState(slot)
      .then((data) => recordBackup(deviceBackups, slot, data))
      .catch((error: unknown) => console.error('Failed to keep a backup copy:', error));
  });
}
