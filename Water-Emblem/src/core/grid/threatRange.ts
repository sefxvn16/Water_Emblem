import { calculateMovementRange, PathfindingContext } from './pathfinding';
import type { GridUnit, Position } from './types';

/**
 * One unit's threat inputs for the enemy-range display (PLAN item 145):
 * the unit, its weapon reach, and whether it stays on its own tile.
 */
export interface ThreatSource {
  readonly unit: GridUnit;
  readonly attackRange: { min: number; max: number };
  /** Stationary AI role: threatens only from its current tile. */
  readonly stationary: boolean;
}

function tileKey(pos: Position): string {
  return `${pos.x},${pos.y}`;
}

/**
 * Tiles a unit can attack on its next phase: every tile within weapon range
 * of any tile it can move to — the Fire Emblem enemy-range display. A
 * stationary unit threatens only from its current tile. Pure: reads the
 * movement range through the shared pathfinding context, mutates nothing.
 */
export function computeUnitThreatKeys(source: ThreatSource, context: PathfindingContext): Set<string> {
  const { unit, attackRange, stationary } = source;
  const threat = new Set<string>();
  if (attackRange.max <= 0) return threat;

  const candidateTiles = stationary
    ? [unit.position]
    : Array.from(calculateMovementRange(unit, context).values(), ({ position }) => position);

  const { map } = context;
  for (const tile of candidateTiles) {
    for (let dx = -attackRange.max; dx <= attackRange.max; dx++) {
      for (let dy = -attackRange.max; dy <= attackRange.max; dy++) {
        const dist = Math.abs(dx) + Math.abs(dy);
        if (dist < attackRange.min || dist > attackRange.max) continue;
        const nx = tile.x + dx;
        const ny = tile.y + dy;
        if (nx >= 0 && nx < map.width && ny >= 0 && ny < map.height) {
          threat.add(tileKey({ x: nx, y: ny }));
        }
      }
    }
  }
  return threat;
}

/** Combined danger zone: the union of every source's threat tiles. */
export function computeCombinedThreatKeys(
  sources: readonly ThreatSource[],
  context: PathfindingContext,
): Set<string> {
  const danger = new Set<string>();
  for (const source of sources) {
    for (const key of computeUnitThreatKeys(source, context)) danger.add(key);
  }
  return danger;
}

/**
 * Tiles a unit standing on `origin` can strike with any of its weapons
 * (PLAN item 234): every map tile whose distance falls in one of the ranges.
 */
export function computeAttackRangeKeys(
  origin: Position,
  ranges: readonly { min: number; max: number }[],
  map: { readonly width: number; readonly height: number },
): Set<string> {
  const keys = new Set<string>();
  for (const range of ranges) {
    for (let dx = -range.max; dx <= range.max; dx++) {
      for (let dy = -range.max; dy <= range.max; dy++) {
        const dist = Math.abs(dx) + Math.abs(dy);
        const tile = { x: origin.x + dx, y: origin.y + dy };
        if (dist < range.min || dist > range.max) continue;
        if (tile.x >= 0 && tile.x < map.width && tile.y >= 0 && tile.y < map.height) keys.add(tileKey(tile));
      }
    }
  }
  return keys;
}

/**
 * Red edge around a selected unit's blue move area (PLAN item 236, Fire
 * Emblem style): tiles it could strike from any tile it can move to, minus the
 * move area itself. `rangesAt` gives the weapon ranges on a tile (terrain can
 * change them).
 */
export function computeMoveAttackFringeKeys(
  moveTiles: readonly Position[],
  rangesAt: (tile: Position) => readonly { min: number; max: number }[],
  map: { readonly width: number; readonly height: number },
): Set<string> {
  const moveKeys = new Set(moveTiles.map(tileKey));
  const fringe = new Set<string>();
  for (const tile of moveTiles) {
    for (const key of computeAttackRangeKeys(tile, rangesAt(tile), map)) {
      if (!moveKeys.has(key)) fringe.add(key);
    }
  }
  return fringe;
}
