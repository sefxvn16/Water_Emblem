import React from 'react';
import { soundManager } from '../audio/soundManager';
import { UI_TEXTS } from '../content/uiTexts';
import { DIFFICULTIES, type Difficulty } from '../core/chapter/difficulty';
import { CloudSavePanel } from './CloudSavePanel';
import { useShortScreen } from './useShortScreen';

interface TitleScreenProps {
  onStartNewGame: () => void;
  onOpenSaveSlots: () => void;
  onOpenWorldMap: () => void;
  onContinueGame: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  /** Difficulty for a new game (PLAN item 115). */
  difficulty: Difficulty;
  onDifficultyChange: (difficulty: Difficulty) => void;
  /** FE12 Classic/Casual for a new game (PLAN 245). */
  casualMode?: boolean;
  onCasualModeChange?: (casual: boolean) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartNewGame,
  onOpenSaveSlots,
  onOpenWorldMap,
  onContinueGame,
  isMuted,
  onToggleMute,
  difficulty,
  onDifficultyChange,
  casualMode = false,
  onCasualModeChange,
}) => {
  // PLAN 228: on a landscape phone the title sits left and the menu right, and the
  // screen scrolls if it is still taller than the window.
  const short = useShortScreen();
  const menuButton = (tone: 'primary' | 'secondary' | 'quiet'): React.CSSProperties => ({
    padding: short ? '0 16px' : tone === 'primary' ? '14px 24px' : tone === 'secondary' ? '13px 24px' : '12px 24px',
    backgroundColor: tone === 'primary' ? '#2563eb' : tone === 'secondary' ? '#1e293b' : '#0f172a',
    border: `1px solid ${tone === 'primary' ? '#60a5fa' : tone === 'secondary' ? '#475569' : '#334155'}`,
    borderRadius: '10px',
    color: tone === 'primary' || tone === 'secondary' ? '#f8fafc' : '#94a3b8',
    fontWeight: 'bold',
    fontSize: short ? '14px' : tone === 'primary' ? '15.5px' : tone === 'secondary' ? '15px' : '14px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tone === 'primary' || tone === 'secondary' ? '10px' : '8px',
    boxShadow: tone === 'primary' ? '0 4px 16px rgba(37,99,235,0.45)' : undefined,
    minHeight: short ? '44px' : tone === 'primary' ? '48px' : tone === 'secondary' ? '46px' : '44px',
    boxSizing: 'border-box',
  });

  const audioButton = (
    <button
      onClick={() => {
        onToggleMute();
      }}
      style={{
        padding: '8px 16px',
        minHeight: short ? '44px' : undefined,
        backgroundColor: 'rgba(255,255,255,0.08)',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: '20px',
        color: '#e2e8f0',
        fontSize: '13px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}
    >
      <span>{isMuted ? '🔇' : '🔊'}</span>
      <span>{isMuted ? 'Audio: Muted' : 'Audio: On'}</span>
    </button>
  );

  const brand = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: short ? '10px' : '16px' }}>
      <div
        style={{
          width: short ? '72px' : '120px',
          height: short ? '72px' : '120px',
          borderRadius: '50%',
          backgroundColor: 'rgba(30, 58, 95, 0.4)',
          border: '3px solid #facc15',
          boxShadow: '0 0 45px rgba(250, 204, 21, 0.35), inset 0 0 25px rgba(56, 189, 248, 0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: short ? '38px' : '64px',
          marginBottom: short ? 0 : '6px',
        }}
      >
        🛡️
      </div>
      <div>
        <h1
          style={{
            margin: '0 0 8px 0',
            fontSize: short ? '32px' : 'min(44px, 8.5vw)',
            fontWeight: 900,
            letterSpacing: '3px',
            textTransform: 'uppercase',
            background: 'linear-gradient(180deg, #ffffff 20%, #93c5fd 60%, #3b82f6 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.8))',
          }}
        >
          WATER EMBLEM
        </h1>
        <div
          style={{
            fontSize: short ? '17px' : 'min(20px, 4.5vw)',
            color: '#facc15',
            fontWeight: 600,
            letterSpacing: '2px',
            textShadow: '0 2px 10px rgba(250, 204, 21, 0.4)',
          }}
        >
          Mystery of Nothing
        </div>
        <div style={{ marginTop: '8px', fontSize: '13.5px', color: '#94a3b8', fontStyle: 'italic' }}>
          {UI_TEXTS.title_subtitle}
        </div>
      </div>
    </div>
  );

  const menu = (
    <div style={{ width: short ? '100%' : 'min(420px, 92vw)', display: 'flex', flexDirection: 'column', gap: short ? '8px' : '12px' }}>
      {/* Difficulty picker (PLAN item 115) */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: '13px', color: '#94a3b8', letterSpacing: '1px' }}>DIFFICULTY</span>
        {DIFFICULTIES.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={difficulty === level}
            onClick={() => { soundManager.playSfx('cursor'); onDifficultyChange(level); }}
            style={{
              padding: '6px 14px',
              minHeight: short ? '44px' : undefined,
              borderRadius: '16px',
              border: `1px solid ${difficulty === level ? '#facc15' : 'rgba(255,255,255,0.2)'}`,
              backgroundColor: difficulty === level ? 'rgba(250,204,21,0.18)' : 'rgba(255,255,255,0.05)',
              color: difficulty === level ? '#facc15' : '#cbd5e1',
              fontSize: '13px',
              fontWeight: difficulty === level ? 'bold' : 'normal',
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {level}
          </button>
        ))}
      </div>
      {onCasualModeChange && (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: '13px', color: '#94a3b8', letterSpacing: '1px' }}>MODE</span>
          {([['Classic', false], ['Casual', true]] as const).map(([label, casual]) => (
            <button
              key={label}
              type="button"
              aria-pressed={casualMode === casual}
              onClick={() => { soundManager.playSfx('cursor'); onCasualModeChange(casual); }}
              style={{
                padding: '6px 14px',
                minHeight: short ? '44px' : undefined,
                borderRadius: '16px',
                border: `1px solid ${casualMode === casual ? '#facc15' : 'rgba(255,255,255,0.2)'}`,
                backgroundColor: casualMode === casual ? 'rgba(250,204,21,0.18)' : 'rgba(255,255,255,0.05)',
                color: casualMode === casual ? '#facc15' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: casualMode === casual ? 'bold' : 'normal',
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <button onClick={() => { soundManager.playSfx('accept'); onStartNewGame(); }} style={menuButton('primary')}>
        <span>⚔️</span>
        <span>START NEW GAME</span>
      </button>
      <button onClick={() => { soundManager.playSfx('select'); onOpenSaveSlots(); }} style={menuButton('secondary')}>
        <span>📂</span>
        <span>FILE SELECT (LOAD GAME)</span>
      </button>
      <button onClick={() => { soundManager.playSfx('select'); onOpenWorldMap(); }} style={menuButton('secondary')}>
        <span>🗺️</span>
        <span>{UI_TEXTS.title_world_map_button}</span>
      </button>
      <button onClick={() => { soundManager.playSfx('accept'); onContinueGame(); }} style={menuButton('quiet')}>
        <span>🎮</span>
        <span>RESUME BATTLE</span>
      </button>
      {/* PLAN item 236 (owner 2026-12-14): no stage editor or content admin links here; they still open at /?editor and /?admin. */}
    </div>
  );

  const shell: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    backgroundColor: '#050c18',
    backgroundImage: 'radial-gradient(circle at 50% 35%, #0f2744 0%, #050c18 75%)',
    zIndex: 2000,
    overflowY: 'auto',
    WebkitOverflowScrolling: 'touch',
    boxSizing: 'border-box',
    color: '#f8fafc',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    userSelect: 'none',
  };

  if (short) {
    return (
      <div style={{ ...shell, display: 'flex', padding: '12px 16px' }}>
        <div style={{ margin: 'auto', width: '100%', maxWidth: '820px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '20px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            {brand}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
              {audioButton}
              <CloudSavePanel />
            </div>
          </div>
          {menu}
        </div>
      </div>
    );
  }

  return (
    <div style={shell}>
      <div
        style={{
          minHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '20px',
          padding: '36px 20px',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Bar / Status */}
        <div style={{ width: '100%', maxWidth: '960px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', color: '#64748b', letterSpacing: '1px' }}>
            VER 5.0 • ARCHANEA CHRONICLES
          </span>
          {audioButton}
        </div>

        {/* Optional Darkoi sign-in for cloud saves (PLAN item 215); hidden where no server runs. */}
        <div style={{ width: '100%', maxWidth: '960px', display: 'flex', justifyContent: 'flex-end' }}>
          <CloudSavePanel />
        </div>

        {brand}
        {menu}

        <footer style={{ textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
          <span>Engineered with TypeScript Strict & React.</span>
        </footer>
      </div>
    </div>
  );
};
