// Starts cloud saves for the hosted game (PLAN item 215). Local runs have no /auth/check,
// so the sync stays 'unavailable' and the title screen shows nothing about it.
import { CloudSync, type CloudHost } from './cloudSync';
import { loadGameState, migrateSaveGameData, storeSaveAsIs } from '../storage/saveLoad';
import { onSaved } from '../storage/saveEvents';

const host: CloudHost = {
  fetch: (input, init) => window.fetch(input, init),
  storage: {
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
  },
  readLocal: (slot) => loadGameState(slot),
  writeLocal: (slot, data) => storeSaveAsIs(data, slot),
  checkSave: (raw) => migrateSaveGameData(raw),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
};

export const cloudSync = new CloudSync(host);

let started = false;
export function startCloudSync(): void {
  if (started) return;
  started = true;
  onSaved((slot) => cloudSync.onLocalSaved(slot));
  void cloudSync.start();
}
