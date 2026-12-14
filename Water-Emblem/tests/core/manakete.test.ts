import { describe, expect, it } from 'vitest';
import { chapter01Data, initialChapterData } from '../../src/core/data/chapterData';
import { SeededRNG } from '../../src/core/combat/rng';
import { awardExperience, calculateCombatExp, getMaxLevel } from '../../src/core/progression/experience';
import { getClassDefinition } from '../../src/core/class/classRules';
import { isWeaponEffective } from '../../src/core/combat/calculator';
import { calculateCombatForecast } from '../../src/core/combat/calculator';
import { applyCombatDurability } from '../../src/core/combat/durability';
import { defaultTerrainRegistry } from '../../src/core/grid/terrain';
import type { CombatResult, ItemDefinition } from '../../src/core/combat/types';
import itemsJson from '../../data/items.json';

const items = itemsJson.items as ItemDefinition[];
const byId = (id: string) => items.find((item) => item.id === id)!;
const marth = () => structuredClone(chapter01Data.units.find(({ unit }) => unit.id === 'marth')!);
const asManakete = (entry: ReturnType<typeof marth>, id: string, faction?: string) => {
  entry.unit = { ...entry.unit, id, classId: 'manakete', mountedClassId: undefined, ...(faction ? { faction } : {}) } as typeof entry.unit;
  return entry;
};

describe('FE12 Manakete and dragon-slaying weapons (PLAN 227)', () => {
  it('Manakete has FE12 class data: Mov 6, level cap 30, stat caps 20 (Lck 30), no promotion', () => {
    const cls = getClassDefinition('manakete')!;
    expect(cls.baseMov).toBe(6);
    expect(cls.maxLevel).toBe(30);
    expect(cls.promotions).toEqual([]);
    expect(cls.maxStats).toMatchObject({ hp: 60, str: 20, def: 20, lck: 30 });
    expect(getMaxLevel(asManakete(marth(), 'tiki_test'))).toBe(30);
    expect(getMaxLevel(marth())).toBe(20);
  });

  it('a level 20 Manakete keeps levelling, and its stats stop at the class cap', () => {
    const tiki = asManakete(marth(), 'tiki_test');
    tiki.level = 20;
    tiki.exp = 99;
    tiki.stats.str = 20;
    tiki.growths = { hp: 0, str: 200, mag: 0, skill: 0, spd: 0, lck: 0, def: 0, res: 0 };
    const result = awardExperience(tiki, 1, new SeededRNG(3));
    expect(result.gainedLevel).toBe(true);
    expect(result.entry.level).toBe(21);
    expect(result.entry.stats.str).toBe(20);
  });

  it('kill EXP uses the FE12 dragon lines', () => {
    const attacker = marth();
    const enemy = structuredClone(chapter01Data.units.find(({ unit }) => unit.id === 'gazzak')!);
    enemy.isBoss = false;
    enemy.level = attacker.level;
    const dragonEnemy = asManakete(structuredClone(enemy), 'enemy_dragon', 'enemy');
    // Enemy dragon, LD 0: 50 + 2 x enemy level.
    expect(calculateCombatExp(attacker, dragonEnemy, true, true)).toBe(Math.min(100, 50 + 2 * enemy.level));
    // Ally dragon, LD 0: 26 - 2 x enemy level (at least 1).
    const tiki = asManakete(marth(), 'tiki_test');
    expect(calculateCombatExp(tiki, enemy, true, true)).toBe(Math.max(1, 26 - 2 * enemy.level));
    // Both dragons, LD 0: 46.
    expect(calculateCombatExp(tiki, dragonEnemy, true, true)).toBe(46);
  });

  it('Wyrmslayer, Dragonpike and Falchion are effective against Manaketes only', () => {
    const tikiUnit = asManakete(marth(), 'tiki_test').unit;
    for (const id of ['wyrmslayer', 'dragonpike', 'falchion']) {
      expect(isWeaponEffective(byId(id), tikiUnit)).toBe(true);
      expect(isWeaponEffective(byId(id), marth().unit)).toBe(false);
    }
  });

  it('Falchion never loses uses', () => {
    const units = structuredClone(initialChapterData.units);
    const hero = units.find((u) => u.unit.id === 'marth')!;
    const foe = units.find((u) => u.unit.id === 'enemy_pirate_5')!;
    hero.weapon = byId('falchion');
    hero.inventory = [{ itemId: 'falchion', uses: 99 }, ...hero.inventory];
    const forecast = calculateCombatForecast(
      hero.unit, hero.stats, hero.weapon, foe.unit, foe.stats, foe.weapon, 1, defaultTerrainRegistry, 'plains', 'plains',
    );
    const result = {
      forecast,
      events: [{ attackerId: 'marth', defenderId: foe.unit.id, isHit: true, isCrit: false, damageDealt: 5, defenderHpAfter: 10 }],
    } as unknown as CombatResult;
    const after = applyCombatDurability(units, result, new Map(items.map((i) => [i.id, i])));
    expect(after.find((u) => u.unit.id === 'marth')!.inventory[0]).toEqual({ itemId: 'falchion', uses: 99 });
  });
});
