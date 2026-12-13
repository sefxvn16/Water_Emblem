import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { CompactForecastWindow, forecastHpAfter } from '../../src/ui/CompactForecastWindow';
import type { CombatForecast, CombatSideForecast } from '../../src/core/combat/types';
import type { ExtendedUnitState } from '../../src/core/data/chapterData';

const unit = (id: string, name: string, hp: number, maxHp: number): ExtendedUnitState => ({
  unit: { id, name, classId: 'lord', faction: id === 'a' ? 'player' : 'enemy', position: { x: 0, y: 0 } },
  stats: { hp, maxHp, str: 5, mag: 0, skl: 5, spd: 5, lck: 5, def: 3, res: 0, mov: 5 },
  inventory: [],
  level: 1,
} as unknown as ExtendedUnitState);

const side = (u: ExtendedUnitState, patch: Partial<CombatSideForecast>): CombatSideForecast => ({
  unit: u.unit, stats: u.stats, damage: 0, hitRate: 0, critRate: 0, attackSpeed: 5, attackCount: 1, canCounter: true, ...patch,
} as CombatSideForecast);

describe('PLAN item 220: compact combat forecast (F1)', () => {
  const a = unit('a', 'Ally', 24, 24);
  const d = unit('d', 'Foe', 22, 22);

  it('works out HP after both strikes, with no counter once the defender falls', () => {
    const f: CombatForecast = { attacker: side(a, { damage: 7, attackCount: 2 }), defender: side(d, { damage: 5 }), distance: 1 };
    expect(forecastHpAfter(f, 24, 22)).toEqual({ attackerAfter: 19, defenderAfter: 8, counters: true });
    const kill: CombatForecast = { attacker: side(a, { damage: 12, attackCount: 2 }), defender: side(d, { damage: 5 }), distance: 1 };
    expect(forecastHpAfter(kill, 24, 22)).toEqual({ attackerAfter: 24, defenderAfter: 0, counters: false });
  });

  it('shows both sides in one strip with Dmg ×hits, Hit and Crit, and the Attack and Cancel buttons', () => {
    const f: CombatForecast = {
      attacker: side(a, { damage: 7, attackCount: 2, hitRate: 82, critRate: 4 }),
      defender: side(d, { damage: 5, hitRate: 61, critRate: 0 }),
      distance: 1,
    };
    const html = renderToString(React.createElement(CompactForecastWindow, { forecast: f, attacker: a, defender: d, onConfirm: () => {}, onCancel: () => {} }));
    expect(html).toContain('data-testid="forecast-window"');
    expect(html).toContain('COMBAT FORECAST');
    expect(html).toContain('HP: 24 → ');
    expect(html).toContain('HP: 22 → ');
    expect(html).toContain('>82%<');
    expect(html).toContain(' ×2');
    expect(html).toContain('aria-label="⚔️ Attack!"');
    expect(html).toContain('aria-label="Cancel"');
  });
});
