// PLAN item 221: fixed-size unit details panel with Stats / Skills / Supports tabs.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { inspectorScale, INSPECTOR_HEIGHT, INSPECTOR_WIDTH } from '../../src/ui/inspectorScale';
import { listSupports } from '../../src/ui/supportList';
import { SkillsTab, SupportsTab, InspectorTabStrip } from '../../src/ui/UnitInspectorTabs';
import { FACTION_TONES } from '../../src/core/grid/factionTones';
import type { GridUnit } from '../../src/core/grid/types';

const gu = (id: string, x: number, patch: Partial<GridUnit> = {}): GridUnit =>
  ({ id, name: id.toUpperCase(), faction: 'player', position: { x, y: 0 }, ...patch } as unknown as GridUnit);

describe('PLAN item 221: fixed-size unit panel', () => {
  // Owner pick T2: Stats / Gear & Skills / Supports.
  it('keeps one design size and only scales down, evenly', () => {
    expect([INSPECTOR_WIDTH, INSPECTOR_HEIGHT]).toEqual([780, 340]);
    expect(inspectorScale(1440, 900)).toBe(1);
    expect(inspectorScale(844, 390)).toBe(1);
    expect(inspectorScale(667, 375)).toBeCloseTo(0.835, 2);
    expect(inspectorScale(568, 320)).toBeLessThan(0.73);
  });

  it('lists support partners with rank, points, range and bonus from supports.json', () => {
    const marth = gu('marth', 0, { supportPoints: { caeda: 8 } });
    const caeda = gu('caeda', 2);
    const [row] = listSupports(marth, [marth, caeda]);
    expect(row).toMatchObject({ partnerId: 'caeda', partnerName: 'CAEDA', rank: 'B', points: 8, nextAt: 13, inRange: true });
    expect(row?.bonus).toEqual({ hit: 10, avoid: 10, crit: 0 });
    const far = listSupports(gu('marth', 0), [gu('caeda', 9)])[0];
    expect(far).toMatchObject({ rank: '—', points: 4, nextAt: 5, inRange: false, bonus: null });
    const absent = listSupports(gu('marth', 0), [])[0];
    expect(absent?.inRange).toBeNull();
    expect(absent?.partnerName).toBe('Caeda');
  });

  it('renders tabs as tab elements, not buttons, and the Skills and Supports bodies', () => {
    const tone = FACTION_TONES.player;
    const strip = renderToString(React.createElement(InspectorTabStrip, { active: 'gear', onPick: () => {}, tone }));
    expect(strip).not.toContain('<button');
    expect((strip.match(/role="tab"/g) ?? []).length).toBe(3);
    expect(strip).toContain('aria-selected="true"');
    expect(strip).toMatch(/>Stats<.*>Gear<.*>Supports</); // "Gear &amp; Skills" while skills were on (PLAN 224)
    const skills = renderToString(React.createElement(SkillsTab, { skills: [{ id: 's', name: 'Sol', description: 'Heals.' }], tone }));
    expect(skills).toContain('Sol');
    expect(skills).toContain('Heals.');
    const supports = renderToString(React.createElement(SupportsTab, {
      rows: listSupports(gu('marth', 0, { supportPoints: { caeda: 13 } }), [gu('caeda', 1)]),
      tone,
    }));
    expect(supports).toContain('>A<');
    expect(supports).toContain('Crit +5');
  });

  it('never shows how-to lines such as hold or tap hints', () => {
    const tone = FACTION_TONES.player;
    const html = renderToString(React.createElement(InspectorTabStrip, { active: 'stats', onPick: () => {}, tone }))
      + renderToString(React.createElement(SupportsTab, { rows: [], tone }));
    expect(html.toLowerCase()).not.toMatch(/hold|tap to|giữ|chạm/);
  });
  // Owner, 2026-12-13: stats columns equal, button corners the same.
  it('splits Combat, Attributes and Vitals into three equal columns and rounds every button alike', () => {
    const src = readFileSync('src/ui/UnitInspectorWindow.tsx', 'utf8');
    const stats = src.slice(src.indexOf('inspector-panel-stats'), src.indexOf('inspector-panel-gear'));
    expect(stats).toContain("gridTemplateColumns: 'repeat(3, minmax(0, 1fr))'");
    expect(stats).not.toMatch(/flex: 1\.\d/);
    for (const id of ['inspector-col-combat', 'inspector-col-attributes', 'inspector-box-vitals']) {
      expect(stats).toContain(`data-testid="${id}" style={{ minWidth: 0 }}`);
    }
    const close = src.slice(src.indexOf('aria-label="Close unit details"'), src.indexOf('</button>'));
    expect(close).toContain('borderRadius: DS_RADII.medium');
    const strip = renderToString(React.createElement(InspectorTabStrip, { active: 'stats', onPick: () => {}, tone: FACTION_TONES.player }));
    const radii = [...strip.matchAll(/border-radius:(\d+)px/g)].map((m) => m[1]);
    expect(radii.length).toBe(3);
    expect(new Set(radii)).toEqual(new Set(['6']));
  });
});
