import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseMapData } from '../../src/core/data/loadData';
import { buildBoardView } from '../../src/core/grid/boardView';

const root = join(__dirname, '../..');
const mapsDir = join(root, 'data/maps');

/** PNG width and height from the IHDR chunk (bytes 16-23). */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('map background pictures (PLAN item 232)', () => {
  const maps = readdirSync(mapsDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => parseMapData(JSON.parse(readFileSync(join(mapsDir, name), 'utf-8')), name));

  it('every map with a background image has a picture file sized to its grid', () => {
    const withImage = maps.filter((map) => map.backgroundImage);
    expect(withImage.map((map) => map.id)).toEqual([
      'chapter_01_talys',
      'chapter_02_galder',
      'chapter_03_devil_mountain',
      'chapter_04_champions_of_aurelis',
    ]);
    for (const map of withImage) {
      const file = join(root, 'public', map.backgroundImage ?? '');
      expect(pngSize(file), map.id).toEqual({ width: map.width * 16, height: map.height * 16 });
    }
  });

  it('passes the background image on to the board view', () => {
    const map = maps.find((item) => item.backgroundImage);
    if (!map) throw new Error('no map with a background image');
    const view = buildBoardView({
      map,
      units: [],
      reachableKeys: new Set(),
      dangerZoneKeys: new Set(),
      attackTargetKeys: new Set(),
      selected: null,
      inspected: null,
    });
    expect(view.backgroundImage).toBe(map.backgroundImage);
  });

  it('rejects an empty background image path', () => {
    const raw = JSON.parse(readFileSync(join(mapsDir, 'chapter_01_talys.json'), 'utf-8')) as Record<string, unknown>;
    expect(() => parseMapData({ ...raw, backgroundImage: '' }, 'map')).toThrow('backgroundImage');
  });
});
