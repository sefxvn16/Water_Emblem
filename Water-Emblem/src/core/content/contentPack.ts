// Content pack: display names and pictures layered over the game data by id
// (PLAN item 183). Ids never change, so renaming never breaks saves or rules.
// Pure code: no React, no DOM, no storage.

export const CONTENT_FORMAT = 'water-emblem-content';
export const CONTENT_VERSION = 1;

/** Sections the admin page can change, and the fields each one has. */
export const CONTENT_SECTIONS = {
  characters: ['name', 'title', 'avatar'],
  classes: ['name'],
  items: ['name', 'image'],
  skills: ['name', 'description'],
  terrains: ['name', 'icon', 'color', 'image'],
  chapters: ['name', 'objective'],
  maps: ['name'],
  units: ['name'],
  speakers: ['name'],
  dialogues: ['speaker', 'text'],
  regions: ['name', 'ruler', 'notable', 'description', 'figure', 'portrait'],
  images: ['image'],
  texts: ['text'],
  sounds: ['audio'],
} as const;

export type ContentSection = keyof typeof CONTENT_SECTIONS;
export const SECTION_IDS = Object.keys(CONTENT_SECTIONS) as ContentSection[];

/** id -> field -> value. Unit and dialogue ids are "chapterId/unitId" and "chapterId/line.path". */
export type ContentTable = Record<string, Record<string, string>>;
export type ContentTables = Record<ContentSection, ContentTable>;

export interface ContentPack extends ContentTables {
  readonly format: typeof CONTENT_FORMAT;
  readonly version: typeof CONTENT_VERSION;
}

/** Original values (and the order to show them in), read from the game data before any pack. */
export type ContentBase = ContentTables;

export function emptyTables(): ContentTables {
  return Object.fromEntries(SECTION_IDS.map((section) => [section, {}])) as unknown as ContentTables;
}

export function emptyContentPack(): ContentPack {
  return { format: CONTENT_FORMAT, version: CONTENT_VERSION, ...emptyTables() };
}

const IMAGE_FIELDS = new Set(['avatar', 'image', 'portrait']);
const LONG_FIELDS = new Set(['text', 'objective', 'description', 'notable']);
const DATA_IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const PUBLIC_PATH = /^\/[A-Za-z0-9_\-./]+\.(png|jpe?g|webp|gif)$/;
/** One picture may take at most this many characters (about 1.5 MB). */
export const MAX_IMAGE_CHARS = 1_500_000;
const DATA_AUDIO = /^data:audio\/(mpeg|mp3|ogg|wav|x-wav|webm|mp4|x-m4a|aac);base64,[A-Za-z0-9+/=]+$/;
const PUBLIC_AUDIO = /^\/[A-Za-z0-9_\-./]+\.(ogg|mp3|wav|m4a|webm)$/;
/** One sound may take at most this many characters (about 2 MB); longer music goes in public/audio. */
export const MAX_AUDIO_CHARS = 2_000_000;
const MAX_NAME = 60;
const MAX_LONG = 600;

/** Problem with one value, or null when the value is fine. */
export function checkField(field: string, value: string): string | null {
  if (IMAGE_FIELDS.has(field)) {
    if (value.length > MAX_IMAGE_CHARS) return 'ảnh quá lớn';
    if (!DATA_IMAGE.test(value) && !(PUBLIC_PATH.test(value) && !value.includes('..'))) {
      return 'ảnh phải là PNG, JPG, WEBP hoặc GIF';
    }
    return null;
  }
  if (field === 'audio') {
    if (value.length > MAX_AUDIO_CHARS) return 'tệp âm thanh quá lớn, hãy để tệp trong public/audio và ghi đường dẫn';
    if (!DATA_AUDIO.test(value) && !(PUBLIC_AUDIO.test(value) && !value.includes('..'))) {
      return 'âm thanh phải là OGG, MP3, WAV, M4A hoặc WEBM';
    }
    return null;
  }
  if (field === 'color') return /^#[0-9a-fA-F]{6}$/.test(value) ? null : 'màu phải có dạng #rrggbb';
  if (value.trim().length === 0) return 'không được để trống';
  if (field === 'icon') return [...value].length <= 4 ? null : 'biểu tượng tối đa 4 ký tự';
  const max = LONG_FIELDS.has(field) ? MAX_LONG : MAX_NAME;
  return value.length <= max ? null : `dài quá ${max} ký tự`;
}

export interface ContentProblem {
  readonly section: ContentSection;
  readonly id: string;
  readonly field: string;
  readonly message: string;
}

export type ContentCheck =
  | { readonly ok: true; readonly pack: ContentPack; readonly problems: readonly [] }
  | { readonly ok: false; readonly error?: string; readonly problems: readonly ContentProblem[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Check a pack read from a file or from storage against the game's original
 * data: right format, known ids, known fields, and every value usable.
 */
export function checkContentPack(raw: unknown, base: ContentBase): ContentCheck {
  if (!isRecord(raw)) return { ok: false, error: 'File không phải gói nội dung (JSON object).', problems: [] };
  if (raw.format !== CONTENT_FORMAT) return { ok: false, error: `File không phải gói nội dung (cần format "${CONTENT_FORMAT}").`, problems: [] };
  if (raw.version !== CONTENT_VERSION) return { ok: false, error: `Gói nội dung phiên bản ${String(raw.version)} chưa được hỗ trợ (cần ${CONTENT_VERSION}).`, problems: [] };
  const unknownSection = Object.keys(raw).find((key) => key !== 'format' && key !== 'version' && !(key in CONTENT_SECTIONS));
  if (unknownSection !== undefined) return { ok: false, error: `Mục lạ trong gói: ${unknownSection}.`, problems: [] };
  const pack = emptyContentPack();
  const problems: ContentProblem[] = [];
  for (const section of SECTION_IDS) {
    const table = raw[section] ?? {};
    if (!isRecord(table)) {
      problems.push({ section, id: '', field: '', message: 'phải là object' });
      continue;
    }
    const fields: readonly string[] = CONTENT_SECTIONS[section];
    for (const [id, entry] of Object.entries(table)) {
      if (!(id in base[section])) {
        problems.push({ section, id, field: '', message: 'không có trong dữ liệu game' });
        continue;
      }
      if (!isRecord(entry)) {
        problems.push({ section, id, field: '', message: 'phải là object' });
        continue;
      }
      for (const [field, value] of Object.entries(entry)) {
        if (!fields.includes(field)) {
          problems.push({ section, id, field, message: 'trường không đổi được' });
          continue;
        }
        if (typeof value !== 'string') {
          problems.push({ section, id, field, message: 'phải là chữ' });
          continue;
        }
        const message = checkField(field, value);
        if (message !== null) problems.push({ section, id, field, message });
        else (pack[section][id] ??= {})[field] = value;
      }
    }
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, pack, problems: [] };
}

/**
 * Set one value. A value equal to the original removes the override, so the
 * pack holds only real changes. An empty value is kept so the check can flag it.
 */
export function setContentValue(
  pack: ContentPack,
  base: ContentBase,
  section: ContentSection,
  id: string,
  field: string,
  value: string,
): ContentPack {
  const table = { ...pack[section] };
  const entry = { ...(table[id] ?? {}) };
  if (value === (base[section][id]?.[field] ?? '')) delete entry[field];
  else entry[field] = value;
  if (Object.keys(entry).length === 0) delete table[id];
  else table[id] = entry;
  return { ...pack, [section]: table };
}

/** Later packs win field by field. */
export function mergeContentPacks(...packs: readonly ContentPack[]): ContentPack {
  const merged = emptyContentPack();
  for (const pack of packs) {
    for (const section of SECTION_IDS) {
      for (const [id, entry] of Object.entries(pack[section])) {
        merged[section][id] = { ...(merged[section][id] ?? {}), ...entry };
      }
    }
  }
  return merged;
}

/** Number of changed values, for the admin page's summary. */
export function countContentChanges(pack: ContentPack): number {
  return SECTION_IDS.reduce((total, section) =>
    total + Object.values(pack[section]).reduce((sum, entry) => sum + Object.keys(entry).length, 0), 0);
}

/**
 * Replace a word in every dialogue line (case-sensitive), writing the result as
 * line overrides. Lines already changed are searched in their changed form.
 */
export function replaceInDialogues(pack: ContentPack, base: ContentBase, find: string, replacement: string): { pack: ContentPack; count: number } {
  if (find.length === 0) return { pack, count: 0 };
  let next = pack;
  let count = 0;
  for (const [id, original] of Object.entries(base.dialogues)) {
    const current = pack.dialogues[id]?.text ?? original.text ?? '';
    if (!current.includes(find)) continue;
    next = setContentValue(next, base, 'dialogues', id, 'text', current.split(find).join(replacement));
    count += 1;
  }
  return { pack: next, count };
}
