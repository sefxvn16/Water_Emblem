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

/** Stats used in combat: stored stats plus whatever the carried shards give. */
export function statsWithHeld<T extends UnitCombatStats>(stats: T, inventory: readonly { readonly itemId: string }[]): T {
  const bonus = heldStatBonus(inventory);
  if (Object.keys(bonus).length === 0) return stats;
  const next: T = { ...stats };
  for (const [stat, value] of Object.entries(bonus) as [BonusStat, number][]) {
    next[stat] = next[stat] + value;
  }
  return next;
}
