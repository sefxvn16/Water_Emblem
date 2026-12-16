import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { BoardView } from '../../src/core/grid/boardView';
import { resolveBattleSprite } from '../../src/data/fe3Sprites';
import { Grid2D } from '../../src/renderer/Grid2D';
import { BATTLE_FRAME_MS, buildBattleTimeline } from '../../src/ui/battleTimeline';
import type { CombatPopupData } from '../../src/ui/combatPopupData';

describe('Map unit icon styling and battle animation pace (PLAN 240)', () => {
  it('renders map unit icons without background or border frame', () => {
    const board: BoardView = {
      width: 1,
      height: 1,
      tiles: [[{
        x: 0,
        y: 0,
        key: '0,0',
        terrainId: 'plains',
        elevation: 0,
        unitId: 'marth',
        overlay: {
          reachable: false,
          danger: false,
          attackTarget: false,
          selected: false,
          inspected: false,
        },
      }]],
    };

    const html = renderToStaticMarkup(
      React.createElement(Grid2D, {
        board,
        getUnitDisplay: (id) => (id === 'marth' ? {
          name: 'Marth',
          hp: 18,
          maxHp: 18,
          faction: 'player',
          hasActed: false,
          mapSpriteUrl: '/sprites/map/Ma_fe03_lord_playable.gif',
        } : undefined),
        onTileClick: () => undefined,
        onTileHover: () => undefined,
      }),
    );

    expect(html).toContain('data-testid="unit-icon-frame"');
    expect(html).toContain('background-color:transparent');
    expect(html).toContain('border:none');
    expect(html).toContain('box-shadow:none');
    expect(html).toContain('/sprites/map/Ma_fe03_lord_playable.gif');
    expect(html).toContain('18/18');
  });

  it('paces battle timeline slowly enough to display full attack and crit sequences', () => {
    const entry: CombatPopupData = {
      id: 42,
      attackerFaction: 'player',
      distance: 1,
      terrainId: 'plains',
      sides: [
        {
          unitId: 'enemy_pirate_1',
          classId: 'pirate',
          name: 'Pirate',
          faction: 'enemy',
          className: 'Pirate',
          weaponName: 'Iron Axe',
          weaponId: 'iron_axe',
          weaponType: 'axe',
          level: 1,
          maxHp: 20,
          hpBefore: 20,
          hpAfter: 0,
          hitRate: 60,
          damage: 6,
          critRate: 10,
          defense: 3,
          strikes: ['Critical 6'],
          defeated: true,
        },
        {
          unitId: 'marth',
          classId: 'lord',
          name: 'Marth',
          faction: 'player',
          className: 'Lord',
          weaponName: 'Rapier',
          weaponId: 'rapier',
          weaponType: 'sword',
          level: 1,
          maxHp: 18,
          hpBefore: 18,
          hpAfter: 12,
          hitRate: 95,
          damage: 10,
          critRate: 12,
          defense: 7,
          strikes: ['Hit 10', 'Hit 10'],
          defeated: false,
        },
      ],
      events: [
        { attackerId: 'marth', defenderId: 'enemy_pirate_1', isHit: true, isCrit: false, damageDealt: 10, defenderHpAfter: 10 },
        { attackerId: 'enemy_pirate_1', defenderId: 'marth', isHit: true, isCrit: true, damageDealt: 6, defenderHpAfter: 12 },
        { attackerId: 'marth', defenderId: 'enemy_pirate_1', isHit: true, isCrit: false, damageDealt: 10, defenderHpAfter: 0 },
      ],
    };

    const steps = buildBattleTimeline(entry);
    const intro = steps.find((s) => s.phase === 'intro');
    const approach = steps.find((s) => s.phase === 'approach');
    const normalStrike = steps.find((s) => s.phase === 'strike' && s.activeSide === 'right' && s.effect?.kind === 'hit');
    const critStrike = steps.find((s) => s.phase === 'strike' && s.activeSide === 'left' && s.effect?.kind === 'crit');
    const retreat = steps.find((s) => s.phase === 'retreat');
    const defeat = steps.find((s) => s.phase === 'defeat');
    const outro = steps.find((s) => s.phase === 'outro');

    const marthSheet = resolveBattleSprite('lord', 'marth');
    expect(marthSheet).toBeDefined();
    expect(BATTLE_FRAME_MS).toBeGreaterThanOrEqual(100);
    expect(intro?.durationMs).toBeGreaterThanOrEqual(500);
    expect(approach?.durationMs).toBeGreaterThanOrEqual(560);
    expect(retreat?.durationMs).toBeGreaterThanOrEqual(500);
    expect(defeat?.durationMs).toBeGreaterThanOrEqual(780);
    expect(outro?.durationMs).toBeGreaterThanOrEqual(650);
    expect(normalStrike?.durationMs).toBeGreaterThanOrEqual(760);
    expect(normalStrike?.durationMs).toBeGreaterThanOrEqual((marthSheet?.sequences.attack.length ?? 0) * BATTLE_FRAME_MS);
    expect(critStrike?.durationMs).toBeGreaterThanOrEqual(1050);
  });
});
