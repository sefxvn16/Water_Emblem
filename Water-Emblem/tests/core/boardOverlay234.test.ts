import { describe, expect, it } from 'vitest';
import { computeAttackRangeKeys } from '../../src/core/grid/threatRange';
import { buildBoardView } from '../../src/core/grid/boardView';
import { buildArrowGeometry } from '../../src/renderer/arrowPath';
import type { MapData } from '../../src/core/grid/types';

const map: MapData = {
  id: 'test',
  name: 'Test',
  width: 5,
  height: 5,
  grid: Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => 'plains')),
};

describe('board overlays and path arrow (PLAN item 234)', () => {
  it('attack range keys cover every tile within weapon range', () => {
    // Sword (1) plus bow (2) from the centre: the 4 neighbours and the 8 tiles at distance 2.
    const keys = computeAttackRangeKeys({ x: 2, y: 2 }, [{ min: 1, max: 1 }, { min: 2, max: 2 }], map);
    expect(keys.size).toBe(12);
    expect(keys.has('2,2')).toBe(false);
    expect(keys.has('3,2')).toBe(true);
    expect(keys.has('3,3')).toBe(true);
    expect(keys.has('2,0')).toBe(true);
    // Clipped at the map edge.
    expect(computeAttackRangeKeys({ x: 0, y: 0 }, [{ min: 1, max: 1 }], map)).toEqual(new Set(['1,0', '0,1']));
    // No usable weapon: no range.
    expect(computeAttackRangeKeys({ x: 2, y: 2 }, [{ min: 1, max: 0 }], map).size).toBe(0);
  });

  it('arrow path bends with a curve and ends in a head', () => {
    const straight = buildArrowGeometry([{ x: 0, y: 0 }, { x: 66, y: 0 }, { x: 132, y: 0 }]);
    expect(straight?.shaft).not.toContain('Q');
    const bent = buildArrowGeometry([{ x: 0, y: 0 }, { x: 66, y: 0 }, { x: 66, y: 66 }]);
    expect(bent?.shaft).toMatch(/^M 0,0 L 50,0 Q 66,0 66,16 L /);
    // Head points down the last step: tip 12px past the last centre.
    expect(bent?.head.split(' ')[0]).toBe('66,78');
    expect(buildArrowGeometry([{ x: 0, y: 0 }])).toBeNull();
  });

  it('board view marks attack range and the forecast target', () => {
    const view = buildBoardView({
      map,
      units: [],
      reachableKeys: new Set(),
      dangerZoneKeys: new Set(),
      attackTargetKeys: new Set(),
      attackRangeKeys: new Set(['1,2']),
      targeted: { x: 1, y: 2 },
      selected: null,
      inspected: null,
    });
    expect(view.tiles[2]?.[1]?.overlay).toMatchObject({ attackRange: true, targeted: true });
    expect(view.tiles[0]?.[0]?.overlay.attackRange).toBeFalsy();
    expect(view.tiles[0]?.[0]?.overlay.targeted).toBeFalsy();
  });
});
