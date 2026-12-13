import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ForecastWeaponRow } from '../../src/ui/ForecastWeaponRow';
import itemsJson from '../../data/items.json';
import type { ItemDefinition } from '../../src/core/combat/types';
import type { UsableWeapon } from '../../src/core/combat/equip';
import type { GridUnit } from '../../src/core/grid/types';

const ITEMS = itemsJson.items as unknown as ItemDefinition[];
const unit = { id: 'u', name: 'U', classId: 'lord', faction: 'player', position: { x: 0, y: 0 } } as unknown as GridUnit;
const weapon = (id: string, equipped: boolean): UsableWeapon => {
  const definition = ITEMS.find((item) => item.id === id)!;
  return { itemId: id, definition, uses: definition.maxUses, equipped };
};

describe('PLAN item 219: weapon row under the forecast', () => {
  it('shows one icon button per usable weapon with its might as the small number', () => {
    const iron = weapon('iron_sword', true);
    const steel = weapon('steel_sword', false);
    const html = renderToString(React.createElement(ForecastWeaponRow, {
      unit, weapons: [iron, steel], selectedItemId: 'iron_sword', onPick: () => {},
    }));
    expect(html).toContain('data-testid="forecast-weapon-iron_sword"');
    expect(html).toContain('data-testid="forecast-weapon-steel_sword"');
    expect(html).toContain(`>${iron.definition.might}</span>`);
    expect(html).toContain(`>${steel.definition.might}</span>`);
    expect(html).toMatch(/aria-pressed="true"[^>]*data-testid="forecast-weapon-iron_sword"/);
    expect(html).toMatch(/aria-pressed="false"[^>]*data-testid="forecast-weapon-steel_sword"/);
  });

  it('names each weapon like the old picker row, so recorded replays still find it', () => {
    const iron = weapon('iron_sword', true);
    const html = renderToString(React.createElement(ForecastWeaponRow, { unit, weapons: [iron], selectedItemId: null, onPick: () => {} }));
    expect(html).toContain(`aria-label="Iron Sword Rng 1 · ${iron.uses}/${iron.definition.maxUses}"`);
  });

  it('shows nothing when no weapon can hit the target', () => {
    const html = renderToString(React.createElement(ForecastWeaponRow, { unit, weapons: [], selectedItemId: null, onPick: () => {} }));
    expect(html).toBe('');
  });
});
