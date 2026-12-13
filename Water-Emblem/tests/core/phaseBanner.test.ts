import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { PhaseBannerBand, phaseBannerStyle } from '../../src/ui/PhaseBanner';
import { UI_TEXTS } from '../../src/content/uiTexts';

describe('turn-change band (owner 2026-12-14)', () => {
  it('reads its words from the text ids, so they can be changed to Vietnamese', () => {
    const saved = UI_TEXTS.phase_enemy;
    UI_TEXTS.phase_enemy = 'Lượt địch';
    expect(phaseBannerStyle('enemy_phase').text).toBe('Lượt địch');
    UI_TEXTS.phase_enemy = saved!;
    expect(phaseBannerStyle('player_phase').text).toBe('Player Phase');
  });

  it('is a see-through full-width band that never takes taps', () => {
    const html = renderToString(React.createElement(PhaseBannerBand, { phase: 'enemy_phase' }));
    expect(html).toContain('rgba(185, 28, 28, 0.5)');
    expect(html).toContain('pointer-events:none');
    expect(html).toContain('left:0;right:0');
  });
});
