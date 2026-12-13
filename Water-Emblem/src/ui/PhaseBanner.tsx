// Turn-change band (owner 2026-12-14): when the phase changes, a full-width
// band crosses the middle of the map, like the reference picture, on a
// see-through background (about 50%). The words come from the text ids
// phase_player / phase_enemy, so the admin page can set English or Vietnamese.
import React, { useEffect, useRef, useState } from 'react';
import type { GamePhase } from '../core/turn/turnMachine';
import { UI_TEXTS } from '../content/uiTexts';
import { isFastAnimation, isSkippingPlayback } from '../renderer/movementAnimation';

export const PHASE_BANNER_MS = 1100;

/** Text id and band colour for each phase. */
export function phaseBannerStyle(phase: GamePhase): { text: string; background: string } {
  return phase === 'enemy_phase'
    ? { text: UI_TEXTS.phase_enemy ?? 'Enemy Phase', background: 'rgba(185, 28, 28, 0.5)' }
    : { text: UI_TEXTS.phase_player ?? 'Player Phase', background: 'rgba(29, 78, 216, 0.5)' };
}

export const PhaseBannerBand: React.FC<{ phase: GamePhase }> = ({ phase }) => {
  const { text, background } = phaseBannerStyle(phase);
  return (
    <div
      data-testid="phase-banner"
      data-phase={phase}
      aria-live="polite"
      style={{
        position: 'fixed', left: 0, right: 0, top: '50%', transform: 'translateY(-50%)',
        height: '88px', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background, color: '#ffffff', fontSize: '30px', fontWeight: 800, letterSpacing: '0.12em',
        textTransform: 'uppercase', textShadow: '0 2px 6px rgba(0,0,0,0.6)',
        pointerEvents: 'none', zIndex: 1500,
      }}
    >
      {text}
    </div>
  );
};

/**
 * Shows the band for a moment whenever the phase or turn changes after the
 * first render. It never takes taps, and it stays hidden in fast playback
 * (tests) and while the enemy phase is being skipped.
 */
export const PhaseBanner: React.FC<{ phase: GamePhase; turnNumber: number }> = ({ phase, turnNumber }) => {
  const [shown, setShown] = useState<GamePhase | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    if (isFastAnimation() || isSkippingPlayback()) return undefined;
    setShown(phase);
    const timer = window.setTimeout(() => setShown(null), PHASE_BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [phase, turnNumber]);
  return shown ? <PhaseBannerBand phase={shown} /> : null;
};
