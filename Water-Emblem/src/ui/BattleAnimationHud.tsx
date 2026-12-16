import React from 'react';
import { getItemIcon } from './itemIcon';
import type { CombatPopupSide } from './combatPopupData';

interface BattleHudPanelProps {
  readonly side: CombatPopupSide;
  readonly liveHp: number;
  readonly isEnemySide: boolean;
}

const TICKS_PER_ROW = 20;

const SegmentedHpBar: React.FC<{
  readonly maxHp: number;
  readonly liveHp: number;
  readonly hpBefore: number;
  readonly isEnemySide: boolean;
}> = ({ maxHp, liveHp, hpBefore, isEnemySide }) => {
  const total = Math.max(1, Math.min(60, maxHp));
  const filledColor = isEnemySide ? '#facc15' : '#f8fafc';
  const lostColor = '#ef4444';
  const emptyColor = '#1f2937';

  const rows: number[][] = [];
  for (let i = 0; i < total; i += TICKS_PER_ROW) {
    const row: number[] = [];
    for (let j = i; j < Math.min(total, i + TICKS_PER_ROW); j++) {
      row.push(j);
    }
    rows.push(row);
  }

  return (
    <div className="fe3-hp-ticks" aria-label={`HP ${liveHp} of ${maxHp}`}>
      {rows.map((row, rIdx) => (
        <div key={rIdx} className="fe3-hp-row">
          {row.map((idx) => {
            const bg = idx < liveHp ? filledColor : (idx < hpBefore ? lostColor : emptyColor);
            return <span key={idx} className="fe3-hp-tick" style={{ backgroundColor: bg }} />;
          })}
        </div>
      ))}
    </div>
  );
};

/** Authentic FE3-style combat HUD panel (crimson left for enemy, navy right for player). */
export const BattleHudPanel: React.FC<BattleHudPanelProps> = ({ side, liveHp, isEnemySide }) => {
  const iconUrl = side.weaponId || side.weaponType ? getItemIcon(side.weaponId, side.weaponType) : null;
  const hitText = side.hitRate !== undefined ? String(side.hitRate) : '—';
  const atkText = side.damage !== undefined ? String(side.damage) : '—';
  const defText = side.defense !== undefined ? String(side.defense) : '—';
  const crtText = side.critRate !== undefined ? String(side.critRate) : '—';

  return (
    <section
      className={`fe3-hud-panel ${isEnemySide ? 'fe3-hud-enemy' : 'fe3-hud-player'}`}
      data-testid={isEnemySide ? 'battle-hud-left' : 'battle-hud-right'}
    >
      <div className="fe3-hud-box fe3-hud-top">
        <div className="fe3-hud-row">
          <strong className="fe3-hud-name">{side.name}</strong>
          <span className="fe3-hud-class">{side.className}</span>
        </div>
        <div className="fe3-hud-row">
          <span className="fe3-hud-weapon">
            {iconUrl && <img className="fe3-hud-weapon-icon" src={iconUrl} alt="" />}
            {side.weaponName}
          </span>
          <span className="fe3-hud-lv">LV {side.level}</span>
        </div>
      </div>

      <div className="fe3-hud-box fe3-hud-bottom">
        <div className="fe3-hud-hp-line">
          <SegmentedHpBar maxHp={side.maxHp} liveHp={liveHp} hpBefore={side.hpBefore} isEnemySide={isEnemySide} />
          <span className="fe3-hud-hp-num">
            HP <b>{liveHp}</b>/{side.maxHp}
            {side.hpAfter !== liveHp && <span className="fe3-sr-only"> ({side.hpAfter})</span>}
          </span>
        </div>

        <div className="fe3-hud-stats">
          <span><em>HIT:</em> {hitText}</span>
          <span><em>DEF:</em> {defText}</span>
          <span><em>ATK:</em> {atkText}</span>
          <span><em>CRT:</em> {crtText}</span>
        </div>

        <div className="fe3-hud-strikes">
          {side.strikes.length ? side.strikes.join(' · ') : '—'}
          {side.defeated && <b className="fe3-hud-defeated"> · Defeated</b>}
        </div>
      </div>
    </section>
  );
};
