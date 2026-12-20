import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { carryUnitsToChapter } from '../../src/core/chapter/transition';
import { chapter01Data, chapter02Data } from '../../src/core/data/chapterData';
import { isGameSnapshot } from '../../src/storage/saveLoad';
import { TitleScreen } from '../../src/ui/TitleScreen';

function withFallenCain() {
  const current = structuredClone(chapter01Data.units);
  const cain = current.find(({ unit }) => unit.id === 'cain')!;
  cain.stats.hp = 0;
  Object.assign(cain.unit, { isDead: true });
  return current;
}

describe('FE12 Classic and Casual modes (PLAN 245)', () => {
  it('in Casual a fallen unit returns in the next chapter with full HP', () => {
    const next = carryUnitsToChapter(withFallenCain(), chapter02Data, undefined, true);
    const cain = next.find(({ unit }) => unit.id === 'cain')!;
    expect(cain.unit.isDead).toBe(false);
    expect(cain.stats.hp).toBe(cain.stats.maxHp);
    expect(isGameSnapshot({
      chapterId: chapter02Data.id,
      turnState: { turnNumber: 1, activePhase: 'player_phase' },
      extendedUnits: next,
      rngSeed: 123,
      chapterOutcome: 'ongoing',
      showStoryIntro: true,
      combatLog: [],
      gold: 0,
      villageStates: {},
      casualMode: true,
    })).toBe(true);
  });

  it('in Classic a fallen unit stays dead', () => {
    const next = carryUnitsToChapter(withFallenCain(), chapter02Data, undefined, false);
    const cain = next.find(({ unit }) => unit.id === 'cain')!;
    expect(cain.unit.isDead).toBe(true);
    expect(cain.stats.hp).toBe(0);
  });

  it('the title screen offers Classic and Casual for a new game', () => {
    const noop = () => {};
    const html = renderToString(React.createElement(TitleScreen, {
      onStartNewGame: noop, onOpenSaveSlots: noop, onOpenWorldMap: noop, onContinueGame: noop,
      isMuted: true, onToggleMute: noop, difficulty: 'normal', onDifficultyChange: noop,
      casualMode: true, onCasualModeChange: noop,
    }));
    expect(html).toContain('MODE');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Casual</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Classic</);
  });
});
