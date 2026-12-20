import { describe, expect, it } from 'vitest';
import { chapter01Data } from '../../src/core/data/chapterData';
import { changeMountedState, getClassDefinition, promoteWithMasterSeal } from '../../src/core/class/classRules';
import { getSelfUseItems, useHealingItem } from '../../src/core/turn/playerActions';
import type { ItemDefinition } from '../../src/core/combat/types';
import itemsJson from '../../data/items.json';

const items = itemsJson.items as ItemDefinition[];
const itemById = new Map(items.map((item) => [item.id, item]));
const unitById = (id: string) => structuredClone(chapter01Data.units.find(({ unit }) => unit.id === id)!);
const BOOSTS: Record<string, Record<string, number>> = {
  energy_drop: { str: 2 }, spirit_dust: { mag: 2 }, secret_book: { skill: 2 }, speedwings: { spd: 2 },
  goddess_icon: { lck: 2 }, dracoshield: { def: 2 }, talisman: { res: 2 }, seraph_robe: { hp: 7 }, boots: { mov: 2 },
};

describe('FE12 stat boosters (PLAN 243)', () => {
  it('the nine FE12 boosters exist with their FE12 amounts and one use', () => {
    for (const [id, boost] of Object.entries(BOOSTS)) {
      const item = itemById.get(id)!;
      expect(item, id).toBeDefined();
      expect(item.statBoost).toEqual(boost);
      expect(item.maxUses).toBe(1);
      expect(item.itemRole).toBe('statBooster');
    }
  });

  it('a booster raises its stat once and is used up; Seraph Robe raises max and current HP', () => {
    const cain = unitById('cain');
    cain.inventory = [...cain.inventory, { itemId: 'energy_drop', uses: 1 }, { itemId: 'seraph_robe', uses: 1 }];
    const str = cain.stats.str;
    const afterDrop = useHealingItem([cain], 'cain', itemById.get('energy_drop')!)!;
    expect(afterDrop.changed.stats.str).toBe(str + 2);
    expect(afterDrop.changed.inventory.some((held) => held.itemId === 'energy_drop')).toBe(false);
    const { hp, maxHp } = afterDrop.changed.stats;
    const afterRobe = useHealingItem(afterDrop.units, 'cain', itemById.get('seraph_robe')!)!;
    expect(afterRobe.changed.stats.maxHp).toBe(maxHp + 7);
    expect(afterRobe.changed.stats.hp).toBe(hp + 7);
  });

  it('a booster never raises a stat past its cap and cannot be used when nothing would change', () => {
    const cain = unitById('cain');
    cain.inventory = [...cain.inventory, { itemId: 'dracoshield', uses: 1 }];
    cain.stats.def = 29;
    const capped = useHealingItem([cain], 'cain', itemById.get('dracoshield')!)!;
    expect(capped.changed.stats.def).toBe(30);
    const full = unitById('cain');
    full.inventory = [...full.inventory, { itemId: 'dracoshield', uses: 1 }];
    full.stats.def = 30;
    expect(useHealingItem([full], 'cain', itemById.get('dracoshield')!)).toBeNull();
    expect(getSelfUseItems(full, itemById).map(({ id }) => id)).not.toContain('dracoshield');
  });

  it('Boots add 2 Mov that stays through promotion and dismounting', () => {
    const cain = unitById('cain');
    cain.inventory = [...cain.inventory, { itemId: 'boots', uses: 1 }, { itemId: 'master_seal', uses: 1 }];
    const mov = cain.unit.mov;
    const booted = useHealingItem([cain], 'cain', itemById.get('boots')!)!.changed;
    expect(booted.unit.mov).toBe(mov + 2);
    expect(booted.unit.movBonus).toBe(2);
    const dismounted = changeMountedState(booted, false)!;
    expect(dismounted.unit.mov).toBe(getClassDefinition(dismounted.unit.classId)!.baseMov + 2);
    const promoted = promoteWithMasterSeal({ ...booted, level: 10 }, 'cataphract');
    expect(promoted).not.toBeNull();
    expect(promoted!.unit.movBonus).toBe(2);
    expect(promoted!.unit.mov).toBe(getClassDefinition('cataphract')!.baseMov + 2);
  });
});
