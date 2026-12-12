// PLAN item 58: map and dialogue JSON are checked when loaded, and src/ has no `any` type.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseChapterDialogues, parseMapData } from '../../src/core/data/loadData';
import { chapterMaps } from '../../src/core/data/chapterData';
import { chapterDialogues } from '../../src/core/data/dialogues';

const root = path.resolve(__dirname, '../..');
const readJson = (rel: string): unknown => JSON.parse(readFileSync(path.join(root, rel), 'utf8'));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

/** Source text with comments and string contents blanked, so prose like "any key" is not counted. */
function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
}

describe('data checked at load (PLAN 58)', () => {
  it('mọi bản đồ và hội thoại chương đều qua kiểm khi nạp', () => {
    for (const file of readdirSync(path.join(root, 'data/maps')).filter((f) => f.endsWith('.json'))) {
      const map = parseMapData(readJson(`data/maps/${file}`), file);
      expect(map.grid.length).toBe(map.height);
    }
    for (const file of readdirSync(path.join(root, 'data/dialogues')).filter((f) => /^chapter_\d+_dialogues\.json$/.test(f))) {
      expect(parseChapterDialogues(readJson(`data/dialogues/${file}`), file).opening.length).toBeGreaterThan(0);
    }
    expect(Object.keys(chapterMaps).sort()).toEqual(['chapter_01', 'chapter_02', 'chapter_03', 'test_chapter_01']);
    expect(Object.keys(chapterDialogues).sort()).toEqual(['chapter_01', 'chapter_02', 'chapter_03']);
  });

  it('bản đồ sai kích thước hoặc thiếu trường thì báo lỗi nêu đúng trường', () => {
    const good = { id: 'm', name: 'M', width: 2, height: 1, grid: [['plains', 'forest']] };
    expect(parseMapData(good).grid).toEqual([['plains', 'forest']]);
    expect(() => parseMapData({ ...good, width: 3 })).toThrow('map.grid[0] must have 3 cells');
    expect(() => parseMapData({ ...good, height: 2 })).toThrow('map.grid must have 2 rows');
    expect(() => parseMapData({ ...good, id: undefined })).toThrow('map.id');
    expect(() => parseMapData({ ...good, elevations: [[0, 'x']] })).toThrow('map.elevations[0][1]');
  });

  it('hội thoại thiếu phần mở đầu, dòng sai hoặc khóa lạ thì báo lỗi', () => {
    const line = { speaker: 'Marth', avatarUrl: '', text: 'Go.' };
    const good = { chapterId: 'c', opening: [line], ending: [line], boss_x: { startCombat: 'Hah!' }, recruit_y: [line] };
    expect(parseChapterDialogues(good).boss_x).toEqual({ startCombat: 'Hah!' });
    expect(() => parseChapterDialogues({ ...good, opening: undefined })).toThrow('dialogues.opening');
    expect(() => parseChapterDialogues({ ...good, ending: [{ speaker: 'A' }] })).toThrow('dialogues.ending[0].text');
    expect(() => parseChapterDialogues({ ...good, villages: { v: [{ text: 'x' }] } })).toThrow('dialogues.villages.v[0].speaker');
    expect(() => parseChapterDialogues({ ...good, intro: [] })).toThrow('dialogues.intro is not a known dialogue key');
  });

  it('src không còn kiểu any và không ép kiểu bản đồ hay hội thoại bằng as', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(path.join(root, 'src'))) {
      const code = codeOnly(readFileSync(file, 'utf8'));
      if (/(:\s*any\b|\bas\s+any\b|<any>|\bany\[\]|,\s*any>|=>\s*any\b)/.test(code)) offenders.push(`${path.relative(root, file)}: any`);
      if (/\bas\s+(MapData|ChapterDialogues|ChapterDialogueData|DialogueTable)\b/.test(code)) offenders.push(`${path.relative(root, file)}: as cast`);
    }
    expect(offenders).toEqual([]);
  });
});
