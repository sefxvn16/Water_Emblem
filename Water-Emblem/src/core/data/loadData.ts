import type { MapData } from '../grid/types';
import type { DialogueLine } from '../chapter/events';

/**
 * Checks for map and dialogue JSON at load time (PLAN item 58). Each parser
 * takes `unknown`, throws a message naming the bad field, and returns a
 * typed copy, so no data reaches the game through an unchecked `as` cast.
 * Chapter JSON is checked by loadChapterData in chapterData.ts.
 */

type RecordValue = Record<string, unknown>;

function record(value: unknown, label: string): RecordValue {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as RecordValue;
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new Error(`${label} must be a non-empty string`);
  return value;
}

function positiveInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) throw new Error(`${label} must be a positive integer`);
  return value;
}

function rows<T>(value: unknown, height: number, width: number, label: string, cell: (v: unknown, at: string) => T): T[][] {
  if (!Array.isArray(value) || value.length !== height) throw new Error(`${label} must have ${height} rows`);
  return value.map((row, y) => {
    if (!Array.isArray(row) || row.length !== width) throw new Error(`${label}[${y}] must have ${width} cells`);
    return row.map((v, x) => cell(v, `${label}[${y}][${x}]`));
  });
}

export function parseMapData(raw: unknown, label = 'map'): MapData {
  const data = record(raw, label);
  const width = positiveInteger(data.width, `${label}.width`);
  const height = positiveInteger(data.height, `${label}.height`);
  const grid = rows(data.grid, height, width, `${label}.grid`, (v, at) => text(v, at));
  const elevations = data.elevations === undefined
    ? undefined
    : rows(data.elevations, height, width, `${label}.elevations`, (v, at) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${at} must be a number`);
      return v;
    });
  return {
    id: text(data.id, `${label}.id`),
    name: text(data.name, `${label}.name`),
    width,
    height,
    grid,
    ...(elevations ? { elevations } : {}),
    ...(data.backgroundImage === undefined ? {} : { backgroundImage: text(data.backgroundImage, `${label}.backgroundImage`) }),
  };
}

export interface ChapterDialogues {
  readonly chapterId: string;
  readonly opening: readonly DialogueLine[];
  readonly ending: readonly DialogueLine[];
  readonly villages?: Readonly<Record<string, readonly DialogueLine[]>>;
  /** `recruit_<unitId>` line lists and `boss_<unitId>` entries, read by key in chapter/events.ts. */
  readonly [key: string]: unknown;
}

function line(value: unknown, label: string): DialogueLine {
  const data = record(value, label);
  if (data.avatarUrl !== undefined && typeof data.avatarUrl !== 'string') throw new Error(`${label}.avatarUrl must be a string`);
  if (data.speakerId !== undefined && typeof data.speakerId !== 'string') throw new Error(`${label}.speakerId must be a string`);
  const out = { speaker: text(data.speaker, `${label}.speaker`), text: text(data.text, `${label}.text`), avatarUrl: data.avatarUrl ?? '' };
  return data.speakerId === undefined ? out : { ...out, speakerId: data.speakerId };
}

function lines(value: unknown, label: string): DialogueLine[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array of lines`);
  return value.map((entry, i) => line(entry, `${label}[${i}]`));
}

function bossEntry(value: unknown, label: string): { startCombat?: string; death?: string } {
  const data = record(value, label);
  for (const key of ['startCombat', 'death'] as const) {
    if (data[key] !== undefined && typeof data[key] !== 'string') throw new Error(`${label}.${key} must be a string`);
  }
  return {
    ...(typeof data.startCombat === 'string' ? { startCombat: data.startCombat } : {}),
    ...(typeof data.death === 'string' ? { death: data.death } : {}),
  };
}

export function parseChapterDialogues(raw: unknown, label = 'dialogues'): ChapterDialogues {
  const data = record(raw, label);
  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (['chapterId', 'opening', 'ending', 'villages'].includes(key)) continue;
    if (key.startsWith('recruit_')) extra[key] = lines(value, `${label}.${key}`);
    else if (key.startsWith('boss_')) extra[key] = bossEntry(value, `${label}.${key}`);
    else throw new Error(`${label}.${key} is not a known dialogue key`);
  }
  let villages: Record<string, DialogueLine[]> | undefined;
  if (data.villages !== undefined) {
    villages = {};
    for (const [id, value] of Object.entries(record(data.villages, `${label}.villages`))) {
      villages[id] = lines(value, `${label}.villages.${id}`);
    }
  }
  return {
    ...extra,
    chapterId: text(data.chapterId, `${label}.chapterId`),
    opening: lines(data.opening, `${label}.opening`),
    ending: lines(data.ending, `${label}.ending`),
    ...(villages ? { villages } : {}),
  };
}
