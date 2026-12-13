import { describe, expect, it } from 'vitest';
import { chapter01Data } from '../../src/core/data/chapterData';
import { SeededRNG } from '../../src/core/combat/rng';
import { awardExperience, calculateCombatExp, getEffectiveGrowthRates } from '../../src/core/progression/experience';
import charactersJson from '../../data/characters.json';
import { getClassDefinition } from '../../src/core/class/classRules';

describe('experience and growth', () => {
  it('grants no EXP for a missed or zero damage combat (FE12) and no EXP after death', () => {
    const marth = chapter01Data.units.find(({ unit }) => unit.id === 'marth')!;
    const gazzak = chapter01Data.units.find(({ unit }) => unit.id === 'gazzak')!;
    expect(calculateCombatExp(marth, gazzak, false, false)).toBe(0); // FE12: no EXP without damage (PLAN 224)
    expect(calculateCombatExp(marth, gazzak, true, true))
      .toBeGreaterThan(calculateCombatExp(marth, { ...gazzak, isBoss: false }, true, true));
    const dead = structuredClone(marth);
    dead.stats.hp = 0;
    expect(calculateCombatExp(dead, gazzak, true, true)).toBe(0);
  });

  it('uses guaranteed points above 100 percent and respects HP/stat caps', () => {
    const marth = structuredClone(chapter01Data.units.find(({ unit }) => unit.id === 'marth')!);
    marth.unit = { ...marth.unit, id: 'growth_test_unit' };
    marth.exp = 99;
    marth.stats.str = 30;
    marth.stats.maxHp = 59;
    marth.stats.hp = 50;
    marth.growths = { hp: 150, str: 200, mag: 0, skill: 0, spd: 0, lck: 0, def: 0, res: 0 };
    const result = awardExperience(marth, 1, new SeededRNG(1));
    expect(result.gainedLevel).toBe(true);
    expect(result.entry.level).toBe(2);
    expect(result.entry.exp).toBe(0);
    expect(result.entry.stats.str).toBe(30);
    expect(result.entry.stats.maxHp).toBe(60);
    expect(result.entry.stats.hp).toBe(51);
    expect(marth.level).toBe(1);
  });

  it('does not raise a level twenty unit', () => {
    const marth = structuredClone(chapter01Data.units.find(({ unit }) => unit.id === 'marth')!);
    marth.level = 20;
    expect(awardExperience(marth, 100, new SeededRNG(1)).entry).toBe(marth);
  });

  it('combines the temporary FE12 personal and class growths (PLAN 224) without double counting', () => {
    const marth = chapter01Data.units.find(({ unit }) => unit.id === 'marth')!;
    expect(getEffectiveGrowthRates(marth)).toEqual(marth.growths);
    const promoted = { ...marth, unit: { ...marth.unit, classId: 'warlord' } };
    expect(getEffectiveGrowthRates(promoted)).toMatchObject({ hp: 90, str: 60, skill: 70, spd: 55, def: 40 });
    const dismounted = { ...promoted, unit: { ...promoted.unit, classId: 'lord', mountedClassId: 'warlord' } };
    expect(getEffectiveGrowthRates(dismounted)).toEqual(getEffectiveGrowthRates(promoted));
    const navarre = { ...marth, unit: { ...marth.unit, id: 'navarre', classId: 'mercenary' } };
    expect(getEffectiveGrowthRates(navarre)).toMatchObject({ hp: 90, str: 45, mag: 0, skill: 50, spd: 70, lck: 70, def: 20, res: 5 });
  });

  it('recreates every sourced player growth rate at the starting class', () => {
    let checked = 0;
    for (const character of charactersJson.characters) {
      if (!('personalGrowths' in character) || !character.personalGrowths) continue;
      const classGrowths = getClassDefinition(character.classId)?.growths;
      expect(classGrowths, character.id).toBeDefined();
      for (const key of ['hp', 'str', 'mag', 'skill', 'spd', 'lck', 'def', 'res'] as const) {
        expect(Math.max(0, character.personalGrowths[key] + (classGrowths?.[key] ?? 0)), `${character.id}.${key}`)
          .toBe(character.growths[key]);
      }
      checked += 1;
    }
    // PLAN item 157: Tiki and Xane gained FE11 personal growths (17 -> 19).
    // PLAN item 224: Feena gained temporary FE12 personal growths (19 -> 20).
    expect(checked).toBe(20);
  });
});
