import React, { useEffect, useMemo, useState } from 'react';
import { soundManager } from '../audio/soundManager';
import { resolveBattleBackground, resolveBattleSprite, type BattleSpriteSheet } from '../data/fe3Sprites';
import { BattleHudPanel } from './BattleAnimationHud';
import { BATTLE_FRAME_MS, buildBattleTimeline, type BattleStep, type BattleUnitAnim } from './battleTimeline';
import type { CombatPopupData, CombatPopupSide } from './combatPopupData';

interface BattleAnimationScreenProps {
  readonly entry: CombatPopupData | null;
  readonly onSkip: () => void;
}

const FRAME_MS = BATTLE_FRAME_MS;

function pickFrameIndex(sheet: BattleSpriteSheet, anim: BattleUnitAnim, tick: number): number {
  const { sequences } = sheet;
  let seq: readonly number[] = sequences.idle;
  if (anim === 'move') seq = sequences.move;
  else if (anim === 'attack') seq = sequences.attack;
  else if (anim === 'dodge') seq = sequences.dodge;
  else if (anim === 'crit') seq = sequences.crit;
  if (!seq.length) return 0;
  if (anim === 'attack' || anim === 'crit' || anim === 'dodge') {
    return seq[Math.min(tick, seq.length - 1)] ?? 0;
  }
  return seq[tick % seq.length] ?? 0;
}

const StageFighter: React.FC<{
  readonly side: CombatPopupSide;
  readonly isLeft: boolean;
  readonly anim: BattleUnitAnim;
  readonly posX: number;
  readonly tick: number;
  readonly isHurt: boolean;
  readonly isCritTarget: boolean;
}> = ({ side, isLeft, anim, posX, tick, isHurt, isCritTarget }) => {
  const sheet = resolveBattleSprite(side.classId, side.unitId);
  const scale = sheet ? Math.min(3.1, Math.max(2.1, 145 / Math.max(32, sheet.frameHeight))) : 2.6;
  const frameIdx = sheet ? pickFrameIndex(sheet, anim, tick) : 0;
  const isFlier = sheet?.moveKind === 'flier';

  const classes = [
    'fe3-fighter',
    isLeft ? 'fe3-fighter-left' : 'fe3-fighter-right',
    isFlier ? 'fe3-fighter-flier' : '',
    anim === 'dodge' ? 'fe3-fighter-dodge' : '',
    isHurt ? 'fe3-fighter-hurt' : '',
    isCritTarget ? 'fe3-fighter-crit-hurt' : '',
    anim === 'defeated' ? 'fe3-fighter-defeated' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={classes} style={{ left: `${posX}%` }}>
      <div className="fe3-fighter-shadow" />
      <div className="fe3-fighter-flip" style={{ transform: isLeft ? 'scaleX(-1)' : 'none' }}>
        {sheet ? (
          <div
            className="fe3-strip-sprite"
            style={{
              width: `${sheet.frameWidth}px`,
              height: `${sheet.frameHeight}px`,
              backgroundImage: `url(${sheet.url})`,
              backgroundSize: `${sheet.frameWidth * sheet.frameCount}px ${sheet.frameHeight}px`,
              backgroundPosition: `${-frameIdx * sheet.frameWidth}px 0px`,
              transform: `scale(${scale})`,
              transformOrigin: 'bottom center',
            }}
          />
        ) : side.spriteUrl ? (
          <img className="fe3-fallback-sprite" src={side.spriteUrl} alt={side.className} />
        ) : (
          <span className="fe3-fallback-badge">{side.name.slice(0, 1)}</span>
        )}
      </div>
      {/* Keep static spriteUrl accessible for SSR/test inspection when strip is also active */}
      {sheet && side.spriteUrl && <img className="fe3-sr-only" src={side.spriteUrl} alt="" />}
    </div>
  );
};

const ImpactCallout: React.FC<{ readonly step: BattleStep }> = ({ step }) => {
  const { effect } = step;
  if (!effect) return null;
  const posX = effect.targetSide === 'left' ? 28 : 72;
  const label =
    effect.kind === 'miss' ? 'MISS!'
      : effect.kind === 'nodamage' ? '0'
        : effect.kind === 'crit' ? `CRITICAL! -${effect.damage}`
          : `-${effect.damage}`;

  return (
    <div className={`fe3-callout fe3-callout-${effect.kind}`} style={{ left: `${posX}%` }}>
      {effect.kind !== 'miss' && <span className="fe3-impact-spark" />}
      <b>{label}</b>
    </div>
  );
};

/** Full-screen FE3 battle animation replaying resolved combat events with movement, counters, backgrounds & HUD. */
export const BattleAnimationScreen: React.FC<BattleAnimationScreenProps> = ({ entry, onSkip }) => {
  const timeline = useMemo(() => (entry ? buildBattleTimeline(entry) : []), [entry]);
  const [stepIndex, setStepIndex] = useState(0);
  const [frameTick, setFrameTick] = useState(0);

  useEffect(() => {
    setStepIndex(0);
    setFrameTick(0);
  }, [entry?.id]);

  useEffect(() => {
    if (!entry || timeline.length === 0) return;
    const step = timeline[stepIndex];
    if (!step) {
      onSkip();
      return;
    }

    if (step.sfx === 'crit') soundManager.playSfx('crit');
    else if (step.sfx === 'damage') soundManager.playSfx('damage');
    else if (step.sfx === 'miss') soundManager.playSfx('cancel');
    else if (step.sfx === 'death') soundManager.playSfx('death');
    else if (step.sfx === 'weapon') {
      const side = step.activeSide === 'left' ? entry.sides[0] : entry.sides[1];
      soundManager.playWeaponHit(side.weaponType ?? 'sword');
    }

    const stepTimer = window.setTimeout(() => {
      if (stepIndex + 1 >= timeline.length) onSkip();
      else {
        setStepIndex((i) => i + 1);
        setFrameTick(0);
      }
    }, step.durationMs);

    const frameTimer = window.setInterval(() => setFrameTick((t) => t + 1), FRAME_MS);
    return () => {
      window.clearTimeout(stepTimer);
      window.clearInterval(frameTimer);
    };
  }, [entry, timeline, stepIndex, onSkip]);

  useEffect(() => {
    if (!entry) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, onSkip]);

  if (!entry) return null;
  const [left, right] = entry.sides;
  const step: BattleStep = timeline[stepIndex] ?? {
    phase: 'outro', durationMs: 650, activeSide: null,
    leftAnim: 'idle', rightAnim: 'idle', leftX: 22, rightX: 78,
    leftHp: left.hpAfter, rightHp: right.hpAfter, effect: null, projectile: null, sfx: null,
  };
  const bgUrl = resolveBattleBackground(entry.terrainId);
  const isCrit = step.effect?.kind === 'crit';

  return (
    <div
      className={`fe3-battle-overlay ${isCrit ? 'fe3-crit-shake' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Battle animation"
      data-testid="battle-animation-screen"
    >
      <style>{`
        @keyframes fe3-bob { 0%,100% { transform:translateY(0) } 50% { transform:translateY(-8px) } }
        @keyframes fe3-hurt { 0%,50%,100% { filter:brightness(2.2) contrast(1.4); transform:translateX(6px) } 25%,75% { filter:brightness(.7); transform:translateX(-6px) } }
        @keyframes fe3-dodge { 0%,100% { transform:translateX(0) } 40%,65% { transform:translateX(-18px) } }
        @keyframes fe3-shake { 0%,100% { transform:translate(0,0) } 20% { transform:translate(-7px,4px) } 40% { transform:translate(7px,-4px) } 60% { transform:translate(-5px,-2px) } 80% { transform:translate(4px,3px) } }
        @keyframes fe3-proj-lr { from { left:26% } to { left:74% } }
        @keyframes fe3-proj-rl { from { left:74% } to { left:26% } }
        @keyframes fe3-pop { 0% { opacity:0; transform:translate(-50%,8px) scale(.8) } 25% { opacity:1; transform:translate(-50%,-10px) scale(1.12) } 100% { opacity:1; transform:translate(-50%,-22px) scale(1) } }
        @keyframes fe3-spark { 0% { transform:translate(-50%,-50%) scale(.4) rotate(0deg); opacity:1 } 100% { transform:translate(-50%,-50%) scale(1.5) rotate(35deg); opacity:0 } }
        .fe3-battle-overlay { position:fixed; inset:0; z-index:9800; display:flex; align-items:center; justify-content:center; padding:clamp(8px,2vw,20px); background:rgba(4,7,14,.92); color:#fff; box-sizing:border-box; }
        .fe3-crit-shake .fe3-battle-frame { animation:fe3-shake .6s ease-in-out; }
        .fe3-battle-frame { position:relative; width:min(100%,860px); display:flex; flex-direction:column; border:3px solid #eab308; border-radius:6px; overflow:hidden; background:#05070e; box-shadow:0 20px 60px rgba(0,0,0,.85); }
        .fe3-battle-stage { position:relative; width:100%; height:clamp(220px,46vh,370px); background-position:center bottom; background-size:cover; image-rendering:pixelated; overflow:hidden; cursor:pointer; }
        .fe3-crit-flash { position:absolute; inset:0; background:radial-gradient(circle,rgba(255,244,179,.75),rgba(250,204,21,.25)); pointer-events:none; z-index:4; }
        .fe3-fighter { position:absolute; bottom:18%; transform:translateX(-50%); transition:left .52s linear, opacity .65s ease; z-index:2; display:flex; flex-direction:column; align-items:center; }
        .fe3-fighter-flier { bottom:24%; animation:fe3-bob .9s ease-in-out infinite; }
        .fe3-fighter-dodge { animation:fe3-dodge .55s ease-out; }
        .fe3-fighter-hurt, .fe3-fighter-crit-hurt { animation:fe3-hurt .55s ease-in-out; }
        .fe3-fighter-defeated { opacity:0; filter:brightness(2) saturate(0); }
        .fe3-fighter-shadow { position:absolute; bottom:-5px; width:52px; height:10px; border-radius:50%; background:rgba(0,0,0,.48); }
        .fe3-strip-sprite { background-repeat:no-repeat; image-rendering:pixelated; filter:drop-shadow(0 3px 4px rgba(0,0,0,.6)); }
        .fe3-fallback-sprite { width:96px; height:96px; object-fit:contain; image-rendering:pixelated; }
        .fe3-fallback-badge { display:grid; place-items:center; width:72px; height:92px; background:#1e293b; border:2px solid #eab308; font-size:36px; font-weight:700; }
        .fe3-projectile { position:absolute; bottom:32%; width:34px; height:5px; background:linear-gradient(90deg,#fde047,#fff); border-radius:2px; box-shadow:0 0 8px #facc15; z-index:5; }
        .fe3-proj-lr { animation:fe3-proj-lr .38s linear forwards; }
        .fe3-proj-rl { animation:fe3-proj-rl .38s linear forwards; }
        .fe3-callout { position:absolute; bottom:46%; transform:translateX(-50%); z-index:6; pointer-events:none; animation:fe3-pop .65s ease-out forwards; text-align:center; }
        .fe3-callout b { font:800 clamp(16px,3vw,26px) monospace; text-shadow:0 2px 0 #000, 0 0 8px #000; color:#fef08a; white-space:nowrap; }
        .fe3-callout-miss b { color:#bae6fd; } .fe3-callout-crit b { color:#facc15; font-size:clamp(20px,3.6vw,30px); }
        .fe3-impact-spark { position:absolute; left:50%; top:50%; width:48px; height:48px; border:3px solid #fef08a; border-radius:50%; box-shadow:0 0 18px #facc15; animation:fe3-spark .52s ease-out forwards; }
        .fe3-hud-grid { display:grid; grid-template-columns:1fr 1fr; gap:6px; padding:8px; background:#05070e; }
        .fe3-hud-panel { display:flex; flex-direction:column; gap:4px; }
        .fe3-hud-box { padding:6px 10px; border:2px solid #eab308; border-radius:4px; box-sizing:border-box; font-family:ui-monospace,Consolas,monospace; }
        .fe3-hud-enemy .fe3-hud-box { background:#7a1c1c; } .fe3-hud-player .fe3-hud-box { background:#1e307a; }
        .fe3-hud-row { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:clamp(11px,1.7vw,14px); }
        .fe3-hud-name { color:#fff; font-weight:700; } .fe3-hud-class { color:#fde68a; font-size:.9em; }
        .fe3-hud-weapon { display:inline-flex; align-items:center; gap:5px; color:#f8fafc; }
        .fe3-hud-weapon-icon { width:16px; height:16px; image-rendering:pixelated; }
        .fe3-hud-lv { color:#fef08a; font-weight:700; }
        .fe3-hud-hp-line { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px; }
        .fe3-hp-ticks { display:flex; flex-direction:column; gap:2px; }
        .fe3-hp-row { display:flex; gap:2px; }
        .fe3-hp-tick { width:5px; height:9px; border-radius:1px; border:1px solid rgba(0,0,0,.45); }
        .fe3-hud-hp-num { font-size:12px; color:#f8fafc; white-space:nowrap; }
        .fe3-hud-stats { display:grid; grid-template-columns:1fr 1fr; gap:2px 10px; font-size:clamp(11px,1.6vw,13px); color:#fef08a; }
        .fe3-hud-stats em { font-style:normal; color:#fde047; }
        .fe3-hud-strikes { margin-top:3px; font-size:11px; color:#e2e8f0; } .fe3-hud-defeated { color:#fca5a5; }
        .fe3-battle-skip { position:absolute; top:10px; right:10px; z-index:8; min-width:78px; padding:7px 14px; color:#fff; background:rgba(15,23,42,.88); border:1px solid #eab308; border-radius:4px; font-weight:700; cursor:pointer; }
        .fe3-sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0,0,0,0); }
        @media(max-width:600px) { .fe3-hud-grid { grid-template-columns:1fr; } .fe3-hp-tick { width:4px; height:8px; } }
      `}</style>
      <div className="fe3-battle-frame">
        <button className="fe3-battle-skip" type="button" onClick={onSkip} data-testid="skip-battle-animation">Skip</button>
        <div
          className="fe3-battle-stage"
          style={{ backgroundImage: `url(${bgUrl})` }}
          onClick={onSkip}
        >
          {isCrit && <div className="fe3-crit-flash" />}
          <StageFighter
            side={left}
            isLeft
            anim={step.leftAnim}
            posX={step.leftX}
            tick={frameTick}
            isHurt={step.effect?.targetSide === 'left' && (step.effect.kind === 'hit' || step.effect.kind === 'crit')}
            isCritTarget={step.effect?.targetSide === 'left' && step.effect.kind === 'crit'}
          />
          <StageFighter
            side={right}
            isLeft={false}
            anim={step.rightAnim}
            posX={step.rightX}
            tick={frameTick}
            isHurt={step.effect?.targetSide === 'right' && (step.effect.kind === 'hit' || step.effect.kind === 'crit')}
            isCritTarget={step.effect?.targetSide === 'right' && step.effect.kind === 'crit'}
          />
          {step.projectile && (
            <div className={`fe3-projectile ${step.projectile.fromSide === 'left' ? 'fe3-proj-lr' : 'fe3-proj-rl'}`} />
          )}
          <ImpactCallout step={step} />
        </div>

        <div className="fe3-hud-grid">
          <BattleHudPanel side={left} liveHp={step.leftHp} isEnemySide />
          <BattleHudPanel side={right} liveHp={step.rightHp} isEnemySide={false} />
        </div>
      </div>
    </div>
  );
};
