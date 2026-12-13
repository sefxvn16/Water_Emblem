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
  /** Bonus this unit gets from the partner at the current rank (FE11/FE12: Hit, Avoid, Crit, Crit avoid). */
  readonly bonus: { readonly hit: number; readonly avoid: number; readonly crit: number } | null;
  /** Crit avoid ("dodge") from the partner at the current rank; 0 below A. */
  readonly critAvoid: number;
  /** False when only this unit supports the partner (supports are one-way in FE11/FE12). */
  readonly receives: boolean;
  /** What this unit gives the partner; null when the partner gets nothing from this unit. */
  readonly gives: { readonly rank: SupportRank; readonly points: number; readonly nextAt: number | null } | null;
}

function nameOf(id: string, allUnits: readonly GridUnit[]): string {
  return allUnits.find((u) => u.id === id)?.name
    ?? charactersJson.characters.find((c) => c.id === id)?.name
    ?? id;
}

function avatarOf(id: string, avatarOnMap?: (id: string) => string | undefined): string | null {
  return avatarOnMap?.(id) || charactersJson.characters.find((c) => c.id === id)?.avatarUrl || null;
}

type Relation = (typeof supportsData.relationships)[number];

function rankOf(points: number, r: Relation): { rank: SupportRank; nextAt: number | null } {
  const rank: SupportRank = points >= r.pointsA ? 'A' : points >= r.pointsB ? 'B' : points >= r.pointsC ? 'C' : '—';
  const nextAt = rank === 'A' ? null : rank === 'B' ? r.pointsA : rank === 'C' ? r.pointsB : r.pointsC;
  return { rank, nextAt };
}

// Supports in this game follow FE11/FE12: each direction is its own one-way
// relation. The panel lists every partner once, with both directions, so a pair
// shows on both units (owner 2026-12-13).
export function listSupports(
  unit: GridUnit,
  allUnits: readonly GridUnit[],
  avatarOnMap?: (id: string) => string | undefined,
): SupportRow[] {
  const partnerIds: string[] = [];
  for (const r of supportsData.relationships) {
    const partner = r.supportedId === unit.id ? r.supporterId : r.supporterId === unit.id ? r.supportedId : null;
    if (partner && !partnerIds.includes(partner)) partnerIds.push(partner);
  }
  return partnerIds.map((partnerId) => {
    const inbound = supportsData.relationships.find((r) => r.supporterId === partnerId && r.supportedId === unit.id);
    const outbound = supportsData.relationships.find((r) => r.supporterId === unit.id && r.supportedId === partnerId);
    const ally = allUnits.find((u) => u.id === partnerId && !u.isDead && u.faction === unit.faction);
    const inRange = ally
      ? Math.abs(ally.position.x - unit.position.x) + Math.abs(ally.position.y - unit.position.y) <= supportsData.activationRange
      : null;
    const points = inbound ? unit.supportPoints?.[partnerId] ?? inbound.startingPoints : 0;
    const got = inbound ? rankOf(points, inbound) : { rank: '—' as SupportRank, nextAt: null };
    const raw = got.rank === '—' ? null : supportsData.rankBonuses[got.rank];
    let gives: SupportRow['gives'] = null;
    if (outbound) {
      const partnerPoints = (ally ?? allUnits.find((u) => u.id === partnerId))?.supportPoints?.[unit.id] ?? outbound.startingPoints;
      gives = { points: partnerPoints, ...rankOf(partnerPoints, outbound) };
    }
    return {
      partnerId,
      partnerName: nameOf(partnerId, allUnits),
      avatarUrl: avatarOf(partnerId, avatarOnMap),
      rank: got.rank,
      points,
      nextAt: got.nextAt,
      inRange,
      bonus: raw ? { hit: raw.hit, avoid: raw.avoid, crit: raw.crit } : null,
      critAvoid: raw?.dodge ?? 0,
      receives: Boolean(inbound),
      gives,
    };
  });
}

/** Total bonus active right now: partners in range at rank C or higher. */
export function activeSupportTotal(rows: readonly SupportRow[]): { hit: number; avoid: number; crit: number; dodge: number } | null {
  const live = rows.filter((r) => r.inRange && r.bonus);
  if (live.length === 0) return null;
  return live.reduce((t, r) => ({
    hit: t.hit + r.bonus!.hit, avoid: t.avoid + r.bonus!.avoid, crit: t.crit + r.bonus!.crit, dodge: t.dodge + r.critAvoid,
  }), { hit: 0, avoid: 0, crit: 0, dodge: 0 });
}

/** FE11/FE12 support bonus per rank, as data/supports.json declares it (PLAN 224). */
export interface RankBonus { readonly rank: 'C' | 'B' | 'A'; readonly hit: number; readonly avoid: number; readonly crit: number; readonly dodge: number }
export const SUPPORT_RANK_BONUSES: readonly RankBonus[] = (['C', 'B', 'A'] as const).map((rank) => ({
  rank,
  ...(supportsData.rankBonuses as Record<'C' | 'B' | 'A', { hit: number; avoid: number; crit: number; dodge: number }>)[rank],
}));
