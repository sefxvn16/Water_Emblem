// One row per support partner (UI helper) for the unit details panel (PLAN item 221).
// Reads the same data/supports.json as support.ts; nothing new is invented.
import supportsData from '../../data/supports.json' with { type: 'json' };
import charactersJson from '../../data/characters.json' with { type: 'json' };
import type { GridUnit } from '../core/grid/types';

export type SupportRank = 'A' | 'B' | 'C' | '—';

export interface SupportRow {
  readonly partnerId: string;
  readonly partnerName: string;
  /** Portrait of the partner: the unit on the map first, else characters.json. */
  readonly avatarUrl: string | null;
  readonly rank: SupportRank;
  readonly points: number;
  /** Points for the next rank; null once rank A is reached. */
  readonly nextAt: number | null;
  /** null when the partner is not on this map (or is down). */
  readonly inRange: boolean | null;
  readonly bonus: { readonly hit: number; readonly avoid: number; readonly crit: number } | null;
}

function nameOf(id: string, allUnits: readonly GridUnit[]): string {
  return allUnits.find((u) => u.id === id)?.name
    ?? charactersJson.characters.find((c) => c.id === id)?.name
    ?? id;
}

function avatarOf(id: string, avatarOnMap?: (id: string) => string | undefined): string | null {
  return avatarOnMap?.(id) || charactersJson.characters.find((c) => c.id === id)?.avatarUrl || null;
}

export function listSupports(
  unit: GridUnit,
  allUnits: readonly GridUnit[],
  avatarOnMap?: (id: string) => string | undefined,
): SupportRow[] {
  return supportsData.relationships
    .filter((relation) => relation.supportedId === unit.id)
    .map((relation) => {
      const points = unit.supportPoints?.[relation.supporterId] ?? relation.startingPoints;
      const rank: SupportRank = points >= relation.pointsA ? 'A'
        : points >= relation.pointsB ? 'B'
        : points >= relation.pointsC ? 'C'
        : '—';
      const nextAt = rank === 'A' ? null
        : rank === 'B' ? relation.pointsA
        : rank === 'C' ? relation.pointsB
        : relation.pointsC;
      const ally = allUnits.find((u) => u.id === relation.supporterId && !u.isDead && u.faction === unit.faction);
      const inRange = ally
        ? Math.abs(ally.position.x - unit.position.x) + Math.abs(ally.position.y - unit.position.y) <= supportsData.activationRange
        : null;
      const raw = rank === '—' ? null : supportsData.rankBonuses[rank];
      return {
        partnerId: relation.supporterId,
        partnerName: nameOf(relation.supporterId, allUnits),
        avatarUrl: avatarOf(relation.supporterId, avatarOnMap),
        rank,
        points,
        nextAt,
        inRange,
        bonus: raw ? { hit: raw.hit, avoid: raw.avoid, crit: raw.crit } : null,
      };
    });
}
