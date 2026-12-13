import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { CompactForecastWindow, triangleEdge } from '../../src/ui/CompactForecastWindow';
import { ForecastWeaponRow } from '../../src/ui/ForecastWeaponRow';
import itemsJson from '../../data/items.json';
import type { CombatForecast, CombatSideForecast, ItemDefinition } from '../../src/core/combat/types';
import type { ExtendedUnitState } from '../../src/core/data/chapterData';
import type { GridUnit } from '../../src/core/grid/types';

const ITEMS = itemsJson.items as unknown as ItemDefinition[];
const item = (id: string) => ITEMS.find((entry) => entry.id === id)!;

const unit = (id: string, hp: number): ExtendedUnitState => ({
  unit: { id, name: id, classId: 'lord', faction: id === 'a' ? 'player' : 'enemy', position: { x: 0, y: 0 } },
  stats: { hp, maxHp: hp, str: 5, mag: 0, skl: 5, spd: 5, lck: 5, def: 3, res: 0, mov: 5 },
  inventory: [],
  level: 1,
} as unknown as ExtendedUnitState);

const side = (u: ExtendedUnitState, patch: Partial<CombatSideForecast>): CombatSideForecast => ({
  unit: u.unit, stats: u.stats, damage: 0, hitRate: 80, critRate: 0, attackSpeed: 5, attackCount: 1, canCounter: true, ...patch,
} as CombatSideForecast);

const render = (f: CombatForecast, a: ExtendedUnitState, d: ExtendedUnitState) =>
  renderToString(React.createElement(CompactForecastWindow, { forecast: f, attacker: a, defender: d, onConfirm: () => {}, onCancel: () => {} }));

describe('PLAN item 220: quick-read marks on the forecast', () => {
  it('reads the weapon triangle as up, down or nothing', () => {
    expect(triangleEdge(item('iron_sword'), item('iron_axe'))).toBe(1);
    expect(triangleEdge(item('iron_axe'), item('iron_sword'))).toBe(-1);
    expect(triangleEdge(item('iron_sword'), item('iron_sword'))).toBe(0);
    expect(triangleEdge(item('iron_sword'), undefined)).toBe(0);
  });

  it('shows an up arrow on the side with the advantage and a down arrow on the other', () => {
    const a = unit('a', 20);
    const d = unit('d', 20);
    const html = render({ attacker: side(a, { weapon: item('iron_sword'), damage: 5 }), defender: side(d, { weapon: item('iron_axe'), damage: 4 }), distance: 1 }, a, d);
    expect(html).toContain('data-testid="forecast-edge-up"');
    expect(html).toContain('data-testid="forecast-edge-down"');
    expect(html.indexOf('forecast-edge-up')).toBeLessThan(html.indexOf('forecast-edge-down'));
  });

  it('tags a kill with KO and a foe that cannot strike back with No counter', () => {
    const a = unit('a', 20);
    const d = unit('d', 10);
    const ko = render({ attacker: side(a, { damage: 6, attackCount: 2 }), defender: side(d, { damage: 4 }), distance: 1 }, a, d);
    expect(ko).toContain('data-testid="forecast-ko"');
    expect(ko).not.toContain('data-testid="forecast-no-counter"');
    const noCounter = render({ attacker: side(a, { damage: 3 }), defender: side(d, { damage: 4, canCounter: false }), distance: 2 }, a, d);
    expect(noCounter).toContain('data-testid="forecast-no-counter"');
    expect(noCounter).not.toContain('data-testid="forecast-ko"');
  });

  it('marks a weapon with 3 uses or fewer left', () => {
    const grid = { id: 'u', name: 'U', classId: 'lord', faction: 'player', position: { x: 0, y: 0 } } as unknown as GridUnit;
    const iron = item('iron_sword');
    const html = renderToString(React.createElement(ForecastWeaponRow, {
      unit: grid,
      weapons: [{ itemId: 'iron_sword', definition: iron, uses: 2, equipped: true }, { itemId: 'iron_lance', definition: item('iron_lance'), uses: 30, equipped: false }],
      selectedItemId: 'iron_sword',
      onPick: () => {},
    }));
    expect(html.match(/data-testid="weapon-low-uses"/g)?.length).toBe(1);
  });
});
