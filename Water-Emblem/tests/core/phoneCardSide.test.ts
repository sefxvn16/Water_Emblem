import { describe, expect, it } from 'vitest';
import { nextPhoneCardSide } from '../../src/ui/phoneCardSide';

const VW = 844;
const VH = 390;
const CARD_W = 220;
const CARD_H = 150;
const TILE = 64;
const tileAt = (left: number, top: number) => ({ left, right: left + TILE, top, bottom: top + TILE });

describe('phone unit card side (PLAN item 230)', () => {
  it('stays bottom-left when the tile is clear', () => {
    expect(nextPhoneCardSide('left', [tileAt(500, 100)], CARD_W, CARD_H, VW, VH)).toBe('left');
    expect(nextPhoneCardSide('left', [null], CARD_W, CARD_H, VW, VH)).toBe('left');
  });

  it('flips to the right when the card covers or is within one tile of the unit', () => {
    // Under the card.
    expect(nextPhoneCardSide('left', [tileAt(100, 300)], CARD_W, CARD_H, VW, VH)).toBe('right');
    // Card spans x 16..236; a tile starting 40px to its right is within one tile.
    expect(nextPhoneCardSide('left', [tileAt(276, 300)], CARD_W, CARD_H, VW, VH)).toBe('right');
    // A tile 80px away (more than one tile) does not flip it.
    expect(nextPhoneCardSide('left', [tileAt(316, 300)], CARD_W, CARD_H, VW, VH)).toBe('left');
  });

  it('keeps the flipped side while it is clear on that side', () => {
    expect(nextPhoneCardSide('right', [tileAt(100, 300)], CARD_W, CARD_H, VW, VH)).toBe('right');
    expect(nextPhoneCardSide('right', [tileAt(300, 300)], CARD_W, CARD_H, VW, VH)).toBe('right');
  });

  it('stays put when both sides are too close, instead of jumping', () => {
    const wide = { left: 0, right: VW, top: 200, bottom: 264 };
    expect(nextPhoneCardSide('left', [wide], CARD_W, CARD_H, VW, VH)).toBe('left');
    expect(nextPhoneCardSide('right', [wide], CARD_W, CARD_H, VW, VH)).toBe('right');
  });

  it('flips back only when the flipped side is blocked and the left is clear', () => {
    expect(nextPhoneCardSide('right', [tileAt(700, 280)], CARD_W, CARD_H, VW, VH)).toBe('left');
  });

  it('also flips when the cursor, not the shown unit, is under or next to the card', () => {
    // Selected unit far away, cursor on a tile under the bottom-left card.
    expect(nextPhoneCardSide('left', [tileAt(400, 20), tileAt(100, 300)], CARD_W, CARD_H, VW, VH)).toBe('right');
    expect(nextPhoneCardSide('left', [tileAt(400, 20), null], CARD_W, CARD_H, VW, VH)).toBe('left');
  });
});
