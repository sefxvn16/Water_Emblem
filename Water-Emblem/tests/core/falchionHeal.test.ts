import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { chapter01Data } from '../../src/core/data/chapterData';
import { getSelfHealItems, isWielder, useVulnerary } from '../../src/core/class/classRules';
import { getUsableWeapons } from '../../src/core/combat/equip';
import { ActionMenuWindow, type PendingActions } from '../../src/ui/ActionMenuWindow';
import type { ItemDefinition } from '../../src/core/combat/types';
import itemsJson from '../../data/items.json';

const items = itemsJson.items as ItemDefinition[];
const itemById = new Map(items.map((item) => [item.id, item]));
const byId = (id: string) => itemById.get(id)!;
const unitById = (id: string) => structuredClone(chapter01Data.units.find(({ unit }) => unit.id === id)!);
const hurtMarth = () => {
  const marth = unitById('marth');
  marth.inventory = [{ itemId: 'falchion', uses: 99 }, ...marth.inventory];
  marth.stats = { ...marth.stats, hp: Math.max(1, marth.stats.maxHp - 15) };
  return marth;
};

describe('FE12 Falchion and personal weapons (PLAN 242)', () => {
  it('Falchion heals 10 HP when used and keeps its uses', () => {
    const marth = hurtMarth();
    const before = marth.stats.hp;
    const after = useVulnerary(marth, byId('falchion'))!;
    expect(after.stats.hp).toBe(Math.min(marth.stats.maxHp, before + 10));
    expect(after.inventory.find((item) => item.itemId === 'falchion')).toEqual({ itemId: 'falchion', uses: 99 });
    const full = { ...after, stats: { ...after.stats, hp: after.stats.maxHp } };
    expect(useVulnerary(full, byId('falchion'))).toBeNull();
  });

  it('only Marth can wield or heal with Falchion and Rapier', () => {
    const cain = unitById('cain');
    cain.inventory = [{ itemId: 'falchion', uses: 99 }, { itemId: 'rapier', uses: 28 }, ...cain.inventory];
    cain.stats = { ...cain.stats, hp: 1 };
    expect(isWielder(cain.unit, byId('falchion'))).toBe(false);
    expect(isWielder(cain.unit, byId('rapier'))).toBe(false);
    const cainWeapons = getUsableWeapons(cain, itemById).map(({ itemId }) => itemId);
    expect(cainWeapons).not.toContain('falchion');
    expect(cainWeapons).not.toContain('rapier');
    expect(cainWeapons.length).toBeGreaterThan(0);
    expect(useVulnerary(cain, byId('falchion'))).toBeNull();
    const marth = hurtMarth();
    expect(getUsableWeapons(marth, itemById).map(({ itemId }) => itemId)).toEqual(expect.arrayContaining(['falchion', 'rapier']));
  });

  it('the command list offers one Use row per healing item the unit carries', () => {
    const marth = hurtMarth();
    const heals = getSelfHealItems(marth, itemById).map((item) => ({ itemId: item.id, name: item.name }));
    expect(heals.map(({ itemId }) => itemId)).toEqual(['falchion', 'vulnerary']);
    const actions: PendingActions = {
      unitName: 'Marth', canSeize: false, talkTargetName: null, canUseVulnerary: true, healItems: heals,
      promotions: [], villageName: null, hasAttackTargets: false, equipOptions: [], canTrade: false,
      canCancelMove: true, canStorage: false, staffOptions: [], canShop: false, canOpenChest: false,
      canOpenDoor: false, canArena: false, canEscape: false, canTransform: false, danceTargetName: null,
      imitateTargetName: null,
    };
    const noop = () => {};
    const html = renderToStaticMarkup(React.createElement(ActionMenuWindow, {
      anchorTile: null, mountLabel: null, actions,
      onToggleMount: noop, onAttack: noop, onEquip: noop, onTrade: noop, onStorage: noop, onStaff: noop,
      onShop: noop, onOpenChest: noop, onOpenDoor: noop, onArena: noop, onSeize: noop, onEscape: noop,
      onTransform: noop, onDance: noop, onImitate: noop, onTalk: noop, onUseVulnerary: noop, onPromote: noop,
      onVisitVillage: noop, onWait: noop, onCancelMove: noop,
    }));
    expect(html).toContain('Use Falchion');
    expect(html).toContain('Use Vulnerary');
  });
});
