// Combat forecast for landscape phones (PLAN item 220, owner picked "F1"
// 2026-12-13): one strip at the top centre with the two sides facing each
// other (name, weapon, HP now → after with a bar, Dmg ×hits, Hit, Crit),
// a big Attack button above the bottom-right HUD and the weapon row on the
// bottom edge. The large portraits and the level badge of the desktop
// forecast are left out so the map around both units stays visible.
import React from 'react';
import type { CombatForecast, CombatSideForecast } from '../core/combat/types';
import type { ExtendedUnitState } from '../core/data/chapterData';
import { DS_Z } from './designSystem';
import { getItemIcon } from './itemIcon';
import { HUD_EDGE, HUD_SIZE } from './BattleSettingsMenu';

interface CompactForecastWindowProps {
  forecast: CombatForecast;
  attacker: ExtendedUnitState;
  defender: ExtendedUnitState;
  onConfirm: () => void;
  onCancel: () => void;
}

export const GLASS_PANEL: React.CSSProperties = {
  borderRadius: '14px',
  border: '1.5px solid rgba(234, 179, 8, 0.85)',
  background: 'rgba(12, 30, 91, 0.55)',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
  boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
  color: '#f1f5f9',
  boxSizing: 'border-box',
};

/** HP after the exchange for both sides, as the desktop forecast works it out. */
export function forecastHpAfter(forecast: CombatForecast, attackerHp: number, defenderHp: number) {
  const defenderAfter = Math.max(0, defenderHp - forecast.attacker.damage * forecast.attacker.attackCount);
  const counters = forecast.defender.canCounter && defenderAfter > 0;
  const attackerAfter = counters
    ? Math.max(0, attackerHp - forecast.defender.damage * forecast.defender.attackCount)
    : attackerHp;
  return { attackerAfter, defenderAfter, counters };
}

const HpBar: React.FC<{ now: number; after: number; max: number; color: string; flip?: boolean }> = ({ now, after, max, color, flip }) => {
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%`;
  const side = flip ? 'right' : 'left';
  return (
    <div style={{ position: 'relative', height: '8px', borderRadius: '4px', background: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 0, bottom: 0, [side]: 0, width: pct(now), background: 'rgba(239,68,68,0.6)' }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, [side]: 0, width: pct(after), background: color }} />
    </div>
  );
};

const Side: React.FC<{
  unit: ExtendedUnitState;
  side: CombatSideForecast;
  hpAfter: number;
  strikes: boolean;
  color: string;
  align: 'left' | 'right';
}> = ({ unit, side, hpAfter, strikes, color, align }) => {
  const weapon = side.weapon ?? unit.weapon;
  const icon = weapon ? getItemIcon(weapon.id, weapon.type) : '';
  const hp = unit.stats.hp;
  const justify = align === 'left' ? 'flex-start' : 'flex-end';
  return (
    <div data-testid={`forecast-side-${align === 'left' ? 'attacker' : 'defender'}`} style={{ flex: 1, minWidth: 0, textAlign: align, display: 'flex', flexDirection: 'column', gap: '3px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: justify, flexDirection: align === 'left' ? 'row' : 'row-reverse' }}>
        {icon && <img src={icon} alt="" style={{ width: '18px', height: '18px', imageRendering: 'pixelated', flexShrink: 0 }} />}
        <span style={{ fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {unit.unit.name}
          <span style={{ fontWeight: 400, color: '#cbd5e1', fontSize: '11px' }}>{` ${weapon?.name ?? 'Unarmed'}`}</span>
        </span>
      </div>
      <div style={{ fontSize: '12px' }}>
        {`HP: ${hp} → `}<strong style={{ color: hpAfter === 0 ? '#fecaca' : hpAfter < hp ? '#fde047' : '#ffffff' }}>{hpAfter}</strong>
      </div>
      <HpBar now={hp} after={hpAfter} max={unit.stats.maxHp} color={color} flip={align === 'right'} />
      <div style={{ display: 'flex', gap: '10px', fontSize: '12px', justifyContent: justify }}>
        <span>Dmg <strong>{strikes ? side.damage : '–'}</strong>{strikes && side.attackCount > 1 && <strong style={{ color: '#fde047' }}>{` ×${side.attackCount}`}</strong>}</span>
        <span>Hit <strong>{strikes ? `${side.hitRate}%` : '–'}</strong></span>
        <span>Crit <strong>{strikes ? `${side.critRate}%` : '–'}</strong></span>
      </div>
    </div>
  );
};

export const CompactForecastWindow: React.FC<CompactForecastWindowProps> = ({ forecast, attacker, defender, onConfirm, onCancel }) => {
  const { attackerAfter, defenderAfter, counters } = forecastHpAfter(forecast, attacker.stats.hp, defender.stats.hp);
  return (
    <>
      <div
        data-testid="forecast-window"
        style={{
          ...GLASS_PANEL,
          // The locked forecast tests (uiRedesign A1/A2) ask for the solid navy
          // panel and white text, so the strip is not see-through like the menu.
          background: 'rgb(12, 30, 91)',
          border: '1.5px solid rgb(234, 179, 8)',
          color: '#ffffff',
          position: 'fixed',
          top: 'calc(8px + env(safe-area-inset-top, 0px))',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(460px, calc(100vw - 16px))',
          zIndex: DS_Z.forecast,
          padding: '6px 10px 8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            style={{
              width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px', padding: 0,
              border: '1px solid rgba(255,255,255,0.3)', background: 'linear-gradient(rgb(30, 41, 59), rgb(30, 41, 59))', color: '#f1f5f9',
              fontSize: '18px', cursor: 'pointer', touchAction: 'manipulation',
            }}
          >
            <span aria-hidden="true">✕</span>
          </button>
          <span style={{ flex: 1, textAlign: 'center', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', color: '#fde047' }}>COMBAT FORECAST</span>
          <span style={{ width: '44px', flexShrink: 0 }} />
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <Side unit={attacker} side={forecast.attacker} hpAfter={attackerAfter} strikes color="#22c55e" align="left" />
          <span style={{ alignSelf: 'center', color: '#facc15', fontWeight: 700, fontSize: '12px' }}>vs</span>
          <Side unit={defender} side={forecast.defender} hpAfter={defenderAfter} strikes={counters} color="#ef4444" align="right" />
        </div>
      </div>
      <button
        type="button"
        onClick={onConfirm}
        aria-label="⚔️ Attack!"
        data-testid="forecast-attack"
        style={{
          position: 'fixed',
          right: `calc(${HUD_EDGE}px + env(safe-area-inset-right, 0px))`,
          bottom: `${HUD_EDGE + HUD_SIZE + 12}px`,
          zIndex: DS_Z.forecast + 1,
          width: '76px', height: '76px', borderRadius: '38px', padding: 0,
          border: '2px solid #fde047', background: 'linear-gradient(rgb(250, 204, 21), rgb(234, 179, 8))', color: '#111827',
          fontSize: '14px', fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation',
          boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
        }}
      >
        Attack
      </button>
    </>
  );
};
