import { describe, expect, it } from 'vitest';
import { initialChapterData, type ExtendedUnitState } from '../../src/core/data/chapterData';
import { calculateAttackSpeed, calculateDisplayedCombatStats } from '../../src/core/combat/calculator';
import { gainWeaponExp, WEX_THRESHOLDS } from '../../src/core/combat/weaponExp';
import { hasMasterSeal, promoteWithMasterSeal, skillIdsOf } from '../../src/core/class/classRules';
import { getEffectiveGrowthRates } from '../../src/core/progression/experience';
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

  it('enemies have skills only in a promoted class; player units keep theirs (owner 2026-12-13)', () => {
    const units = fresh();
    const pirate = units.find((u) => u.unit.faction === 'enemy' && u.unit.classId === 'pirate')!;
    expect(skillIdsOf(pirate)).toEqual([]);
    expect(skillIdsOf({ ...pirate, unit: { ...pirate.unit, classId: 'berserker' } })).toContain('axefaire');
    const marth = find(units, 'marth');
    expect(skillIdsOf(marth)).toEqual(['charisma', 'swordfaire']);
    expect(skillIdsOf({ ...pirate, unit: { ...pirate.unit, faction: 'player' } })).toContain('axefaire');
  });
});
