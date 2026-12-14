import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import chapter01 from '../../data/chapters/chapter_01_talys.json' with { type: 'json' };
import spriteUrls from '../../data/chapters/chapter_01_sprites.json' with { type: 'json' };
import { chapter01Sprite } from '../../src/data/chapter01Sprites';
import { BattleAnimationScreen } from '../../src/ui/BattleAnimationScreen';
import type { CombatPopupData } from '../../src/ui/combatPopupData';

describe('Chapter 1 FE3 sprites', () => {
  it('maps every Chapter 1 unit ID to an existing sprite image', () => {
    const unitIds = chapter01.units.map(({ id }) => id).sort();
    expect(Object.keys(spriteUrls).sort()).toEqual(unitIds);
    for (const unitId of unitIds) {
      const url = chapter01Sprite(unitId);
      expect(url).toBeDefined();
      if (url) expect(existsSync(resolve(process.cwd(), 'public', url.slice(1)))).toBe(true);
    }
  });

  it('renders both combat sprites, the resolved HP/strike result and Skip', () => {
    const side = {
      name: 'Marth', faction: 'player' as const, className: 'Lord', weaponName: 'Rapier', level: 1,
      maxHp: 18, hpBefore: 18, hpAfter: 14, strikes: ['Hit 4'], defeated: false,
      spriteUrl: '/sprites/chapter-01/marth.png',
    };
    const entry: CombatPopupData = {
      id: 1,
      attackerFaction: 'player',
      sides: [
        { ...side, name: 'Pirate', faction: 'enemy', spriteUrl: '/sprites/chapter-01/pirate.png' },
        side,
      ],
    };
    const html = renderToStaticMarkup(React.createElement(BattleAnimationScreen, { entry, onSkip: () => undefined }));
    expect(html).toContain('data-testid="battle-animation-screen"');
    expect(html).toContain('data-testid="skip-battle-animation"');
    expect(html).toContain('/sprites/chapter-01/pirate.png');
    expect(html).toContain('/sprites/chapter-01/marth.png');
    expect(html).toContain('Hit 4');
    expect(html).toContain('14');
  });
});
