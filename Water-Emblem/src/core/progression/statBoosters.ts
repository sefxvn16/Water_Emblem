import balanceJson from '../../../data/balance.json';
import type { ExtendedUnitState } from '../data/chapterData';
import type { ItemDefinition } from '../combat/types';
import { getClassDefinition } from '../class/classRules';

/**
 * FE12 permanent stat boosters (PLAN 243, https://serenesforest.net/light-and-shadow/inventory/items/):
 * Energy Drop Str +2, Spirit Dust Mag +2, Secret Book Skl +2, Speedwings Spd +2,
 * Goddess Icon Lck +2, Dracoshield Def +2, Talisman Res +2, Seraph Robe Max HP +7,
 * Boots Mov +2. One use each. "stat-boosting items can not increase a stat's value
 * beyond its cap" (only the Starsphere and Star Shards go past it, PLAN 224).
 * Caps are the class caps (classes.json maxStats) within the global caps; Mov has
 * no cap in the game data, so Boots always apply.
 */
type BoostKey = 'hp' | 'str' | 'mag' | 'skill' | 'spd' | 'lck' | 'def' | 'res' | 'mov';
const STAT_KEYS = ['str', 'mag', 'skill', 'spd', 'lck', 'def', 'res'] as const;

export function isStatBooster(item: ItemDefinition): boolean {
  return item.itemRole === 'statBooster' && item.type === 'consumable' && item.statBoost !== undefined;
}

function capOf(entry: ExtendedUnitState, key: Exclude<BoostKey, 'mov'>): number {
  const caps = getClassDefinition(entry.unit.mountedClassId ?? entry.unit.classId)?.maxStats;
  const global = key === 'hp' ? balanceJson.statCaps.hp : balanceJson.statCaps.stat;
  return Math.min(global, caps?.[key] ?? global);
}

/** The booster applied, or null when the unit cannot use it (dead, none left, every stat at its cap). */
export function useStatBooster(entry: ExtendedUnitState, item: ItemDefinition): ExtendedUnitState | null {
  if (!isStatBooster(item) || !item.statBoost || entry.unit.isDead) return null;
  const index = entry.inventory.findIndex((held) => held.itemId === item.id && held.uses > 0);
  if (index < 0) return null;
  const stats = { ...entry.stats };
  let unit = entry.unit;
  let changed = false;
  for (const [key, amount] of Object.entries(item.statBoost) as [BoostKey, number][]) {
    if (!amount) continue;
    if (key === 'mov') {
      unit = { ...unit, mov: unit.mov + amount, movBonus: (unit.movBonus ?? 0) + amount };
      changed = true;
    } else if (key === 'hp') {
      const maxHp = Math.max(stats.maxHp, Math.min(capOf(entry, 'hp'), stats.maxHp + amount));
      if (maxHp > stats.maxHp) {
        stats.hp = Math.min(maxHp, stats.hp + (maxHp - stats.maxHp));
        stats.maxHp = maxHp;
        changed = true;
      }
    } else if ((STAT_KEYS as readonly string[]).includes(key)) {
      const value = Math.max(stats[key], Math.min(capOf(entry, key), stats[key] + amount));
      if (value > stats[key]) { stats[key] = value; changed = true; }
    }
  }
  if (!changed) return null;
  const inventory = entry.inventory
    .map((held, heldIndex) => (heldIndex === index ? { ...held, uses: held.uses - 1 } : { ...held }))
    .filter((held) => held.uses > 0);
  return { ...entry, unit, stats, inventory };
}

/** Boosters in the bag that would change something now (one per item id). */
export function getUsableBoosters(entry: ExtendedUnitState, itemById: ReadonlyMap<string, ItemDefinition>): ItemDefinition[] {
  const seen = new Set<string>();
  const found: ItemDefinition[] = [];
  for (const held of entry.inventory) {
    const item = itemById.get(held.itemId);
    if (!item || seen.has(item.id) || !isStatBooster(item)) continue;
    seen.add(item.id);
    if (useStatBooster(entry, item)) found.push(item);
  }
  return found;
}
