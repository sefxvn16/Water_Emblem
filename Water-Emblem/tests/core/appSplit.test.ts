// PLAN item 57: App.tsx only wires hooks and screen components together; the
// 2D grid lives in src/renderer/ and every file split out stays under 400 lines.
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const src = path.resolve(__dirname, '../../src');
const lineCount = (file: string) => readFileSync(file, 'utf8').split('\n').length;

describe('App split (PLAN 57)', () => {
  it('App.tsx dưới 400 dòng và mỗi file tách ra dưới 400 dòng', () => {
    expect(lineCount(path.join(src, 'App.tsx'))).toBeLessThan(400);
    const split = readdirSync(path.join(src, 'app')).filter((f) => /\.tsx?$/.test(f));
    expect(split.length).toBeGreaterThan(0);
    const tooLong = split.filter((f) => lineCount(path.join(src, 'app', f)) >= 400);
    expect(tooLong).toEqual([]);
  });

  it('lưới 2D nằm ở src/renderer và App.tsx không còn vẽ bàn cờ hay chứa luật', () => {
    expect(existsSync(path.join(src, 'renderer', 'Grid2D.tsx'))).toBe(true);
    const app = readFileSync(path.join(src, 'App.tsx'), 'utf8');
    expect(app).not.toMatch(/Grid2D|ThreeScene|executeCombat|evaluateChapterOutcome|useState/);
    const screen = readFileSync(path.join(src, 'app', 'BattleScreen.tsx'), 'utf8');
    expect(screen).toMatch(/from '\.\.\/renderer\/Grid2D'/);
  });
});
