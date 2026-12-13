// Where the command popup opens beside the acting unit (PLAN item 219).
// Owner 2026-12-13: a vertical column beside the unit; near the screen edge
// it opens on the other side. It also opens on the other side when an enemy
// stands where it would open and the other side has room.
import type { ScreenRect } from './tileAnchor';

export const SIDE_MENU_GAP = 8;
export const SIDE_MENU_MARGIN = 8;

export interface SideMenuPlacement {
  readonly left: number;
  readonly top: number;
  readonly side: 'right' | 'left';
}

function overlaps(a: ScreenRect, b: ScreenRect): boolean {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

export function computeSideMenuPosition(
  anchor: ScreenRect,
  avoidRects: readonly ScreenRect[],
  boxWidth: number,
  boxHeight: number,
  vw: number,
  vh: number,
  hudRects: readonly ScreenRect[] = [],
): SideMenuPlacement {
  const centerY = (anchor.top + anchor.bottom) / 2;
  const maxTop = Math.max(SIDE_MENU_MARGIN, vh - SIDE_MENU_MARGIN - boxHeight);
  const top = Math.round(Math.min(maxTop, Math.max(SIDE_MENU_MARGIN, centerY - boxHeight / 2)));
  const rightLeft = anchor.right + SIDE_MENU_GAP;
  const leftLeft = anchor.left - SIDE_MENU_GAP - boxWidth;
  const rightFits = rightLeft + boxWidth <= vw - SIDE_MENU_MARGIN;
  const leftFits = leftLeft >= SIDE_MENU_MARGIN;
  const box = (left: number): ScreenRect => ({ left, right: left + boxWidth, top, bottom: top + boxHeight });
  const covers = (left: number) => avoidRects.some((rect) => overlaps(box(left), rect));

  let side: 'right' | 'left';
  if (rightFits && leftFits) {
    side = covers(rightLeft) && !covers(leftLeft) ? 'left' : 'right';
  } else if (rightFits) {
    side = 'right';
  } else if (leftFits) {
    side = 'left';
  } else {
    // Neither side has room (very narrow screen): take the wider side.
    side = vw - anchor.right >= anchor.left ? 'right' : 'left';
  }
  const raw = side === 'right' ? rightLeft : leftLeft;
  const left = Math.round(Math.min(vw - SIDE_MENU_MARGIN - boxWidth, Math.max(SIDE_MENU_MARGIN, raw)));
  // The fixed HUD buttons (End Turn, Settings) sit above the popup and would
  // swallow its taps: slide the popup down below any HUD box it overlaps.
  let finalTop = top;
  for (const hud of hudRects) {
    const placed: ScreenRect = { left, right: left + boxWidth, top: finalTop, bottom: finalTop + boxHeight };
    if (overlaps(placed, hud)) finalTop = Math.round(Math.min(maxTop, hud.bottom + SIDE_MENU_GAP));
  }
  return { left, top: finalTop, side };
}
