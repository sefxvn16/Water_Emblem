import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { listSupports, activeSupportTotal } from '../../src/ui/supportList';
import { SupportsTab } from '../../src/ui/UnitInspectorTabs';
import { FACTION_TONES } from '../../src/core/grid/factionTones';
import type { GridUnit } from '../../src/core/grid/types';

const gu = (id: string, x: number, patch: Partial<GridUnit> = {}): GridUnit =>
  ({ id, name: id.toUpperCase(), faction: 'player', position: { x, y: 0 }, ...patch } as unknown as GridUnit);

describe('PLAN item 224: supports show on both partners (one-way relations, FE11/FE12)', () => {
  it('lists a one-way pair on both units', () => {
    // data/supports.json: marth supports jagen, not the other way round.
    const jagenRows = listSupports(gu('jagen', 0), [gu('marth', 1)]);
    const marthRows = listSupports(gu('marth', 1), [gu('jagen', 0)]);
    expect(jagenRows.find((r) => r.partnerId === 'marth')).toMatchObject({ receives: true });
    const onMarth = marthRows.find((r) => r.partnerId === 'jagen');
    expect(onMarth).toMatchObject({ receives: false, bonus: null });
    expect(onMarth?.gives).not.toBeNull();
  });

  it('shows what each side gives for a mutual pair, from each unit’s own points', () => {
    const marth = gu('marth', 0, { supportPoints: { caeda: 8 } });
    const caeda = gu('caeda', 1, { supportPoints: { marth: 13 } });
    const row = listSupports(marth, [marth, caeda]).find((r) => r.partnerId === 'caeda');
    expect(row).toMatchObject({ rank: 'B', receives: true });
    expect(row?.gives).toMatchObject({ rank: 'A', points: 13 });
  });

  it('adds up only the bonuses that are active now (partner in range)', () => {
    const marth = gu('marth', 0, { supportPoints: { caeda: 13, jagen: 0 } });
    const rows = listSupports(marth, [marth, gu('caeda', 2)]);
    expect(activeSupportTotal(rows)).toEqual({ hit: 10, avoid: 10, crit: 5, dodge: 5 });
    expect(activeSupportTotal(listSupports(marth, [marth, gu('caeda', 9)]))).toBeNull();
    const html = renderToString(React.createElement(SupportsTab, { rows, tone: FACTION_TONES.player }));
    expect(html).toContain('Bonus now');
    expect(html).toContain('Dodge +5');
    expect(html).toContain('Gives you');
    expect(html).toContain('You give');
  });
});

describe('support rank bonuses (PLAN 224, FE12 values from data/supports.json)', () => {
  it('lists C, B and A with the values the data declares', async () => {
    const { SUPPORT_RANK_BONUSES } = await import('../../src/ui/supportList');
    const data = (await import('../../data/supports.json')).default as { rankBonuses: Record<string, unknown> };
    expect(SUPPORT_RANK_BONUSES.map((b) => b.rank)).toEqual(['C', 'B', 'A']);
    for (const b of SUPPORT_RANK_BONUSES) expect({ ...data.rankBonuses[b.rank] as object, rank: b.rank }).toEqual(b);
  });
});
