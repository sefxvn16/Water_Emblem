// Enemy-phase camera (PLAN item 222, owner 2026-12-13): while the enemies
// act one by one, the map scrolls to each acting enemy, follows it as it
// walks, and keeps an attack (attacker and target) on screen.
import type { Position } from '../core/grid/types';

export interface CameraView {
  readonly scrollLeft: number;
  readonly scrollTop: number;
  readonly width: number;
  readonly height: number;
}

export interface CameraBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * Where to scroll so that `box` (in content coordinates) is on screen with
 * `margin` pixels to spare. Returns null when it already is, so the camera
 * stays still while nothing would leave the screen. A box larger than the
 * view is centred.
 */
export function cameraScrollFor(view: CameraView, box: CameraBox, margin: number): { left: number; top: number } | null {
  const inside =
    box.left >= view.scrollLeft + margin &&
    box.right <= view.scrollLeft + view.width - margin &&
    box.top >= view.scrollTop + margin &&
    box.bottom <= view.scrollTop + view.height - margin;
  if (inside) return null;
  const centreX = (box.left + box.right) / 2;
  const centreY = (box.top + box.bottom) / 2;
  return {
    left: Math.max(0, Math.round(centreX - view.width / 2)),
    top: Math.max(0, Math.round(centreY - view.height / 2)),
  };
}

const isScrollable = (el: HTMLElement): boolean => {
  const style = window.getComputedStyle(el);
  const scrollsY = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
  const scrollsX = /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth;
  return scrollsX || scrollsY;
};

const scrollParentOf = (el: HTMLElement): HTMLElement | null => {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (isScrollable(node)) return node;
  }
  return null;
};

const tileOf = (pos: Position): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-testid="tile-${pos.x}-${pos.y}"]`);

/**
 * Scroll the map so every tile in `positions` is on screen. Resolves once a
 * smooth scroll has had time to land, so the action that follows is seen.
 */
export async function showTiles(positions: readonly Position[], options: { smooth: boolean; settleMs?: number }): Promise<void> {
  const tiles = positions.map(tileOf).filter((t): t is HTMLElement => t !== null);
  const first = tiles[0];
  if (!first) return;
  const container = scrollParentOf(first);
  if (!container) return;
  const frame = container.getBoundingClientRect();
  const rects = tiles.map((t) => t.getBoundingClientRect());
  const box: CameraBox = {
    left: Math.min(...rects.map((r) => r.left)) - frame.left + container.scrollLeft,
    top: Math.min(...rects.map((r) => r.top)) - frame.top + container.scrollTop,
    right: Math.max(...rects.map((r) => r.right)) - frame.left + container.scrollLeft,
    bottom: Math.max(...rects.map((r) => r.bottom)) - frame.top + container.scrollTop,
  };
  const tileSize = first.getBoundingClientRect().width || 48;
  const target = cameraScrollFor(
    { scrollLeft: container.scrollLeft, scrollTop: container.scrollTop, width: container.clientWidth, height: container.clientHeight },
    box,
    tileSize,
  );
  if (!target) return;
  container.scrollTo({ left: target.left, top: target.top, behavior: options.smooth ? 'smooth' : 'auto' });
  if (options.smooth) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, options.settleMs ?? 350));
  }
}
