// Combat forecast for landscape phones (PLAN item 220, owner picked "F1"
// 2026-12-13): one strip at the top centre with the two sides facing each
// other (name, weapon, HP now → after with a bar, Dmg ×hits, Hit, Crit),
// the weapon row on the bottom edge with the Attack button at its end
// (owner 2026-12-13; it used to sit above the bottom-right HUD). The large portraits and the level badge of the desktop
// forecast are left out so the map around both units stays visible.
// Owner follow-up 2026-12-13: big bold numbers with small muted labels,
// ▲/▼ for weapon-triangle advantage, KO and No counter tags.
import React from 'react';
import type { CombatForecast, CombatSideForecast, ItemDefinition } from '../core/combat/types';
import { getWeaponTriangleModifier } from '../core/combat/calculator';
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
  /** The Attack button sits at the end of the weapon row instead (owner, 2026-12-13). */
  attackInRow?: boolean;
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

/**
 * Weapon-triangle edge of one weapon against the other (PLAN item 220):
 * 1 = advantage, -1 = disadvantage, 0 = neutral or no weapon. It follows the
 * same triangle table the damage maths uses.
 */
export function triangleEdge(weapon?: ItemDefinition, opponent?: ItemDefinition): -1 | 0 | 1 {
  if (!weapon || !opponent) return 0;
  const hit = getWeaponTriangleModifier(weapon.type, opponent.type).hit;
  return hit > 0 ? 1 : hit < 0 ? -1 : 0;
}

const Edge: React.FC<{ edge: -1 | 0 | 1 }> = ({ edge }) => {
  if (edge === 0) return null;
  const up = edge > 0;
  return (
    <span
      data-testid={up ? 'forecast-edge-up' : 'forecast-edge-down'}
      aria-label={up ? 'Weapon advantage' : 'Weapon disadvantage'}
      title={up ? 'Weapon advantage' : 'Weapon disadvantage'}
      style={{ color: up ? '#4ade80' : '#f87171', fontSize: '13px', fontWeight: 800, flexShrink: 0 }}
    >
      {up ? '▲' : '▼'}
    </span>
  );
};

const Tag: React.FC<{ text: string; testId: string; tone: 'red' | 'grey' }> = ({ text, testId, tone }) => (
  <span
    data-testid={testId}
    style={{
      padding: '1px 6px', borderRadius: '6px', fontSize: '10px', fontWeight: 800, letterSpacing: '0.04em',
      background: tone === 'red' ? '#dc2626' : 'rgba(255,255,255,0.18)', color: '#ffffff', flexShrink: 0,
    }}
  >
    {text}
  </span>
);

const LABEL: React.CSSProperties = { fontSize: '10px', color: '#94a3b8', fontWeight: 600, marginRight: '3px' };
const NUMBER: React.CSSProperties = { fontSize: '15px', fontWeight: 800 };

const Side: React.FC<{
  unit: ExtendedUnitState;
  side: CombatSideForecast;
  edge: -1 | 0 | 1;
  hpAfter: number;
  strikes: boolean;
  noCounter: boolean;
  color: string;
  align: 'left' | 'right';
}> = ({ unit, side, edge, hpAfter, strikes, noCounter, color, align }) => {
  const weapon = side.weapon ?? unit.weapon;
  const icon = weapon ? getItemIcon(weapon.id, weapon.type) : '';
  const hp = unit.stats.hp;
  const justify = align === 'left' ? 'flex-start' : 'flex-end';
  const row = align === 'left' ? 'row' : 'row-reverse';
  return (
    <div data-testid={`forecast-side-${align === 'left' ? 'attacker' : 'defender'}`} style={{ flex: 1, minWidth: 0, textAlign: align, display: 'flex', flexDirection: 'column', gap: '3px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', justifyContent: justify, flexDirection: row }}>
        {icon && <img src={icon} alt="" style={{ width: '18px', height: '18px', imageRendering: 'pixelated', flexShrink: 0 }} />}
        <span style={{ fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
          {unit.unit.name}
          <span style={{ fontWeight: 400, color: '#cbd5e1', fontSize: '11px' }}>{` ${weapon?.name ?? 'Unarmed'}`}</span>
        </span>
        <Edge edge={edge} />
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', justifyContent: justify, flexDirection: row }}>
        <span>
          <span style={{ fontSize: '11px', color: '#cbd5e1' }}>{`HP: ${hp} → `}</span>
          <strong style={{ ...NUMBER, fontSize: '16px', color: hpAfter === 0 ? '#fca5a5' : hpAfter < hp ? '#fde047' : '#ffffff' }}>{hpAfter}</strong>
        </span>
        {hpAfter === 0 && <Tag text="KO" testId="forecast-ko" tone="red" />}
        {noCounter && <Tag text="No counter" testId="forecast-no-counter" tone="grey" />}
      </div>
      <HpBar now={hp} after={hpAfter} max={unit.stats.maxHp} color={color} flip={align === 'right'} />
      <div style={{ display: 'flex', gap: '10px', justifyContent: justify, alignItems: 'baseline' }}>
        <span><span style={LABEL}>Dmg</span><strong style={NUMBER}>{strikes ? side.damage : '–'}</strong>{strikes && side.attackCount > 1 && <strong style={{ ...NUMBER, color: '#fde047' }}>{` ×${side.attackCount}`}</strong>}</span>
        <span><span style={LABEL}>Hit</span><strong style={NUMBER}>{strikes ? `${side.hitRate}%` : '–'}</strong></span>
        <span><span style={LABEL}>Crit</span><strong style={NUMBER}>{strikes ? `${side.critRate}%` : '–'}</strong></span>
      </div>
    </div>
  );
};

/**
 * The one primary action of the forecast. Owner 2026-12-13: it sits at the end
 * of the weapon row, where the finger already is after picking a weapon, and
 * takes the row's height and corner radius.
 */
export const ForecastAttackButton: React.FC<{ onConfirm: () => void; style?: React.CSSProperties }> = ({ onConfirm, style }) => (
  <button
    type="button"
    onClick={onConfirm}
    aria-label="⚔️ Attack!"
    data-testid="forecast-attack"
    style={{
      minWidth: '96px', minHeight: '56px', padding: '0 16px', borderRadius: '14px',
      border: '2px solid #fde047', background: 'linear-gradient(rgb(250, 204, 21), rgb(234, 179, 8))', color: '#111827',
      fontSize: '15px', fontWeight: 800, cursor: 'pointer', touchAction: 'manipulation',
      boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
      ...style,
    }}
  >
    Attack
  </button>
);

export const CompactForecastWindow: React.FC<CompactForecastWindowProps> = ({ forecast, attacker, defender, onConfirm, onCancel, attackInRow = false }) => {
  const { attackerAfter, defenderAfter, counters } = forecastHpAfter(forecast, attacker.stats.hp, defender.stats.hp);
  const attackerWeapon = forecast.attacker.weapon ?? attacker.weapon;
  const defenderWeapon = forecast.defender.weapon ?? defender.weapon;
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
          width: 'min(480px, calc(100vw - 16px))',
          zIndex: DS_Z.forecast,
          padding: '6px 10px 8px',
        }}
      >
        {/* Owner 2026-12-13: the close button sits top right, as in every other panel. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <span style={{ width: '44px', flexShrink: 0 }} />
          <span style={{ flex: 1, textAlign: 'center', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', color: '#fde047' }}>COMBAT FORECAST</span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            style={{
              width: '44px', height: '44px', flexShrink: 0, borderRadius: '6px', padding: 0,
              border: '1px solid rgba(255,255,255,0.3)', background: 'linear-gradient(rgb(30, 41, 59), rgb(30, 41, 59))', color: '#f1f5f9',
              fontSize: '18px', cursor: 'pointer', touchAction: 'manipulation',
            }}
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <Side unit={attacker} side={forecast.attacker} edge={triangleEdge(attackerWeapon, defenderWeapon)} hpAfter={attackerAfter} strikes noCounter={false} color="#22c55e" align="left" />
          <span style={{ alignSelf: 'center', color: '#facc15', fontWeight: 700, fontSize: '12px' }}>vs</span>
          <Side unit={defender} side={forecast.defender} edge={triangleEdge(defenderWeapon, attackerWeapon)} hpAfter={defenderAfter} strikes={counters} noCounter={!forecast.defender.canCounter} color="#ef4444" align="right" />
        </div>
      </div>
      {!attackInRow && (
        <ForecastAttackButton
          onConfirm={onConfirm}
          style={{
            position: 'fixed',
            right: `calc(${HUD_EDGE}px + env(safe-area-inset-right, 0px))`,
            bottom: `${HUD_EDGE + HUD_SIZE + 12}px`,
            zIndex: DS_Z.forecast + 1,
          }}
        />
      )}
    </>
  );
};
