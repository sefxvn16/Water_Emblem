/** Screen point in board pixels. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface ArrowGeometry {
  /** SVG path for the shaft: straight runs joined by a soft curve at each bend. */
  readonly shaft: string;
  /** SVG polygon points for the arrow head at the last tile. */
  readonly head: string;
}

export const ARROW_BEND_RADIUS = 16;
export const ARROW_HEAD_LENGTH = 24;
export const ARROW_HEAD_WIDTH = 32;
/** How far past the last tile's centre the tip reaches. */
const TIP_OFFSET = 12;

const round = (n: number) => Number(n.toFixed(2));
const fmt = (p: Point) => `${round(p.x)},${round(p.y)}`;

function unit(from: Point, to: Point): Point {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / len, y: (to.y - from.y) / len };
}

/** Drops points that sit on a straight line between their neighbours. */
function corners(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.x === p.x && last.y === p.y) continue;
    const before = out[out.length - 2];
    if (last && before) {
      const a = unit(before, last);
      const b = unit(last, p);
      if (Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9) out.pop();
    }
    out.push(p);
  }
  return out;
}

/**
 * Fire Emblem style path arrow (PLAN item 234): the shaft follows the tile
 * centres, each turn is rounded with a quadratic curve, and a triangular head
 * points along the last step. Returns null for a path shorter than two tiles.
 */
export function buildArrowGeometry(points: readonly Point[]): ArrowGeometry | null {
  const pts = corners(points);
  const first = pts[0];
  const last = pts[pts.length - 1];
  const beforeLast = pts[pts.length - 2];
  if (!first || !last || !beforeLast) return null;

  const dir = unit(beforeLast, last);
  const tip = { x: last.x + dir.x * TIP_OFFSET, y: last.y + dir.y * TIP_OFFSET };
  const shaftEnd = { x: tip.x - dir.x * ARROW_HEAD_LENGTH, y: tip.y - dir.y * ARROW_HEAD_LENGTH };

  let shaft = `M ${fmt(first)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const bend = pts[i];
    const next = pts[i + 1];
    if (!prev || !bend || !next) continue;
    const inDir = unit(prev, bend);
    const outDir = unit(bend, next);
    const r = Math.min(ARROW_BEND_RADIUS, Math.hypot(bend.x - prev.x, bend.y - prev.y) / 2, Math.hypot(next.x - bend.x, next.y - bend.y) / 2);
    shaft += ` L ${fmt({ x: bend.x - inDir.x * r, y: bend.y - inDir.y * r })}`;
    shaft += ` Q ${fmt(bend)} ${fmt({ x: bend.x + outDir.x * r, y: bend.y + outDir.y * r })}`;
  }
  shaft += ` L ${fmt(shaftEnd)}`;

  const half = ARROW_HEAD_WIDTH / 2;
  const perp = { x: -dir.y, y: dir.x };
  const head = [
    tip,
    { x: shaftEnd.x + perp.x * half, y: shaftEnd.y + perp.y * half },
    { x: shaftEnd.x - perp.x * half, y: shaftEnd.y - perp.y * half },
  ].map(fmt).join(' ');
  return { shaft, head };
}
