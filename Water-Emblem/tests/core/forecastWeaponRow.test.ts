import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ForecastWeaponRow } from '../../src/ui/ForecastWeaponRow';
import itemsJson from '../../data/items.json';
import type { ItemDefinition } from '../../src/core/combat/types';
import type { UsableWeapon } from '../../src/core/combat/equip';

const ITEMS = itemsJson.items as unknown as ItemDefinition[];
const weapon = (id: string, equipped: boolean): UsableWeapon => {
  const definition = ITEMS.find((item) => item.id === id)!;
  return { itemId: id, definition, uses: definition.maxUses, equipped };
};

describe('PLAN item 219: weapon row under the forecast', () => {
  it('shows one icon button per usable weapon with its might as the small number', () => {
    const iron = weapon('iron_sword', true);
    const steel = weapon('steel_sword', false);
    const html = renderToString(React.createElement(ForecastWeaponRow, {
      weapons: [iron, steel], selectedItemId: 'iron_sword', onPick: () => {},
    }));
    expect(html).toContain('data-testid="forecast-weapon-iron_sword"');
    expect(html).toContain('data-testid="forecast-weapon-steel_sword"');
    expect(html).toContain(`>${iron.definition.might}</span>`);
    expect(html).toContain(`>${steel.definition.might}</span>`);
    expect(html).toMatch(/aria-checked="true"[^>]*data-testid="forecast-weapon-iron_sword"/);
    expect(html).toMatch(/aria-checked="false"[^>]*data-testid="forecast-weapon-steel_sword"/);
  });

  it('shows nothing when no weapon can hit the target', () => {
    const html = renderToString(React.createElement(ForecastWeaponRow, { weapons: [], selectedItemId: null, onPick: () => {} }));
    expect(html).toBe('');
  });
});
