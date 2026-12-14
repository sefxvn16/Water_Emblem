import React, { useEffect } from 'react';
import type { CombatPopupData, CombatPopupSide } from './combatPopupData';

interface BattleAnimationScreenProps {
  entry: CombatPopupData | null;
  onSkip: () => void;
}

const BattleSide: React.FC<{ side: CombatPopupSide; sideIndex: number; attacker: boolean }> = ({ side, sideIndex, attacker }) => {
  const enemy = side.faction === 'enemy';
  const hpRatio = side.maxHp > 0 ? Math.max(0, Math.min(100, side.hpAfter / side.maxHp * 100)) : 0;
  const damaged = side.hpAfter < side.hpBefore;
  return (
    <section className={`battle-animation-side ${sideIndex === 0 ? 'battle-left' : 'battle-right'} ${attacker ? 'battle-attacker' : ''} ${damaged ? 'battle-damaged' : ''}`}>
      <div className="battle-animation-sprite-frame">
        {side.spriteUrl ? <img className="battle-animation-sprite" src={side.spriteUrl} alt={side.className} /> : <span className="battle-animation-fallback">{side.name.slice(0, 1)}</span>}
      </div>
      <div className="battle-animation-stats">
        <strong>{side.name}</strong>
        <span>{side.className} · {side.weaponName}</span>
        <span>HP {side.hpBefore} → <b>{side.hpAfter}</b> / {side.maxHp}</span>
        <div className="battle-animation-hp"><i style={{ width: `${hpRatio}%`, backgroundColor: enemy ? '#f87171' : '#4ade80' }} /></div>
        <span className="battle-animation-strikes">{side.strikes.length ? side.strikes.join(' · ') : 'No strike'}</span>
        {side.defeated && <b className="battle-defeated">Defeated</b>}
      </div>
    </section>
  );
};

/** Full-screen, display-only replay of the already resolved combat result. */
export const BattleAnimationScreen: React.FC<BattleAnimationScreenProps> = ({ entry, onSkip }) => {
  const entryId = entry?.id;
  useEffect(() => {
    if (entryId === undefined) return;
    const timer = window.setTimeout(onSkip, 3200);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  }, [entryId, onSkip]);

  if (!entry) return null;
  const [left, right] = entry.sides;
  return (
    <div className="battle-animation-screen" role="dialog" aria-modal="true" aria-label="Battle animation" data-testid="battle-animation-screen">
      <style>{`
        @keyframes battle-enter-left { 0%,12% { transform: translateX(0) } 34%,55% { transform: translateX(48px) } 72%,100% { transform: translateX(0) } }
        @keyframes battle-enter-right { 0%,12% { transform: translateX(0) } 34%,55% { transform: translateX(-48px) } 72%,100% { transform: translateX(0) } }
        @keyframes battle-hit { 34%,46% { translate: 14px 0; filter: brightness(2) } 40%,52% { translate: -10px 0; filter: brightness(.65) } }
        @keyframes battle-flash { 0%,30%,58%,100% { opacity: 0 } 38%,48% { opacity: .85 } }
        .battle-animation-screen { position:fixed; inset:0; z-index:9800; display:flex; flex-direction:column; justify-content:center; gap:clamp(16px,4vh,36px); padding:clamp(14px,4vw,48px); box-sizing:border-box; color:#fff; background:radial-gradient(ellipse at 50% 44%,#314b6c 0%,#172235 48%,#080d17 100%); overflow:auto; }
        .battle-animation-screen:before { content:''; position:absolute; inset:0; pointer-events:none; background:linear-gradient(transparent 72%,rgba(0,0,0,.65)); }
        .battle-animation-title { position:relative; display:flex; justify-content:center; align-items:center; gap:16px; color:#fde68a; font:700 clamp(20px,4vw,34px) Georgia,serif; letter-spacing:.16em; text-shadow:0 3px 8px #000; }
        .battle-animation-title:before,.battle-animation-title:after { content:''; width:min(18vw,160px); height:2px; background:linear-gradient(90deg,transparent,#eab308); }.battle-animation-title:after { transform:scaleX(-1) }
        .battle-animation-stage { position:relative; display:flex; align-items:flex-end; justify-content:space-between; width:min(100%,900px); min-height:min(48vh,390px); margin:0 auto; padding:0 clamp(4px,5vw,55px); box-sizing:border-box; border-bottom:3px solid #c7a85a; background:linear-gradient(0deg,rgba(9,16,27,.6),transparent 45%); }
        .battle-animation-side { position:relative; z-index:1; width:42%; display:flex; flex-direction:column; align-items:center; gap:10px; }
        .battle-left.battle-attacker .battle-animation-sprite { animation:battle-enter-left 2.8s ease-in-out both; }.battle-right.battle-attacker .battle-animation-sprite { animation:battle-enter-right 2.8s ease-in-out both; }
        .battle-damaged .battle-animation-sprite { animation:battle-hit .34s 1.02s ease-in-out 2; }
        .battle-animation-sprite-frame { position:relative; display:grid; place-items:end center; width:100%; height:min(36vh,270px); }
        .battle-animation-sprite-frame:after { content:''; position:absolute; inset:12% 18%; border-radius:50%; background:#fff4b0; filter:blur(38px); opacity:0; animation:battle-flash 2.8s ease-out both; pointer-events:none; }
        .battle-animation-sprite { position:relative; z-index:1; max-width:100%; max-height:100%; object-fit:contain; image-rendering:pixelated; filter:drop-shadow(0 6px 8px rgba(0,0,0,.65)); }
        .battle-animation-fallback { display:grid; place-items:center; width:150px; height:190px; font-size:90px; font-weight:bold; background:#1e293b; border:2px solid #c7a85a; }
        .battle-animation-stats { display:flex; flex-direction:column; gap:3px; width:min(100%,290px); padding:10px 12px; border:1px solid #a88a49; border-radius:5px; background:rgba(10,17,30,.94); font-size:clamp(11px,2vw,14px); box-sizing:border-box; }
        .battle-animation-stats strong { color:#fef3c7; font-size:1.15em; }.battle-animation-stats span { color:#d6deea; }
        .battle-animation-hp { height:9px; background:#334155; border:1px solid #64748b; }.battle-animation-hp i { display:block; height:100%; transition:width .45s 1.15s ease; }
        .battle-animation-strikes { min-height:1em; color:#fde68a !important; font-weight:700; }.battle-defeated { color:#fca5a5; }
        .battle-animation-vs { align-self:center; margin-bottom:10vh; color:#fcd34d; font:italic 700 clamp(24px,5vw,48px) Georgia,serif; text-shadow:0 2px 7px #000; }
        .battle-animation-skip { position:fixed; z-index:3; right:16px; top:16px; min-width:88px; padding:10px 16px; color:#fff; background:#172235; border:1px solid #eab308; border-radius:5px; font-weight:700; cursor:pointer; }
        @media(max-width:560px) { .battle-animation-stage { min-height:50vh; padding:0; }.battle-animation-side { width:44%; }.battle-animation-sprite-frame { height:25vh; }.battle-animation-stats { padding:7px; }.battle-animation-vs { margin-bottom:12vh; } }
        @media(prefers-reduced-motion:reduce) { .battle-animation-sprite,.battle-animation-sprite-frame:after { animation:none !important; }.battle-animation-hp i { transition:none; } }
      `}</style>
      <button className="battle-animation-skip" type="button" onClick={onSkip} data-testid="skip-battle-animation">Skip</button>
      <div className="battle-animation-title">BATTLE</div>
      <div className="battle-animation-stage">
        <BattleSide side={left} sideIndex={0} attacker={entry.attackerFaction === left.faction} />
        <div className="battle-animation-vs">VS</div>
        <BattleSide side={right} sideIndex={1} attacker={entry.attackerFaction === right.faction} />
      </div>
    </div>
  );
};
