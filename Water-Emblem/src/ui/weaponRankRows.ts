import { getClassDefinition } from '../core/class/classRules';
import type { ExtendedUnitState } from '../core/data/chapterData';
import { WEX_THRESHOLDS } from '../core/combat/weaponExp';

export interface WeaponRankRow {
  readonly label: string;
  readonly value: string;
}

/**
 * One row per weapon type the unit's class can use (PLAN item 231): the rank
 * and the WEx toward the next one, e.g. "D · 12/45"; rank A shows no progress.
 */
export function weaponRankRows(u: ExtendedUnitState): WeaponRankRow[] {
  const types = getClassDefinition(u.unit.classId)?.usableWeapons ?? [];
  return types.map((type) => {
    const rank = u.unit.weaponRanks?.[type] ?? 'E';
    const next = WEX_THRESHOLDS[rank];
    const points = u.unit.weaponExp?.[type] ?? 0;
    return {
      label: `${type.charAt(0).toUpperCase()}${type.slice(1)}:`,
      value: next === undefined ? rank : `${rank} · ${points}/${next}`,
    };
  });
}
