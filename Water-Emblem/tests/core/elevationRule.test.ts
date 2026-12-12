import { describe, expect, it } from 'vitest';
import { getElevation, getTerrainElevation } from '../../src/core/grid/terrain';
import { buildBoardView } from '../../src/core/grid/boardView';
import type { MapData } from '../../src/core/grid/types';
import { parseMapData } from '../../src/core/data/loadData';
import chapter3 from '../../data/maps/chapter_03_devil_mountain.json' with { type: 'json' };
import balance from '../../data/balance.json' with { type: 'json' };

const map: MapData = {
  id: 'm',
  name: 'm',
  width: 4,
  height: 1,
  grid: [['plains', 'mountain', 'peak', 'river']],
};

describe('elevation rule (PLAN item 70)', () => {
  it('cao độ mặc định lấy theo loại địa hình và bảng cao độ của bản đồ ghi đè khi có', () => {
    const table = balance.height.terrainElevation as Record<string, number>;
    expect(getTerrainElevation('plains')).toBe(0);
    expect(getTerrainElevation('mountain')).toBe(table.mountain);
    expect(getTerrainElevation('peak')).toBe(table.peak);
    expect(getTerrainElevation('river')).toBe(table.river);
    expect(getTerrainElevation(undefined)).toBe(0);
    expect([0, 1, 2, 3].map((x) => getElevation(map, { x, y: 0 }))).toEqual([0, table.mountain, table.peak, table.river]);
    const designed: MapData = { ...map, elevations: [[3, 0, 0, 0]] };
    expect([0, 1, 2, 3].map((x) => getElevation(designed, { x, y: 0 }))).toEqual([3, 0, 0, 0]);
  });

  it('board view shows the same elevation the combat rules use', () => {
    const board = buildBoardView({ map, units: [], reachableKeys: new Set(), dangerZoneKeys: new Set(), attackTargetKeys: new Set(), selected: null, inspected: null });
    expect(board.tiles[0]!.map((t) => t.elevation)).toEqual([0, 1, 2, -1].map((_, x) => getElevation(map, { x, y: 0 })));
  });

  it('chapter maps without a designed table follow the terrain rule', () => {
    const ch3 = parseMapData(chapter3, 'chapter_03');
    expect(ch3.elevations).toBeUndefined();
    const y = ch3.grid.findIndex((row) => row.includes('mountain'));
    const x = ch3.grid[y]!.indexOf('mountain');
    expect(getElevation(ch3, { x, y })).toBe(getTerrainElevation('mountain'));
  });
});
