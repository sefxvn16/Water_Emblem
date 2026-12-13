import { describe, expect, it } from 'vitest';
import itemsJson from '../../data/items.json' with { type: 'json' };
import classesJson from '../../data/classes.json' with { type: 'json' };
import { statsWithHeld } from '../../src/core/combat/heldBonus';
import { TRANSFORM_MODE } from '../../src/core/combat/transform';
import { isWeaponUsable } from '../../src/core/class/classRules';
import type { GridUnit } from '../../src/core/grid/types';
import type { ItemDefinition } from '../../src/core/combat/types';

const items = itemsJson.items as ItemDefinition[];
const byId = (id: string) => items.find((item) => item.id === id)!;
const base = { hp: 30, maxHp: 30, str: 6, mag: 4, skill: 5, spd: 5, lck: 8, def: 25, res: 28, mov: 6 };

describe('FE12 Dragonstones (PLAN 224)', () => {
  it('has the five FE12 stones with their Mt/Hit/uses', () => {
    expect(['firestone', 'icestone', 'wyvernstone', 'magestone', 'divinestone'].map((id) => [byId(id).might, byId(id).hit, byId(id).maxUses]))
      .toEqual([[15, 85, 30], [15, 85, 30], [15, 85, 30], [15, 85, 30], [18, 100, 30]]);
  });

  it('adds the stone bonus only through combat stats, capping Def/Res at 30', () => {
    const fire = statsWithHeld(base, [], byId('firestone'));
    expect(fire.str).toBe(14);
    expect(fire.def).toBe(30);
    expect(fire.res).toBe(30);
    expect(base.str).toBe(6);
  });

  it('never lowers Def/Res that are already above 30', () => {
    const high = statsWithHeld({ ...base, def: 33 }, [], byId('icestone'));
    expect(high.def).toBe(33);
  });

  it('a Manakete fights with stones and the turn-based transform is off', () => {
    const manakete = (classesJson.classes as { id: string; usableWeapons: string[] }[]).find((c) => c.id === 'manakete')!;
    expect(manakete.usableWeapons).toEqual(['tome']);
    expect(TRANSFORM_MODE).toBe('stone');
  });

  it('only a Manakete can use a stone, and a Manakete cannot use another tome', () => {
    const tiki = { classId: 'manakete', weaponRanks: {} } as unknown as GridUnit;
    const mage = { classId: 'mage_m', weaponRanks: { tome: 'E' } } as unknown as GridUnit;
    expect(isWeaponUsable(tiki, byId('firestone'))).toBe(true);
    expect(isWeaponUsable(mage, byId('firestone'))).toBe(false);
    expect(isWeaponUsable(tiki, byId('dragon_breath'))).toBe(false);
  });
});
