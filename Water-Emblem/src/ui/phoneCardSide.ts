import { HUD_CLEAR_BOTTOM, type ScreenRect } from './tileAnchor';

/** Phone unit card: bottom-left by default (PLAN item 230). */
export type PhoneCardSide = 'left' | 'right';

const EDGE = 16;

/** Where the card sits on the given side (bottom-right clears the End Turn / gear cluster). */
export function phoneCardRect(side: PhoneCardSide, boxWidth: number, boxHeight: number, vw: number, vh: number): ScreenRect {
  const left = side === 'left' ? EDGE : Math.max(EDGE, vw - EDGE - boxWidth);
  const top = Math.max(EDGE, vh - (side === 'left' ? EDGE : HUD_CLEAR_BOTTOM) - boxHeight);
  return { left, right: left + boxWidth, top, bottom: top + boxHeight };
}

/** The card is in the way when it covers the unit's tile or lies within one tile of it. */
function isTooClose(card: ScreenRect, tile: ScreenRect): boolean {
  const gap = tile.right - tile.left;
  return card.left < tile.right + gap && card.right > tile.left - gap && card.top < tile.bottom + gap && card.bottom > tile.top - gap;
}

/**
 * Keeps the current side unless the card is covering or within one tile of a
 * watched tile (the shown unit, the cursor); then moves to the other side only
 * when that side is clear. Never flips back and forth: a flipped card stays put
 * while it is clear.
 */
export function nextPhoneCardSide(
  current: PhoneCardSide,
  tiles: readonly (ScreenRect | null)[],
  boxWidth: number,
  boxHeight: number,
  vw: number,
  vh: number,
): PhoneCardSide {
  const watched = tiles.filter((tile): tile is ScreenRect => tile !== null);
  const blocked = (side: PhoneCardSide) => {
    const card = phoneCardRect(side, boxWidth, boxHeight, vw, vh);
    return watched.some((tile) => isTooClose(card, tile));
  };
  if (!blocked(current)) return current;
  const other: PhoneCardSide = current === 'left' ? 'right' : 'left';
  return blocked(other) ? current : other;
}
