import React, { useEffect } from 'react';
import { DS_COLORS } from './designSystem';

/**
 * PLAN item 236 (owner 2026-12-14): the game is played in landscape only.
 * iPhone browsers do not let a page lock the screen, so a phone held upright
 * sees this cover asking to turn it; where the browser allows a lock (Android
 * in full screen) the page also asks for landscape. Shown by CSS alone, so it
 * follows the phone as it turns.
 */
export const ROTATE_OVERLAY_CSS = `
.we-rotate-overlay { display: none; }
@media (orientation: portrait) and (pointer: coarse) {
  .we-rotate-overlay { display: flex; }
}`;

export const RotateDeviceOverlay: React.FC = () => {
  useEffect(() => {
    const orientation = typeof screen === 'undefined' ? undefined : (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> });
    orientation?.lock?.('landscape').catch(() => undefined);
  }, []);

  return (
    <>
      <style>{ROTATE_OVERLAY_CSS}</style>
      <div
        className="we-rotate-overlay"
        data-testid="rotate-overlay"
        role="alert"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100000,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          backgroundColor: '#050c18',
          color: DS_COLORS.text,
          textAlign: 'center',
        }}
      >
        <div aria-hidden="true" style={{ fontSize: 56, transform: 'rotate(90deg)' }}>📱</div>
        <div style={{ fontSize: 18, fontWeight: 'bold', color: DS_COLORS.goldText }}>Turn your phone sideways</div>
        <div style={{ fontSize: 14 }}>Water Emblem is played in landscape.</div>
      </div>
    </>
  );
};
