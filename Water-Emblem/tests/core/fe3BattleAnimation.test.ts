import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import charactersJson from '../../data/characters.json' with { type: 'json' };
import chapter01 from '../../data/chapters/chapter_01_talys.json' with { type: 'json' };
import chapter02 from '../../data/chapters/chapter_02_galder.json' with { type: 'json' };
import chapter03 from '../../data/chapters/chapter_03_devil_mountain.json' with { type: 'json' };
import terrainsJson from '../../data/terrains.json' with { type: 'json' };
import { resolveBattleBackground, resolveBattleSprite, resolveMapSprite } from '../../src/data/fe3Sprites';
import type { UnitFaction } from '../../src/core/grid/types';
import { buildBattleTimeline } from '../../src/ui/battleTimeline';
import { BattleAnimationScreen } from '../../src/ui/BattleAnimationScreen';
import type { CombatPopupData } from '../../src/ui/combatPopupData';

describe('FE3 animated map sprites & battle animation', () => {
  it('maps every Chapter 1-3 class to an existing animated map sprite and battle sprite strip', () => {
    const classByChar = new Map(charactersJson.characters.map((c) => [c.id, c.classId]));
    for (const chapter of [chapter01, chapter02, chapter03]) {
      for (const unit of chapter.units) {
        const classId = ('classId' in unit && typeof unit.classId === 'string' ? unit.classId : undefined)
          ?? classByChar.get(unit.characterId)
          ?? '';
        const faction = unit.faction as UnitFaction;
        const mapUrl = resolveMapSprite(classId, faction);
        expect(mapUrl, `${chapter.id}:${unit.id} (${classId}) map sprite`).toBeDefined();
        if (mapUrl) {
          expect(existsSync(resolve(process.cwd(), 'public', mapUrl.slice(1))), mapUrl).toBe(true);
        }

        const strip = resolveBattleSprite(classId, unit.id);
        expect(strip, `${chapter.id}:${unit.id} (${classId}) battle strip`).toBeDefined();
        if (strip) {
          expect(existsSync(resolve(process.cwd(), 'public', strip.url.slice(1))), strip.url).toBe(true);
          expect(strip.frameCount).toBeGreaterThan(1);
        }
      }
    }

    for (const terrain of terrainsJson.terrains) {
      const bgUrl = resolveBattleBackground(terrain.id);
      expect(existsSync(resolve(process.cwd(), 'public', bgUrl.slice(1))), bgUrl).toBe(true);
    }
  });

  it('builds a sequenced timeline with approach, counterattack, dodge and crit steps', () => {
    const entry: CombatPopupData = {
      id: 7,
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
          hitRate: 62,
          damage: 8,
          critRate: 15,
          defense: 3,
          strikes: ['Critical 8'],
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
          hpAfter: 10,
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
        { attackerId: 'enemy_pirate_1', defenderId: 'marth', isHit: true, isCrit: true, damageDealt: 8, defenderHpAfter: 10 },
        { attackerId: 'marth', defenderId: 'enemy_pirate_1', isHit: false, isCrit: false, damageDealt: 0, defenderHpAfter: 10 },
        { attackerId: 'marth', defenderId: 'enemy_pirate_1', isHit: true, isCrit: false, damageDealt: 10, defenderHpAfter: 0 },
      ],
    };

    const steps = buildBattleTimeline(entry);
    // Player approaches from right (78 -> 44), strikes, then retreats
    const approach = steps.find((s) => s.phase === 'approach' && s.activeSide === 'right');
    expect(approach?.rightX).toBeLessThan(78);
    expect(approach?.rightAnim).toBe('move');

    // Enemy counterattacks with crit
    const enemyCrit = steps.find((s) => s.phase === 'strike' && s.activeSide === 'left');
    expect(enemyCrit?.leftAnim).toBe('crit');
    expect(enemyCrit?.effect?.kind).toBe('crit');
    expect(enemyCrit?.rightHp).toBe(10);

    // Miss triggers dodge on enemy
    const missStep = steps.find((s) => s.phase === 'strike' && s.effect?.kind === 'miss');
    expect(missStep?.leftAnim).toBe('dodge');
    expect(missStep?.leftHp).toBe(10);

    // Final lethal hit triggers defeat step
    const defeatStep = steps.find((s) => s.phase === 'defeat');
    expect(defeatStep?.leftAnim).toBe('defeated');
    expect(defeatStep?.leftHp).toBe(0);

    // Rendered HUD contains FE3 combat fields & background
    const html = renderToStaticMarkup(React.createElement(BattleAnimationScreen, { entry, onSkip: () => undefined }));
    expect(html).toContain('data-testid="battle-animation-screen"');
    expect(html).toContain('data-testid="skip-battle-animation"');
    expect(html).toContain('/backgrounds/battle/plains.svg');
    expect(html).toContain('HIT:');
    expect(html).toContain('ATK:');
    expect(html).toContain('DEF:');
    expect(html).toContain('CRT:');
  });
});
