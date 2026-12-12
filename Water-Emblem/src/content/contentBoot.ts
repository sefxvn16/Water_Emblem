// Start-up step for the content and tuning packs (PLAN items 183, 210). main.tsx loads the
// game only after this module, so it runs before any game module parses the data: it writes
// the packs' names, pictures and numbers into the same data objects.
// Which pack is used:
// - the hosted site answered with a record: data/content/content_pack.json, then that record;
// - no server answered (local dev, browser tests): data/content/content_pack.json, then the
//   copy the admin page saved in this browser, as before.
import './serverPackBoot';
import defaultPackJson from '../../data/content/content_pack.json' with { type: 'json' };
import { applyContentPack } from '../core/content/applyContent';
import { checkContentPack, emptyContentPack, mergeContentPacks, type ContentPack } from '../core/content/contentPack';
import { applyTuningPack, checkTuningPack, emptyTuningPack, type TuningPack } from '../core/content/tuningPack';
import { checkAdminPack } from '../core/content/adminPack';
import { adminBases, contentSources, tuningSources } from './contentSources';
import { serverPackState } from './serverPack';

/** Browser storage key of the pack saved by the admin page when there is no server. */
export const CONTENT_STORAGE_KEY = 'water-emblem:content-pack';
/** Same, for the numbers. */
export const TUNING_STORAGE_KEY = 'water-emblem:tuning-pack';

/** Names and pictures as the game ships them, before any pack. */
export const contentBase = adminBases.content;
/** Numbers as the game ships them, before any pack. */
export const tuningBase = adminBases.tuning;

function readBrowserPack(): { pack: ContentPack | null; problem: string | null } {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(CONTENT_STORAGE_KEY);
    if (raw === null) return { pack: null, problem: null };
    const saved = checkContentPack(JSON.parse(raw), contentBase);
    return saved.ok ? { pack: saved.pack, problem: null } : { pack: null, problem: 'Bản lưu trong trình duyệt không hợp lệ nên bị bỏ qua.' };
  } catch {
    return { pack: null, problem: 'Không đọc được bản lưu trong trình duyệt nên bị bỏ qua.' };
  }
}

function readBrowserTuning(): { pack: TuningPack | null; problem: string | null } {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(TUNING_STORAGE_KEY);
    if (raw === null) return { pack: null, problem: null };
    const saved = checkTuningPack(JSON.parse(raw), tuningBase);
    return saved.ok ? { pack: saved.pack, problem: null } : { pack: null, problem: 'Chỉ số lưu trong trình duyệt không hợp lệ nên bị bỏ qua.' };
  } catch {
    return { pack: null, problem: 'Không đọc được chỉ số lưu trong trình duyệt nên bị bỏ qua.' };
  }
}

function readPacks() {
  const fromFile = checkContentPack(defaultPackJson, contentBase);
  const defaultPack = fromFile.ok ? fromFile.pack : emptyContentPack();
  const problems: string[] = fromFile.ok ? [] : ['data/content/content_pack.json không hợp lệ nên bị bỏ qua.'];
  const server = serverPackState();
  const browser = readBrowserPack();
  let savedPack: ContentPack | null = null;
  let tuning: TuningPack = emptyTuningPack();
  if (server.state === 'pack') {
    const checked = checkAdminPack(server.raw, adminBases);
    if (checked.ok) {
      savedPack = checked.pack.content;
      tuning = checked.pack.tuning;
    } else {
      problems.push(`Bản lưu trên máy chủ không hợp lệ nên bị bỏ qua (${checked.error}).`);
    }
  } else if (server.state === 'none') {
    savedPack = browser.pack;
    if (browser.problem) problems.push(browser.problem);
    const browserTuning = readBrowserTuning();
    if (browserTuning.pack) tuning = browserTuning.pack;
    if (browserTuning.problem) problems.push(browserTuning.problem);
  }
  return { defaultPack, savedPack, browserPack: browser.pack, tuning, problem: problems.length > 0 ? problems.join(' ') : null };
}

const packs = readPacks();
/** Pack shipped in data/content (what a fresh browser sees). */
export const defaultContentPack = packs.defaultPack;
/** Pack saved by the admin page (on the server, or in this browser when there is no server). */
export const savedContentPack = packs.savedPack;
/** Copy an older admin page left in this browser, offered for upload once a server exists. */
export const browserContentPack = packs.browserPack;
/** Why a pack was skipped at start-up, for the admin page to show. */
export const contentBootProblem = packs.problem;
/** The pack the game is using now. */
export const activeContentPack = savedContentPack ? mergeContentPacks(defaultContentPack, savedContentPack) : defaultContentPack;
/** The numbers the game is using now. */
export const activeTuningPack = packs.tuning;

applyContentPack(activeContentPack, contentSources);
applyTuningPack(activeTuningPack, tuningSources);
