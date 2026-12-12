import { chapterMaps, chapters, type ChapterData } from './chapterData';
import { chapterDialogues } from './dialogues';
import type { MapData } from '../grid/types';
import type { ChapterDialogues } from './loadData';
import { parseStagePackage } from './stagePackage';

/**
 * Playing a hand-made stage (PLAN item 181). The stage editor stores the
 * draft under STAGE_PLAY_KEY and opens `/?play-stage`; startup reads it,
 * checks it with parseStagePackage and adds it to the game's chapter tables
 * for this page only. Nothing is written to data files.
 */

export const STAGE_PLAY_KEY = 'water-emblem:play-stage';

let startChapterId: string | null = null;

/** Adds a checked stage to the chapter tables; refuses ids the game already uses. Returns the chapter id. */
export function registerStage(raw: unknown): string {
  const stage = parseStagePackage(raw);
  const id = stage.chapter.id;
  if (Object.hasOwn(chapters, id)) throw new Error(`Mã màn "${id}" trùng một chương có sẵn của game; đổi mã màn.`);
  (chapters as Record<string, ChapterData>)[id] = stage.chapter;
  (chapterMaps as Record<string, MapData>)[id] = stage.map;
  (chapterDialogues as Record<string, ChapterDialogues>)[id] = stage.dialogues;
  startChapterId = id;
  return id;
}

/** The registered stage the game should open with, given once; null when none. */
export function takeStartChapterId(): string | null {
  const id = startChapterId;
  startChapterId = null;
  return id;
}
