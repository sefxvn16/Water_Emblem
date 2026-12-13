// PLAN item 222: owner's fixes after playing the phone build (2026-12-13).
import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CompactForecastWindow, ForecastAttackButton } from '../../src/ui/CompactForecastWindow';
import { ForecastWeaponRow } from '../../src/ui/ForecastWeaponRow';
import { SkillsTab, SupportsTab } from '../../src/ui/UnitInspectorTabs';
import { GearRow } from '../../src/ui/UnitInspectorParts';
import { listSupports } from '../../src/ui/supportList';
import { terrainBonusText } from '../../src/ui/UnitHoverWindow';
import { cameraScrollFor } from '../../src/app/battleCamera';
import { FACTION_TONES } from '../../src/core/grid/factionTones';
import type { CombatForecast, CombatSideForecast } from '../../src/core/combat/types';
import type { ExtendedUnitState } from '../../src/core/data/chapterData';
import type { GridUnit } from '../../src/core/grid/types';

const tone = FACTION_TONES.player;
const unit = (id: string, name: string): ExtendedUnitState => ({
  unit: { id, name, classId: 'lord', faction: id === 'a' ? 'player' : 'enemy', position: { x: 0, y: 0 } },
  stats: { hp: 20, maxHp: 20, str: 5, mag: 0, skl: 5, spd: 5, lck: 5, def: 3, res: 0, mov: 5 },
  inventory: [],
  level: 1,
} as unknown as ExtendedUnitState);
const side = (u: ExtendedUnitState): CombatSideForecast => ({
  unit: u.unit, stats: u.stats, damage: 5, hitRate: 80, critRate: 0, attackSpeed: 5, attackCount: 1, canCounter: true,
} as CombatSideForecast);

describe('PLAN item 222: owner UI fixes', () => {
  it('special commands show only the command, without a target name', () => {
    const src = readFileSync('src/ui/ActionMenuWindow.tsx', 'utf8');
    expect(src).not.toMatch(/`Talk: |`Visit \(|'Seize Gate'|`Dance: |`Imitate: /);
  });

  it('puts the forecast close button on the right, like every other panel', () => {
    const a = unit('a', 'Ally');
    const d = unit('d', 'Foe');
    const f: CombatForecast = { attacker: side(a), defender: side(d), distance: 1 };
    const html = renderToString(React.createElement(CompactForecastWindow, { forecast: f, attacker: a, defender: d, onConfirm: () => {}, onCancel: () => {}, attackInRow: true }));
    expect(html.indexOf('COMBAT FORECAST')).toBeLessThan(html.indexOf('aria-label="Cancel"'));
    // With attackInRow the Attack button lives beside the weapons instead.
    expect(html).not.toContain('aria-label="⚔️ Attack!"');
  });

  it('places Attack at the end of the weapon row, one bottom group', () => {
    const html = renderToString(React.createElement(ForecastWeaponRow, {
      unit: unit('a', 'Ally').unit as unknown as GridUnit,
      weapons: [],
      selectedItemId: null,
      onPick: () => {},
      trailing: React.createElement(ForecastAttackButton, { onConfirm: () => {} }),
    }));
    expect(html).toContain('data-testid="forecast-bottom-group"');
    expect(html).toContain('aria-label="⚔️ Attack!"');
  });

  it('shows two equal skill slots, the empty one dashed', () => {
    const html = renderToString(React.createElement(SkillsTab, { slots: 2, skills: [{ id: 's', name: 'Sol', description: 'Heals.' }], tone }));
    expect(html).toContain('Sol');
    expect((html.match(/flex:1/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain('border-style:dashed');
  });

  it('gives each weapon or item row its full name and large uses', () => {
    const html = renderToString(React.createElement(GearRow, { entry: { name: 'Vulnerary', uses: 3, icon: '/x.png' }, tone }));
    expect(html).toContain('>Vulnerary<');
    expect(html).toMatch(/font-size:15px;font-weight:700[^>]*>3</);
    const empty = renderToString(React.createElement(GearRow, { tone }));
    expect(empty).toContain('border-style:dashed');
    expect(empty).toContain('>—<');
  });

  it('shows each support partner with an avatar', () => {
    const gu = (id: string, x: number, patch: Partial<GridUnit> = {}): GridUnit =>
      ({ id, name: id.toUpperCase(), faction: 'player', position: { x, y: 0 }, ...patch } as unknown as GridUnit);
    const marth = gu('marth', 0, { supportPoints: { caeda: 8 } });
    const rows = listSupports(marth, [marth, gu('caeda', 1)], () => '/avatars/caeda.png');
    expect(rows[0]?.avatarUrl).toBe('/avatars/caeda.png');
    const html = renderToString(React.createElement(SupportsTab, { rows, tone }));
    expect(html).toContain('src="/avatars/caeda.png"');
  });

  it('stretches the header portrait down to the bottom of the HP bar', () => {
    const src = readFileSync('src/ui/UnitInspectorWindow.tsx', 'utf8');
    expect(src).toMatch(/alignSelf: 'stretch',\s*aspectRatio: '1 \/ 1'/);
  });

  it('moves the camera only when the action would be off screen', () => {
    const view = { scrollLeft: 0, scrollTop: 0, width: 800, height: 400 };
    expect(cameraScrollFor(view, { left: 200, top: 100, right: 248, bottom: 148 }, 48)).toBeNull();
    expect(cameraScrollFor(view, { left: 1500, top: 900, right: 1596, bottom: 948 }, 48)).toEqual({ left: 1148, top: 724 });
    expect(cameraScrollFor(view, { left: 10, top: 10, right: 58, bottom: 58 }, 48)).toEqual({ left: 0, top: 0 });
  });

  it('has no how-to hint lines anywhere in the game screens', () => {
    // Owner rule: never "tap to…", "hold to…", "giữ để…", "chạm để…" lines.
    // The frozen 3D scene (parked) is left out.
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name)) files.push(path);
      }
    };
    walk('src/ui');
    walk('src/app');
    const hint = /['"`>][^'"`<]*\b(tap|click|hold|press)\b[^'"`<]{0,30}\b(to|for)\b|full stats|giữ để|chạm để|nhấn để|bấm để/i;
    const offenders = files.filter((f) => !f.includes('contentAdmin')).filter((f) =>
      readFileSync(f, 'utf8').split('\n').some((line) => !/^\s*(\/\/|\*|\/\*)/.test(line) && hint.test(line)));
    expect(offenders).toEqual([]);
  });

  it("shows on the summary card what the unit's tile gives it", () => {
    expect(terrainBonusText({ defenseBonus: 1, avoidBonus: 20, healPercent: 0 })).toBe('Def +1 · Avo +20%');
    expect(terrainBonusText({ defenseBonus: 3, avoidBonus: 20, healPercent: 20 })).toBe('Def +3 · Avo +20% · Heal 20%');
  });
});
