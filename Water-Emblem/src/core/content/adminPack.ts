// What the hosted admin page stores on the server (PLAN item 210): the content
// pack (names, pictures, dialogue) and the tuning pack (numbers) in one record.
// Pure code: no React, no DOM, no storage.
import { checkContentPack, type ContentBase, type ContentPack } from './contentPack';
import { checkTuningPack, emptyTuningPack, type TuningBase, type TuningPack } from './tuningPack';

export const ADMIN_FORMAT = 'water-emblem-admin';
export const ADMIN_VERSION = 1;

export interface AdminBases {
  readonly content: ContentBase;
  readonly tuning: TuningBase;
}

export interface AdminPack {
  readonly format: typeof ADMIN_FORMAT;
  readonly version: typeof ADMIN_VERSION;
  readonly content: ContentPack;
  readonly tuning: TuningPack;
}

export type AdminCheck =
  | { readonly ok: true; readonly pack: AdminPack }
  | { readonly ok: false; readonly error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Check a whole record. Any problem refuses the whole record, so a half-good pack is never used. */
export function checkAdminPack(raw: unknown, bases: AdminBases): AdminCheck {
  if (!isRecord(raw) || raw.format !== ADMIN_FORMAT) return { ok: false, error: `cần format "${ADMIN_FORMAT}"` };
  if (raw.version !== ADMIN_VERSION) return { ok: false, error: `phiên bản ${String(raw.version)} chưa được hỗ trợ` };
  const extra = Object.keys(raw).find((key) => !['format', 'version', 'content', 'tuning'].includes(key));
  if (extra !== undefined) return { ok: false, error: `mục lạ: ${extra}` };
  const content = checkContentPack(raw.content, bases.content);
  if (!content.ok) {
    const first = content.problems[0];
    return { ok: false, error: `nội dung: ${content.error ?? `${first?.section} ${first?.id} ${first?.field}: ${first?.message}`}` };
  }
  const tuning = raw.tuning === undefined ? { ok: true as const, pack: emptyTuningPack() } : checkTuningPack(raw.tuning, bases.tuning);
  if (!tuning.ok) {
    const first = tuning.problems[0];
    return { ok: false, error: `chỉ số: ${tuning.error ?? `${first?.section} ${first?.id} ${first?.field}: ${first?.message}`}` };
  }
  return { ok: true, pack: { format: ADMIN_FORMAT, version: ADMIN_VERSION, content: content.pack, tuning: tuning.pack } };
}

export function makeAdminPack(content: ContentPack, tuning: TuningPack): AdminPack {
  return { format: ADMIN_FORMAT, version: ADMIN_VERSION, content, tuning };
}
