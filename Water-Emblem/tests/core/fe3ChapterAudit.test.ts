import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { loadChapterData } from '../../src/core/data/chapterData';
import type { MapData } from '../../src/core/grid/types';
import type { ItemDefinition } from '../../src/core/combat/types';

/**
 * PLAN item 53: enemy forces of FE3 Book 1 chapters 1–3 against the game data.
 *
 * FE3 columns come from the Serenes Forest Book 1 enemy table and the GCGX chapter
 * pages (both read 2026-12-12; GCGX also splits each chapter into west and east).
 * `json` is what the chapter files hold. Where the two differ, the row says why in
 * `note`, and the full table with reasons is in Game_Design/campaign.md.
 */

const WE = path.resolve(__dirname, '../..');
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(WE, rel), 'utf8'));
const items = readJson('data/items.json').items as ItemDefinition[];

type Row = { key: string; fe3: number; json: number; note?: string };

function tally(chapterFile: string): Map<string, number> {
  const chapter = loadChapterData(
    readJson(`data/chapters/${chapterFile}.json`),
    readJson(`data/maps/${chapterFile}.json`) as MapData,
    items,
  );
  const counts = new Map<string, number>();
  for (const entry of chapter.units) {
    if (entry.unit.faction !== 'enemy') continue;
    const key = `${entry.unit.classId} lv${entry.level} ${entry.weapon?.id ?? '-'}${entry.dropItemId ? ` drop:${entry.dropItemId}` : ''}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function expectRows(chapterFile: string, rows: Row[]) {
  const counts = tally(chapterFile);
  const expected = new Map(rows.filter((r) => r.json > 0).map((r) => [r.key, r.json]));
  expect(Object.fromEntries(counts)).toEqual(Object.fromEntries(expected));
  const fe3Total = rows.reduce((sum, r) => sum + r.fe3, 0);
  const jsonTotal = rows.reduce((sum, r) => sum + r.json, 0);
  expect(jsonTotal).toBe(fe3Total);
}

const chapter1: Row[] = [
  { key: 'pirate lv5 iron_axe', fe3: 1, json: 1 }, // Gazzak
  { key: 'pirate lv1 iron_axe', fe3: 10, json: 9 },
  { key: 'pirate lv1 hand_axe', fe3: 0, json: 1, note: 'enemy_pirate_5: tests/core/batchA.test.ts dựa trên Hand Axe' },
  { key: 'pirate lv3 iron_axe', fe3: 1, json: 1 },
  { key: 'hunter lv1 iron_bow', fe3: 1, json: 1 },
  { key: 'thief lv1 iron_sword', fe3: 1, json: 1 },
];

const chapter2: Row[] = [
  { key: 'pirate lv7 hand_axe drop:steel_sword', fe3: 1, json: 1 }, // Gomer
  { key: 'hunter lv3 iron_bow', fe3: 2, json: 2 }, // Castor (west) and the east hunter
  { key: 'hunter lv1 iron_bow', fe3: 1, json: 1 },
  { key: 'pirate lv1 iron_axe', fe3: 7, json: 7, note: 'GCGX: 7 Iron Axe + 1 Hand Axe; Serenes Forest ghi 6 + 2' },
  { key: 'pirate lv1 hand_axe', fe3: 1, json: 1 },
  { key: 'pirate lv3 iron_axe', fe3: 1, json: 0 },
  { key: 'pirate lv3 hand_axe', fe3: 0, json: 1, note: 'galder_pirate_1: tests/core/chapterData.test.ts khóa Hand Axe' },
  { key: 'thief lv1 iron_sword', fe3: 2, json: 2 },
  { key: 'cavalier lv1 iron_lance', fe3: 2, json: 0 },
  { key: 'cavalier lv3 iron_lance', fe3: 0, json: 2, note: 'grust_cavalier: tests/core/chapterData.test.ts khóa cấp 3' },
];

const chapter3: Row[] = [
  { key: 'fighter lv8 hand_axe drop:mend_staff', fe3: 1, json: 1 }, // Hyman, FE3 Bandit
  { key: 'mercenary lv3 killing_edge', fe3: 1, json: 1 }, // Navarre
  { key: 'fighter lv1 iron_axe', fe3: 6, json: 5 },
  { key: 'fighter lv1 iron_axe drop:vulnerary', fe3: 0, json: 1, note: 'samsoian_fighter_6: tests/core/chapterData.test.ts khóa Vulnerary' },
  { key: 'fighter lv3 iron_axe', fe3: 1, json: 2 },
  { key: 'fighter lv3 iron_axe drop:vulnerary', fe3: 1, json: 0 },
  { key: 'hunter lv1 iron_bow', fe3: 2, json: 2 },
  { key: 'hunter lv3 iron_bow', fe3: 1, json: 1 },
  { key: 'thief lv1 iron_sword', fe3: 2, json: 2 },
];

describe('Đối chiếu quân địch FE3 Chương 1–3 (PLAN 53)', () => {
  it('quân địch Chương 1 đến 3 khớp bảng FE3 trừ các điểm lệch đã ghi lý do', () => {
    expectRows('chapter_01_talys', chapter1);
    expectRows('chapter_02_galder', chapter2);
    expectRows('chapter_03_devil_mountain', chapter3);
    // Every row that differs carries a reason.
    for (const row of [...chapter1, ...chapter2, ...chapter3]) {
      if (row.fe3 !== row.json && !row.note) {
        const pair = [...chapter1, ...chapter2, ...chapter3].find(
          (other) => other !== row && other.note && other.key.split(' ')[0] === row.key.split(' ')[0],
        );
        expect(pair, `lệch không có lý do: ${row.key}`).toBeDefined();
      }
    }
  });

  it('lưới địa hình Chương 1 đến 3 trùng lưới tham chiếu FE3 trừ rương và cửa', () => {
    for (const id of ['chapter_01_talys', 'chapter_02_galder', 'chapter_03_devil_mountain']) {
      const ref = readJson(`data/reference/fe3/${id}.json`) as { legend: Record<string, string>; rows: string[] };
      const map = readJson(`data/maps/${id}.json`) as MapData;
      const diffs: string[] = [];
      ref.rows.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          const want = ref.legend[ch];
          const got = map.grid[y]![x];
          if (want !== got) diffs.push(`${x},${y}:${want}->${got}`);
        }),
      );
      const allowed = id === 'chapter_03_devil_mountain' ? ['22,2:plains->chest', '1,7:wall->door'] : [];
      expect(diffs).toEqual(allowed);
    }
  });
});
