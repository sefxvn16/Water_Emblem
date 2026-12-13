import type { CombatResult } from './types';
import type { ExtendedUnitState } from '../data/chapterData';
import type { WeaponRank } from '../grid/types';
import balanceConfig from '../../../data/balance.json' with { type: 'json' };

/**
 * Weapon experience, FE12 rules (PLAN item 224; fireemblemwiki.org/wiki/
 * Weapon_experience and /Weapon_level): 2 WEx per combat round with the
 * weapon used (a follow-up adds nothing; here a round counts when at least
 * one strike lands) and 2 WEx per staff use. Rank totals E 1, D 31, C 76,
 * B 136, A 196, so the steps are E→D 30, D→C 45, C→B 60, B→A 60. Ranks cap
 * at A. Numbers live in data/balance.json.
 *
 * Pure helpers: inputs are not mutated.
 */
export const WEX_THRESHOLDS: Partial<Record<WeaponRank, number>> = balanceConfig.weaponExp.thresholds;

export const STAFF_WEX_BY_RANK: Record<WeaponRank, number> = balanceConfig.weaponExp.staffWexByRank;

const RANK_ORDER: WeaponRank[] = ['E', 'D', 'C', 'B', 'A'];

/** Add WEx toward the next rank of `weaponType`; ranks up when a threshold is met. */
export function gainWeaponExp(
  entry: ExtendedUnitState,
  weaponType: string,
  amount: number,
): ExtendedUnitState {
  if (amount <= 0) return entry;
  const ranks = { ...(entry.unit.weaponRanks ?? {}) };
  const progress = { ...(entry.unit.weaponExp ?? {}) };
  let rank: WeaponRank = ranks[weaponType] ?? 'E';
  let points = (progress[weaponType] ?? 0) + amount;
  let threshold = WEX_THRESHOLDS[rank];
  while (threshold !== undefined && points >= threshold) {
    points -= threshold;
    rank = RANK_ORDER[RANK_ORDER.indexOf(rank) + 1] ?? rank;
    threshold = WEX_THRESHOLDS[rank];
  }
  ranks[weaponType] = rank;
  progress[weaponType] = rank === 'A' ? 0 : points;
  return { ...entry, unit: { ...entry.unit, weaponRanks: ranks, weaponExp: progress } };
}

const WEX_PER_COMBAT: number = balanceConfig.weaponExp.wexPerCombat;

/** Award the FE12 per-combat WEx to the weapon type used, when a strike landed. */
export function applyCombatWeaponExp(
  units: readonly ExtendedUnitState[],
  result: CombatResult,
): ExtendedUnitState[] {
  const sides = [result.forecast.attacker, result.forecast.defender];
  return units.map((entry) => {
    const side = sides.find((candidate) => candidate.unit.id === entry.unit.id);
    if (!side?.weapon) return entry;
    const hits = result.events.filter(
      (event) => event.attackerId === entry.unit.id && event.isHit,
    ).length;
    // FE12: Dragonstones give WEx 0.
    return hits > 0 && !side.weapon.stoneBonus ? gainWeaponExp(entry, side.weapon.type, WEX_PER_COMBAT) : entry;
  });
}
