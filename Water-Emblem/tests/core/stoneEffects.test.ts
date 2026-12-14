import { describe, expect, it } from 'vitest';
import itemsJson from '../../data/items.json' with { type: 'json' };
import terrainsJson from '../../data/terrains.json' with { type: 'json' };
import { calculateCombatSide, isWeaponEffective } from '../../src/core/combat/calculator';
import { defaultTerrainRegistry } from '../../src/core/grid/terrain';
import type { GridUnit } from '../../src/core/grid/types';
import type { ItemDefinition, UnitCombatStats } from '../../src/core/combat/types';

const items = itemsJson.items as ItemDefinition[];
const byId = (id: string) => items.find((item) => item.id === id)!;
const stats: UnitCombatStats = { hp: 30, maxHp: 30, str: 10, mag: 10, skill: 10, spd: 10, lck: 5, def: 5, res: 5, mov: 5 } as UnitCombatStats;
const unit = (id: string, classId: string, faction: string, x: number): GridUnit =>
  ({ id, classId, faction, moveType: 'foot', position: { x, y: 0 }, weaponRanks: { tome: 'E', sword: 'E' } }) as unknown as GridUnit;

const side = (a: GridUnit, w: ItemDefinition, d: GridUnit, dw: ItemDefinition | undefined) =>
  calculateCombatSide(a, stats, w, d, stats, dw, 1, defaultTerrainRegistry, 'plains', 'plains');

describe('FE12 stones and terrain (owner request 2026-12-14)', () => {
  const mage = unit('m', 'mage_m', 'enemy', 0);
  const tiki = unit('t', 'manakete', 'player', 1);

  it('a Magestone holder takes no damage from magic, but physical hits still land', () => {
    expect(side(mage, { ...byId('iron_sword'), id: 'test_fire', isMagic: true }, tiki, byId('magestone')).damage).toBe(0);
    const fighter = unit('f', 'mercenary', 'enemy', 0);
    expect(side(fighter, byId('iron_sword'), tiki, byId('magestone')).damage).toBeGreaterThan(0);
  });

  it('the Divinestone is effective against Manaketes only', () => {
    expect(isWeaponEffective(byId('divinestone'), tiki)).toBe(true);
    expect(isWeaponEffective(byId('divinestone'), mage)).toBe(false);
  });

  it('desert gives no avoid in FE12', () => {
    const sand = (terrainsJson.terrains as { id: string; avoidBonus: number }[]).find((t) => t.id === 'sand')!;
    expect(sand.avoidBonus).toBe(0);
  });
});
