import ch01Dialogues from '../../../data/dialogues/chapter_01_dialogues.json' with { type: 'json' };
import ch02Dialogues from '../../../data/dialogues/chapter_02_dialogues.json' with { type: 'json' };
import ch03Dialogues from '../../../data/dialogues/chapter_03_dialogues.json' with { type: 'json' };
import { parseChapterDialogues, type ChapterDialogues } from './loadData';

/** Chapter dialogue tables by chapter id, checked when loaded (PLAN item 58). */
export const defaultDialogues = parseChapterDialogues(ch01Dialogues, 'dialogues/chapter_01');

export const chapterDialogues: Readonly<Record<string, ChapterDialogues>> = {
  chapter_01: defaultDialogues,
  chapter_02: parseChapterDialogues(ch02Dialogues, 'dialogues/chapter_02'),
  chapter_03: parseChapterDialogues(ch03Dialogues, 'dialogues/chapter_03'),
};
