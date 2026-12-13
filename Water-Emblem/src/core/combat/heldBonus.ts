import itemsJson from '../../../data/items.json' with { type: 'json' };
import type { ItemDefinition, UnitCombatStats } from './types';

/**
 * FE12 Star Shards and Starsphere (PLAN 224): each one adds its stats while
 * it sits in the unit's inventory. Several stack, and the result ignores
 * class stat caps (https://fireemblemwiki.org/wiki/Star_Shard,
 * https://serenesforest.net/light-and-shadow/inventory/items/).
 * Pure: only combat and the stat display read it; the stored stats never change.
 */
const HELD_BONUS = new Map(
  (itemsJson.items as ItemDefinition[])
    .filter((item) => item.heldStatBonus)
    .map((item) => [item.id, item.heldStatBonus!]),
);

type BonusStat = 'str' | 'mag' | 'skill' | 'spd' | 'lck' | 'def' | 'res';

export function heldStatBonus(inventory: readonly { readonly itemId: string }[]): Partial<Record<BonusStat, number>> {
  const total: Partial<Record<BonusStat, number>> = {};
  for (const entry of inventory) {
    const bonus = HELD_BONUS.get(entry.itemId);
    if (!bonus) continue;
    for (const [stat, value] of Object.entries(bonus) as [BonusStat, number][]) {
      total[stat] = (total[stat] ?? 0) + value;
    }
  }
  return total;
}

/** FE12 caps Dragonstone Def/Res so they top out at 30 (SF dragonstones page). */
const STONE_CAPPED: readonly BonusStat[] = ['def', 'res'];
const STONE_CAP = 30;

/**
 * Stats used in combat: stored stats plus whatever the carried shards give,
 * plus the equipped Dragonstone's bonus (FE12: a Manakete is a dragon only
 * during battle, https://serenesforest.net/light-and-shadow/inventory/dragonstones/).
 */
export function statsWithHeld<T extends UnitCombatStats>(
  stats: T,
  inventory: readonly { readonly itemId: string }[],
  weapon?: Pick<ItemDefinition, 'stoneBonus'> | null,
): T {
  const bonus = heldStatBonus(inventory);
  const stone = weapon?.stoneBonus;
  if (Object.keys(bonus).length === 0 && !stone) return stats;
  const next: T = { ...stats };
  for (const [stat, value] of Object.entries(bonus) as [BonusStat, number][]) {
    next[stat] = next[stat] + value;
  }
  for (const [stat, value] of Object.entries(stone ?? {}) as [BonusStat, number][]) {
    const raised = next[stat] + value;
    next[stat] = STONE_CAPPED.includes(stat) ? Math.min(raised, Math.max(next[stat], STONE_CAP)) : raised;
  }
  return next;
}
