import { describe, expect, it } from 'vitest';
import { computeSideMenuPosition } from '../../src/ui/sideMenuPosition';

const tile = (x: number, y: number) => ({ left: x, right: x + 44, top: y, bottom: y + 44 });

describe('PLAN item 219: command popup beside the unit', () => {
  it('opens on the right of the unit, centred on it', () => {
    const p = computeSideMenuPosition(tile(264, 132), [], 160, 200, 844, 390);
    expect(p.side).toBe('right');
    expect(p.left).toBe(316);
    expect(p.top).toBe(54);
  });

  it('opens on the left when the unit is near the right screen edge', () => {
    const p = computeSideMenuPosition(tile(704, 132), [], 160, 200, 844, 390);
    expect(p.side).toBe('left');
    expect(p.left).toBe(704 - 8 - 160);
  });

  it('opens on the left when an enemy stands where it would open on the right', () => {
    const p = computeSideMenuPosition(tile(264, 132), [tile(352, 154)], 160, 200, 844, 390);
    expect(p.side).toBe('left');
  });

  it('stays on the right when both sides would cover an enemy', () => {
    const p = computeSideMenuPosition(tile(264, 132), [tile(352, 154), tile(150, 154)], 160, 200, 844, 390);
    expect(p.side).toBe('right');
  });

  it('keeps the popup inside the screen vertically', () => {
    const p = computeSideMenuPosition(tile(264, 0), [], 160, 300, 844, 390);
    expect(p.top).toBe(8);
    const q = computeSideMenuPosition(tile(264, 346), [], 160, 300, 844, 390);
    expect(q.top).toBe(390 - 8 - 300);
  });
});
