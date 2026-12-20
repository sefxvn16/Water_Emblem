import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { chapter01Data } from '../../src/core/data/chapterData';
import type { ExtendedUnitState } from '../../src/core/data/chapterData';
import { applyRepairUse, getRepairableItems, getStaffTargets, getUsableStaves } from '../../src/core/combat/staff';
import { SeededRNG } from '../../src/core/combat/rng';
import { WeaponPickerWindow } from '../../src/ui/WeaponPickerWindow';
import type { ItemDefinition } from '../../src/core/combat/types';
import itemsJson from '../../data/items.json';

const items = itemsJson.items as ItemDefinition[];
const itemById = new Map(items.map((item) => [item.id, item]));
const base = (id: string) => structuredClone(chapter01Data.units.find(({ unit }) => unit.id === id)!);

/** A staff user standing at (5,5) with the given id, next to Cain at (6,5). */
function board(userId: string): ExtendedUnitState[] {
  const healer = base('marth');
  healer.unit = { ...healer.unit, id: userId, classId: 'sister', weaponRanks: { staff: 'E' }, position: { x: 5, y: 5 } };
  healer.inventory = [{ itemId: 'hammerne', uses: 3 }];
  healer.weapon = itemById.get('hammerne');
  const cain = base('cain');
  cain.unit = { ...cain.unit, position: { x: 6, y: 5 } };
  cain.inventory = [{ itemId: 'iron_lance', uses: 4 }, { itemId: 'iron_lance', uses: itemById.get('iron_lance')!.maxUses }, { itemId: 'vulnerary', uses: 1 }];
  return [healer, cain];
}

describe('FE12 Hammerne (PLAN 244)', () => {
  it('only Lena and Malliesia can use Hammerne', () => {
    const [lena] = board('lena');
    expect(getUsableStaves(lena!, itemById).map(({ id }) => id)).toEqual(['hammerne']);
    const [other] = board('maria');
    expect(getUsableStaves(other!, itemById)).toEqual([]);
    expect(itemById.get('hammerne')).toMatchObject({ type: 'staff', requiredRank: 'E', maxUses: 3, minRange: 1, maxRange: 1 });
  });

  it('targets an adjacent ally with a worn weapon and lists only items that can be repaired', () => {
    const units = board('lena');
    const [lena, cain] = units;
    expect(getStaffTargets(units, lena!, itemById.get('hammerne')!, lena!.unit.position).map(({ unit }) => unit.id)).toEqual(['cain']);
    expect(getRepairableItems(cain!, itemById).map(({ index }) => index)).toEqual([0]);
    const stoneHolder = { ...cain!, inventory: [{ itemId: 'falchion', uses: 99 }, { itemId: 'firestone', uses: 3 }] };
    expect(getRepairableItems(stoneHolder, itemById)).toEqual([]);
  });

  it('restores the chosen item to full uses and spends one use of Hammerne', () => {
    const units = board('lena');
    const result = applyRepairUse(units, 'lena', 'cain', 'hammerne', 0, itemById, new SeededRNG(1))!;
    const cain = result.units.find(({ unit }) => unit.id === 'cain')!;
    const lena = result.units.find(({ unit }) => unit.id === 'lena')!;
    expect(cain.inventory[0]).toEqual({ itemId: 'iron_lance', uses: itemById.get('iron_lance')!.maxUses });
    expect(lena.inventory[0]).toEqual({ itemId: 'hammerne', uses: 2 });
    expect(applyRepairUse(units, 'lena', 'cain', 'hammerne', 2, itemById, new SeededRNG(1))).toBeNull();
  });

  it('the repair list shows each worn item with its uses', () => {
    const [, cain] = board('lena');
    const rows = getRepairableItems(cain!, itemById).map(({ index, definition, uses }) => ({
      itemId: definition.id, definition, uses, equipped: false, pickId: String(index),
    }));
    const html = renderToStaticMarkup(React.createElement(WeaponPickerWindow, {
      anchorTile: null, unit: cain!.unit, weapons: rows, onPick: () => {}, onCancel: () => {},
    }));
    expect(html).toContain('weapon-pick-0');
    expect(html).toContain(`4/${itemById.get('iron_lance')!.maxUses}`);
  });
});
