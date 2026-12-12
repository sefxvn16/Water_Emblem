import { describe, expect, it } from 'vitest';
import { checkStagePackage, createBlankStageMap, parseStagePackage } from '../../src/core/data/stagePackage';
import sample from '../../data/stages/sample_ben_do.stage.json' with { type: 'json' };

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('stage package (PLAN item 179)', () => {
  it('màn mẫu tự đặt nạp được bằng đúng bộ kiểm của game', () => {
    const stage = parseStagePackage(sample);
    expect(stage.map.width).toBe(10);
    expect(stage.chapter.lordUnitId).toBe('tran_an');
    expect(stage.chapter.units.filter((u) => u.unit.faction === 'player')).toHaveLength(3);
    expect(stage.chapter.objective).toMatchObject({ type: 'defeat_boss', bossUnitId: 'hac_ngu' });
    expect(stage.characters.map((c) => c.id)).toContain('stage_hac_ngu');
  });

  it('reports the first problem as text instead of throwing', () => {
    const wrongFormat = { ...clone(sample), format: 'other' };
    expect(checkStagePackage(wrongFormat)).toEqual({ ok: false, error: 'stage.format must be "water-emblem-stage"' });

    const offMap = clone(sample);
    offMap.chapter.units[0]!.position = { x: 99, y: 0 };
    const offMapResult = checkStagePackage(offMap);
    expect(offMapResult.ok).toBe(false);
    if (!offMapResult.ok) expect(offMapResult.error).toContain('outside map');

    const badVillage = clone(sample);
    badVillage.chapter.villages[0]!.position = { x: 0, y: 7 };
    const villageResult = checkStagePackage(badVillage);
    expect(villageResult.ok).toBe(false);
    if (!villageResult.ok) expect(villageResult.error).toContain('must be on a village tile');

    const clash = clone(sample);
    clash.characters[0]!.id = 'marth';
    const clashResult = checkStagePackage(clash);
    expect(clashResult.ok).toBe(false);
    if (!clashResult.ok) expect(clashResult.error).toContain('already exists');

    expect(checkStagePackage(sample).ok).toBe(true);
  });

  it('creates a blank plains map of the requested size', () => {
    const map = createBlankStageMap('m', 'M', 3, 2);
    expect(map.grid).toEqual([['plains', 'plains', 'plains'], ['plains', 'plains', 'plains']]);
    expect(() => createBlankStageMap('m', 'M', 0, 2)).toThrow();
  });
});
