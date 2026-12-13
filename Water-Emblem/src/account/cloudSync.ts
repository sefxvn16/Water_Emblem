// Cloud saves for a player signed in with Darkoi (PLAN item 215).
// Saves stay on the device as before; the cloud holds a copy of each of the five save
// records (three battle files and two stage-clear saves, PLAN item 218).
// - When the game opens, each file is compared with its cloud copy and the newer one wins.
// - When a file is saved, that file is uploaded: a battle file when the player saves it, the
//   automatic stage-clear save once per stage won, the picked one when the player picks it.
//   The server takes at most 20 writes a file a day, so 100 a player.
// - When both copies changed since the last sync, the player chooses, as Steam Cloud asks.
// Every failure leaves the device copy as it is; the sync only reports what happened.

import type { SaveGameData } from '../storage/saveLoad';
import { ALL_SAVE_SLOTS, isClearSaveSlot, saveSlotLabel } from '../storage/saveSlots';

export const CLOUD_SLOTS = ALL_SAVE_SLOTS;
export type CloudSlot = typeof CLOUD_SLOTS[number];
export const LOGIN_URL = '/auth/login?to=/';
const BASE_KEY = 'we-cloud-base';
const REPLACED_KEY = 'we-cloud-replaced';

export interface SaveMeta {
  timestamp: number;
  chapterId: string;
  turnNumber: number;
}

export type CloudState = 'checking' | 'unavailable' | 'not-configured' | 'signed-out' | 'active' | 'offline';

export interface Conflict {
  slot: CloudSlot;
  local: SaveMeta;
  cloud: SaveMeta;
}

export interface CloudStatus {
  state: CloudState;
  handle: string;
  /** Last thing worth telling the player, e.g. "File 2 downloaded". */
  message: string;
  conflicts: Conflict[];
  busy: boolean;
}

export interface CloudHost {
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  readLocal: (slot: CloudSlot) => Promise<SaveGameData | null>;
  writeLocal: (slot: CloudSlot, data: SaveGameData) => Promise<boolean>;
  /** Checks and upgrades a save that came from the cloud; null when it is not a save. */
  checkSave: (raw: unknown) => SaveGameData | null;
  setTimeout: (fn: () => void, ms: number) => unknown;
}

export type Step = 'same' | 'push' | 'pull' | 'conflict';

/** What to do with one file, from the times of the device copy, the cloud copy and the last sync. */
export function decide(local: number | null, cloud: number | null, base: number | null): Step {
  if (local === cloud) return 'same';
  const localChanged = local !== base;
  const cloudChanged = cloud !== base;
  if (localChanged && cloudChanged) {
    if (local === null) return 'pull';
    if (cloud === null) return 'push';
    return 'conflict';
  }
  // A file deleted on one side is not deleted on the other.
  if (localChanged) return local === null ? 'same' : 'push';
  return cloud === null ? 'same' : 'pull';
}

export const metaOf = (save: SaveGameData): SaveMeta =>
  ({ timestamp: save.timestamp, chapterId: save.chapterId, turnNumber: save.turnState.turnNumber });

const label = (slot: CloudSlot): string => saveSlotLabel(slot);

export class CloudSync {
  private status: CloudStatus = { state: 'checking', handle: '', message: '', conflicts: [], busy: false };
  private listeners = new Set<(s: CloudStatus) => void>();
  private retrying = new Set<CloudSlot>();

  constructor(private readonly host: CloudHost) {}

  get current(): CloudStatus {
    return this.status;
  }

  subscribe(listener: (s: CloudStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => this.listeners.delete(listener);
  }

  private set(patch: Partial<CloudStatus>): void {
    this.status = { ...this.status, ...patch };
    for (const l of this.listeners) l(this.status);
  }

  private baseKey(): string {
    return `${BASE_KEY}:${this.status.handle}`;
  }

  private bases(): Record<string, number | null> {
    try {
      const raw: unknown = JSON.parse(this.host.storage.getItem(this.baseKey()) ?? '{}');
      return typeof raw === 'object' && raw !== null ? (raw as Record<string, number | null>) : {};
    } catch {
      return {};
    }
  }

  private setBase(slot: CloudSlot, timestamp: number | null): void {
    try {
      this.host.storage.setItem(this.baseKey(), JSON.stringify({ ...this.bases(), [slot]: timestamp }));
    } catch {
      // Without a record the next open compares again and asks if both copies differ.
    }
  }

  private async getJson(url: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> } | null> {
    try {
      const res = await this.host.fetch(url, { credentials: 'same-origin', cache: 'no-store', ...init, headers: { accept: 'application/json', ...(init?.headers ?? {}) } });
      if (!(res.headers.get('content-type') ?? '').includes('application/json')) return null;
      const body: unknown = await res.json();
      return { status: res.status, body: typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {} };
    } catch {
      return null;
    }
  }

  /** Asks the server who is signed in, then syncs every file. Local play (no server) shows nothing. */
  async start(): Promise<void> {
    const answer = await this.getJson('/auth/check');
    if (!answer) return this.set({ state: 'unavailable' });
    const state = answer.body.state;
    if (state === 'active') {
      this.set({ state: 'active', handle: typeof answer.body.handle === 'string' ? answer.body.handle : '' });
      await this.syncAll();
    } else if (state === 'signed-out' || state === 'not-configured' || state === 'offline') {
      this.set({ state });
    } else {
      this.set({ state: 'unavailable' });
    }
  }

  async syncAll(): Promise<void> {
    if (this.status.state !== 'active' || this.status.busy) return;
    this.set({ busy: true, message: 'Syncing with the cloud…' });
    const list = await this.getJson('/api/saves');
    if (!list || list.status !== 200 || typeof list.body.slots !== 'object' || list.body.slots === null) {
      this.set({ busy: false });
      return this.failed(list?.status ?? 0, typeof list?.body.error === 'string' ? list.body.error : '');
    }
    // A server from before PLAN item 218 lists only the battle files; the stage-clear saves
    // come under `clears` and are left alone when it is missing.
    const clears = typeof list.body.clears === 'object' && list.body.clears !== null
      ? list.body.clears as Record<string, SaveMeta | null> : null;
    const slots = { ...(list.body.slots as Record<string, SaveMeta | null>), ...(clears ?? {}) };
    const bases = this.bases();
    const conflicts: Conflict[] = [];
    const done: string[] = [];
    for (const slot of CLOUD_SLOTS) {
      if (isClearSaveSlot(slot) && !clears) continue;
      const local = await this.host.readLocal(slot);
      const cloud = slots[slot] ?? null;
      const step = decide(local?.timestamp ?? null, cloud?.timestamp ?? null, bases[slot] ?? null);
      if (step === 'same') {
        if (local) this.setBase(slot, local.timestamp);
      } else if (step === 'push') {
        if (await this.push(slot, false, true)) done.push(`${label(slot)} uploaded`);
      } else if (step === 'pull') {
        if (await this.pull(slot)) done.push(`${label(slot)} downloaded`);
      } else if (local && cloud) {
        conflicts.push({ slot, local: metaOf(local), cloud });
      }
    }
    this.set({ busy: false, conflicts, message: done.length > 0 ? `${done.join(', ')}.` : conflicts.length > 0 ? '' : 'Cloud saves are up to date.' });
  }

  /** The older cloud copies of one file, newest first (PLAN item 217); empty when signed out or offline. */
  async listVersions(slot: CloudSlot): Promise<SaveMeta[]> {
    if (this.status.state !== 'active') return [];
    const answer = await this.getJson(`/api/saves/${slot}/versions`);
    const versions = answer?.status === 200 ? answer.body.versions : null;
    if (!Array.isArray(versions)) return [];
    return versions.filter((v): v is SaveMeta => typeof v === 'object' && v !== null
      && typeof (v as SaveMeta).timestamp === 'number' && typeof (v as SaveMeta).chapterId === 'string'
      && typeof (v as SaveMeta).turnNumber === 'number');
  }

  /** One older cloud copy, checked like any save that comes from the cloud; null when it cannot be read. */
  async fetchVersion(slot: CloudSlot, timestamp: number): Promise<SaveGameData | null> {
    if (this.status.state !== 'active' || !Number.isSafeInteger(timestamp)) return null;
    const answer = await this.getJson(`/api/saves/${slot}/versions/${timestamp}`);
    if (answer?.status !== 200) return null;
    const save = this.host.checkSave(answer.body.save);
    return save && save.timestamp === timestamp ? save : null;
  }

  /** Uploads one file. `force` replaces a cloud copy that changed elsewhere (the player chose this device's copy). */
  async push(slot: CloudSlot, force = false, quiet = false): Promise<boolean> {
    if (this.status.state !== 'active') return false;
    const save = await this.host.readLocal(slot);
    if (!save) return false;
    const answer = await this.getJson(`/api/saves/${slot}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ save, base: this.bases()[slot] ?? null, force }),
    });
    if (answer?.status === 200) {
      this.setBase(slot, save.timestamp);
      if (!quiet) this.set({ message: `${label(slot)} saved to the cloud.` });
      return true;
    }
    if (answer?.status === 409 && answer.body.cloud) {
      const cloud = answer.body.cloud as SaveMeta;
      this.set({ conflicts: [...this.status.conflicts.filter((c) => c.slot !== slot), { slot, local: metaOf(save), cloud }] });
      return false;
    }
    if (answer?.status === 429 && answer.body.error === 'too-soon' && !this.retrying.has(slot)) {
      // Saved twice within a few seconds: upload the newest once the server allows it.
      this.retrying.add(slot);
      const wait = typeof answer.body.retryAfterMs === 'number' ? answer.body.retryAfterMs : 20_000;
      this.host.setTimeout(() => { this.retrying.delete(slot); void this.push(slot, force); }, wait + 500);
      return false;
    }
    this.failed(answer?.status ?? 0, typeof answer?.body.error === 'string' ? answer.body.error : '');
    return false;
  }

  /** Replaces the device copy with the cloud copy; a device copy that had changed is kept once in the browser. */
  async pull(slot: CloudSlot, keepReplaced = false): Promise<boolean> {
    const answer = await this.getJson(`/api/saves/${slot}`);
    if (answer?.status !== 200) {
      this.failed(answer?.status ?? 0, typeof answer?.body.error === 'string' ? answer.body.error : '');
      return false;
    }
    const save = this.host.checkSave(answer.body.save);
    if (!save) {
      this.set({ message: `The cloud copy of ${label(slot)} could not be read, so this device's copy was kept.` });
      return false;
    }
    if (keepReplaced) {
      const old = await this.host.readLocal(slot);
      try {
        if (old) this.host.storage.setItem(`${REPLACED_KEY}:${slot}`, JSON.stringify(old));
      } catch {
        // No room in the browser for the old copy; the choice was the player's.
      }
    }
    if (!(await this.host.writeLocal(slot, save))) return false;
    this.setBase(slot, save.timestamp);
    return true;
  }

  async resolve(slot: CloudSlot, keep: 'device' | 'cloud'): Promise<void> {
    const ok = keep === 'device' ? await this.push(slot, true, true) : await this.pull(slot, true);
    if (!ok) return;
    this.set({
      conflicts: this.status.conflicts.filter((c) => c.slot !== slot),
      message: keep === 'device' ? `${label(slot)}: this device's copy is now in the cloud.` : `${label(slot)}: the cloud copy is now on this device.`,
    });
  }

  /** Called after the player saves a file. */
  onLocalSaved(slot: string): void {
    if (this.status.state === 'active' && (CLOUD_SLOTS as readonly string[]).includes(slot)) void this.push(slot as CloudSlot);
  }

  async signOut(): Promise<void> {
    await this.getJson('/auth/logout', { method: 'POST' });
    this.set({ state: 'signed-out', handle: '', conflicts: [], message: '' });
  }

  private failed(status: number, error: string): void {
    if (status === 401 || status === 403) {
      this.set({ state: 'signed-out', handle: '', conflicts: [], message: 'Signed out of Darkoi. Saves stay on this device.' });
    } else if (error === 'daily-limit') {
      this.set({ message: "Today's cloud uploads for this file are used up. It is saved on this device and uploads when you open the game tomorrow." });
    } else {
      this.set({ message: 'The cloud could not be reached. Your save is kept on this device.' });
    }
  }
}
