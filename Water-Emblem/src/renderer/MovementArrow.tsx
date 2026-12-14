import React from 'react';
import type { Position } from '../core/grid/types';
import { buildArrowGeometry } from './arrowPath';

export interface MovementArrowProps {
  readonly path: readonly Position[] | null;
  readonly boardWidth: number;
  readonly boardHeight: number;
  readonly tileSize?: number;
  readonly gap?: number;
  readonly padding?: number;
}

const DEFAULT_TILE_SIZE = 64;
const DEFAULT_GAP = 2;
const DEFAULT_PADDING = 4;
const OUTLINE = '#9d174d';

/**
 * Path arrow, Fire Emblem style (PLAN item 234, owner 2026-12-14): a thick
 * white shaft with a dark rose outline, softly rounded at each turn, ending in
 * a triangular head. It sits above the tile fills and below the unit
 * avatars (overlay z 25), so units are always drawn over it.
 */
export const MovementArrow: React.FC<MovementArrowProps> = ({
  path,
  boardWidth,
  boardHeight,
  tileSize = DEFAULT_TILE_SIZE,
  gap = DEFAULT_GAP,
  padding = DEFAULT_PADDING,
}) => {
  if (!path || path.length < 2) return null;
  const geometry = buildArrowGeometry(path.map((p) => ({
    x: padding + p.x * (tileSize + gap) + tileSize / 2,
    y: padding + p.y * (tileSize + gap) + tileSize / 2,
  })));
  if (!geometry) return null;

  const totalWidth = padding * 2 + boardWidth * tileSize + Math.max(0, boardWidth - 1) * gap;
  const totalHeight = padding * 2 + boardHeight * tileSize + Math.max(0, boardHeight - 1) * gap;

  return (
    <svg
      data-testid="movement-arrow-svg"
      style={{ position: 'absolute', top: 0, left: 0, width: `${totalWidth}px`, height: `${totalHeight}px`, pointerEvents: 'none', zIndex: 1 }}
      viewBox={`0 0 ${totalWidth} ${totalHeight}`}
    >
      <path d={geometry.shaft} fill="none" stroke={OUTLINE} strokeWidth="18" strokeLinecap="butt" strokeLinejoin="round" />
      <polygon points={geometry.head} fill={OUTLINE} stroke={OUTLINE} strokeWidth="6" strokeLinejoin="round" />
      <path d={geometry.shaft} fill="none" stroke="#ffffff" strokeWidth="11" strokeLinecap="butt" strokeLinejoin="round" />
      <polygon points={geometry.head} fill="#ffffff" />
    </svg>
  );
};
