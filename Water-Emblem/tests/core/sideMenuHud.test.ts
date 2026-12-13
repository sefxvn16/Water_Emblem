import { describe, expect, it } from 'vitest';
import { computeSideMenuPosition } from '../../src/ui/sideMenuPosition';

const tile = (x: number, y: number) => ({ left: x, right: x + 44, top: y, bottom: y + 44 });

describe('PLAN item 224: command popup never sits under the top-right HUD buttons', () => {
  const hud = { left: 640, right: 816, top: 28, bottom: 76 };

  it('slides below the HUD when it would open under it', () => {
    const p = computeSideMenuPosition(tile(560, 20), [], 160, 200, 844, 390, [hud]);
    expect(p.top).toBeGreaterThanOrEqual(hud.bottom);
  });

  it('keeps its usual place when it does not touch the HUD', () => {
    const a = computeSideMenuPosition(tile(264, 132), [], 160, 200, 844, 390, [hud]);
    const b = computeSideMenuPosition(tile(264, 132), [], 160, 200, 844, 390);
    expect(a).toEqual(b);
  });
});
