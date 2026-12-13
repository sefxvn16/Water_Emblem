import { describe, expect, it } from 'vitest';
import { initialChapterData, type ExtendedUnitState } from '../../src/core/data/chapterData';
import { calculateAttackSpeed, calculateDisplayedCombatStats } from '../../src/core/combat/calculator';
import { gainWeaponExp, WEX_THRESHOLDS } from '../../src/core/combat/weaponExp';
import { getClassDefinition, hasMasterSeal, promoteWithMasterSeal, skillIdsOf, SKILLS_ENABLED } from '../../src/core/class/classRules';
import { calculateCombatExp, getEffectiveGrowthRates } from '../../src/core/progression/experience';
import { staffRankHealBonus } from '../../src/core/combat/staff';
import { hitProbability } from '../../src/core/combat/rng';
import balanceJson from '../../data/balance.json';
import { defaultTerrainRegistry } from '../../src/core/grid/terrain';
import itemsJson from '../../data/items.json';

// PLAN item 224: FE12 rules (fireemblemwiki.org: Attack_speed, Avoid,
// Weapon_experience, Weapon_level, Master_Seal, character pages).
function fresh(): ExtendedUnitState[] {
  return structuredClone(initialChapterData.units);
}
function find(units: ExtendedUnitState[], id: string): ExtendedUnitState {
  const entry = units.find((u) => u.unit.id === id);
  if (!entry) throw new Error(`unit ${id} not found`);
  return entry;
}
const KEYS = ['hp', 'str', 'mag', 'skill', 'spd', 'lck', 'def', 'res'] as const;

describe('FE12 mechanics (PLAN item 224)', () => {
  it('attack speed is Spd alone: weapon weight no longer matters', () => {
    const marth = find(fresh(), 'marth');
    const heavy = { ...marth.weapon!, weight: 30 };
    expect(calculateAttackSpeed(marth.stats, heavy)).toBe(marth.stats.spd);
    expect(calculateAttackSpeed({ ...marth.stats, spd: 3 }, heavy)).toBe(3);
  });

  it('avoid is Spd + Lck/2 + terrain + support, plus 10 for Blade Dancer', () => {
    const units = fresh();
    const marth = find(units, 'marth');
    const all = units.map((u) => u.unit);
    const lone = all.filter((u) => u.id === marth.unit.id);
    const shown = calculateDisplayedCombatStats(marth.unit, marth.stats, marth.weapon, 'plains', defaultTerrainRegistry, lone);
    expect(shown.avoid).toBe(marth.stats.spd + Math.floor(marth.stats.lck / 2));
    const dancer = { ...marth.unit, classId: 'blade_dancer' };
    const bladeAvoid = calculateDisplayedCombatStats(dancer, marth.stats, marth.weapon, 'plains', defaultTerrainRegistry, [dancer]).avoid;
    expect(bladeAvoid).toBe(shown.avoid + 10);
  });

  it('weapon ranks use FE12 steps 30/45/60/60 (totals 31/76/136/196)', () => {
    expect(WEX_THRESHOLDS).toEqual({ E: 30, D: 45, C: 60, B: 60 });
    const marth = find(fresh(), 'marth');
    marth.unit = { ...marth.unit, weaponRanks: { sword: 'D' }, weaponExp: { sword: 44 } };
    expect(gainWeaponExp(marth, 'sword', 2).unit.weaponRanks?.sword).toBe('C');
  });

  it('promotion needs a Master Seal at level 10 and uses it up; the seal is sold', () => {
    const marth = { ...find(fresh(), 'marth'), level: 10 };
    expect(hasMasterSeal(marth)).toBe(false);
    expect(promoteWithMasterSeal(marth, 'warlord')).toBeNull();
    const sealed = { ...marth, inventory: [...marth.inventory, { itemId: 'master_seal', uses: 1 }] };
    const promoted = promoteWithMasterSeal(sealed, 'warlord')!;
    expect(promoted.unit.classId).toBe('warlord');
    expect(hasMasterSeal(promoted)).toBe(false);
    expect(promoteWithMasterSeal({ ...sealed, level: 9 }, 'warlord')).toBeNull();
    const seal = itemsJson.items.find((item) => item.id === 'master_seal');
    expect(seal?.buyable).toBe(true);
    expect(seal?.price).toBe(2500);
  });

  it('starting-class growths equal the temporary FE12 totals', () => {
    const units = fresh();
    const marth = getEffectiveGrowthRates(find(units, 'marth'));
    expect(KEYS.map((k) => marth[k])).toEqual([90, 60, 0, 65, 65, 80, 30, 5]);
    const julian = initialChapterData.units.find((u) => u.unit.id === 'julian');
    if (julian) {
      const g = getEffectiveGrowthRates(julian);
      expect(KEYS.map((k) => g[k])).toEqual([80, 70, 0, 60, 70, 80, 40, 0]);
    }
  });

  it('no unit has skills, like FE12; class traits stay (owner 2026-12-13)', () => {
    const units = fresh();
    expect(SKILLS_ENABLED).toBe(false);
    for (const u of units) expect(skillIdsOf(u)).toEqual([]);
    expect(getClassDefinition('sniper')?.critBonus).toBe(5);
    expect(getClassDefinition('berserker')?.critBonus).toBe(10);
    expect(getClassDefinition('marauder')?.critBonus).toBeUndefined();
    expect(getClassDefinition('blade_dancer')?.avoidBonus).toBe(10);
    expect(getClassDefinition('thief')?.canOpenLocks).toBe(true);
  });

  it('EXP follows FE12 without a kill and FE11 for a kill (https://fireemblemwiki.org/wiki/Experience)', () => {
    const units = fresh();
    const marth = find(units, 'marth');
    const enemy = units.find((u) => u.unit.faction === 'enemy' && !u.isBoss)!;
    const at = (lvA: number, lvT: number, boss = false, kill = false) =>
      calculateCombatExp({ ...marth, level: lvA }, { ...enemy, level: lvT, isBoss: boss }, true, kill);
    expect(calculateCombatExp(marth, enemy, false, false)).toBe(0);
    expect(at(1, 3)).toBe(Math.floor((31 + 2) / 3)); // diff >= 0
    expect(at(5, 3)).toBe(Math.floor((33 - 2) / 3)); // diff < 0
    expect(at(1, 3, false, true)).toBe(Math.floor(30 + 2 * 3.33));
    expect(at(3, 3, false, true)).toBe(30);
    expect(at(3, 3, true, true)).toBe(50); // boss +20
    expect(at(10, 3, false, true)).toBe(Math.floor((54 - 7) / 3)); // 37 - 7*3.33 < 15, so (54 + diff) / 3
    expect(at(19, 1, false, true)).toBe(Math.floor((54 - 18) / 3));
  });

  it('hits use one random number like FE11/FE12 (https://fireemblemwiki.org/wiki/True_hit)', () => {
    expect(balanceJson.rngMode).toBe('1RN');
    expect(hitProbability(70, '1RN')).toBeCloseTo(0.7, 5);
  });

  it('staff level adds FE12 healing: C +1, B +2, A +3', () => {
    const lena = find(fresh(), 'marth');
    const withRank = (rank: string) => ({ ...lena, unit: { ...lena.unit, weaponRanks: { ...lena.unit.weaponRanks, staff: rank } } }) as ExtendedUnitState;
    expect([staffRankHealBonus(withRank('E')), staffRankHealBonus(withRank('C')), staffRankHealBonus(withRank('B')), staffRankHealBonus(withRank('A'))]).toEqual([0, 1, 2, 3]);
  });
});
