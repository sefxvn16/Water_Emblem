import charactersJson from '../../../data/characters.json' with { type: 'json' };
import itemsJson from '../../../data/items.json' with { type: 'json' };
import type { MapData } from '../grid/types';
import type { ItemDefinition } from '../combat/types';
import { loadChapterData, type ChapterData } from './chapterData';
import { parseChapterDialogues, parseMapData, type ChapterDialogues } from './loadData';

/**
 * Stage package (PLAN item 179): one JSON file that holds everything a
 * hand-made stage needs, so a stage can be written by hand or saved by the
 * stage editor and checked with the same loaders the game uses.
 *
 * {
 *   "format": "water-emblem-stage",
 *   "version": 1,
 *   "map": { ...map data, same shape as data/maps/*.json },
 *   "chapter": { ...chapter data, same shape as data/chapters/*.json },
 *   "characters": [ ...optional stage-only characters, same shape as data/characters.json rows ],
 *   "dialogues": { ...optional, same shape as data/dialogues/*.json; a short opening is made when absent }
 * }
 *
 * The format is described for people in Game_Design/stage_format.md.
 */

export const STAGE_FORMAT = 'water-emblem-stage';
export const STAGE_VERSION = 1;

export interface StagePackage {
  readonly map: MapData;
  readonly chapter: ChapterData;
  /** Stage-only character rows, already checked; empty when the stage uses the shared catalog only. */
  readonly characters: readonly Record<string, unknown>[];
  /** The stage's own lines, or a one-line opening built from the chapter name and objective. */
  readonly dialogues: ChapterDialogues;
}

export type StageCheck =
  | { readonly ok: true; readonly stage: StagePackage }
  | { readonly ok: false; readonly error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parses a stage package; throws an Error that names the first problem found. */
export function parseStagePackage(
  raw: unknown,
  items: readonly ItemDefinition[] = itemsJson.items as ItemDefinition[],
  sharedCharacters: unknown = charactersJson,
): StagePackage {
  if (!isRecord(raw)) throw new Error('stage must be an object');
  if (raw.format !== STAGE_FORMAT) throw new Error(`stage.format must be "${STAGE_FORMAT}"`);
  if (raw.version !== STAGE_VERSION) throw new Error(`stage.version must be ${STAGE_VERSION}`);
  const map = parseMapData(raw.map, 'stage.map');

  const shared = isRecord(sharedCharacters) && Array.isArray(sharedCharacters.characters)
    ? sharedCharacters.characters as Record<string, unknown>[]
    : [];
  const ownRaw = raw.characters ?? [];
  if (!Array.isArray(ownRaw)) throw new Error('stage.characters must be an array');
  const sharedIds = new Set(shared.map((row) => row.id));
  const characters = ownRaw.map((row: unknown, index: number) => {
    if (!isRecord(row)) throw new Error(`stage.characters[${index}] must be an object`);
    if (typeof row.id === 'string' && sharedIds.has(row.id)) {
      throw new Error(`stage.characters[${index}].id "${row.id}" already exists in data/characters.json`);
    }
    return row;
  });

  const chapter = loadChapterData(raw.chapter, map, items, { characters: [...shared, ...characters] });
  const dialogues = raw.dialogues === undefined
    ? {
        chapterId: chapter.id,
        opening: [{ speaker: chapter.name, avatarUrl: '', text: chapter.objective.description || chapter.name }],
        ending: [{ speaker: chapter.name, avatarUrl: '', text: 'Hoàn thành màn chơi.' }],
      }
    : parseChapterDialogues(raw.dialogues, 'stage.dialogues');
  return { map, chapter, characters, dialogues };
}

/** Same as parseStagePackage, but returns the problem as text instead of throwing (for the editor). */
export function checkStagePackage(raw: unknown): StageCheck {
  try {
    return { ok: true, stage: parseStagePackage(raw) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** A blank map of the given size with plains on every tile, as a starting point for a new stage. */
export function createBlankStageMap(id: string, name: string, width: number, height: number): MapData {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('stage size must be positive integers');
  }
  return {
    id,
    name,
    width,
    height,
    grid: Array.from({ length: height }, () => Array.from({ length: width }, () => 'plains')),
  };
}
