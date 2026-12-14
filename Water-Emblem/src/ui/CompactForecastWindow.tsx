// Combat forecast for landscape phones (PLAN item 220, owner picked "F1"
// 2026-12-13): one strip at the top centre with the two sides facing each
// other (name, weapon, HP now → after with a bar, Dmg ×hits, Hit, Crit),
// the weapon row on the bottom edge, and Attack / Cancel as text buttons at
// the foot of the strip (owner 2026-12-14, no close button). The large portraits and the level badge of the desktop
// forecast are left out so the map around both units stays visible.
// Owner follow-up 2026-12-13: big bold numbers with small muted labels,
// ▲/▼ for weapon-triangle advantage, KO and No counter tags.
import React from 'react';
import type { CombatForecast, CombatSideForecast, ItemDefinition } from '../core/combat/types';
import type { WeaponRank } from '../core/grid/types';
import { getWeaponTriangleModifier } from '../core/combat/calculator';
import type { ExtendedUnitState } from '../core/data/chapterData';
import { DS_Z } from './designSystem';
import { getItemIcon } from './itemIcon';
import { UI_TEXTS } from '../content/uiTexts';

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

/**
 * What the triangle adds or takes for this weapon pair (owner 2026-12-14): the
 * same call the combat maths makes, with both units' weapon ranks, so the
 * numbers shown are the numbers used. E.g. "Hit +10 · Dmg +1".
 */
export function triangleBonusText(
  weapon: ItemDefinition | undefined,
  opponent: ItemDefinition | undefined,
  ranks?: Partial<Record<string, WeaponRank>>,
  opponentRanks?: Partial<Record<string, WeaponRank>>,
): string {
  if (!weapon || !opponent) return '';
  const mod = getWeaponTriangleModifier(weapon.type, opponent.type, ranks?.[weapon.type] ?? 'E', opponentRanks?.[opponent.type] ?? 'E');
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const parts: string[] = [];
  if (mod.hit !== 0) parts.push(`Hit ${sign(mod.hit)}`);
  if (mod.damage !== 0) parts.push(`Dmg ${sign(mod.damage)}`);
  return parts.join(' · ');
}

const Edge: React.FC<{ edge: -1 | 0 | 1; bonus: string }> = ({ edge, bonus }) => {
  if (edge === 0) return null;
  const up = edge > 0;
  return (
    <span
      data-testid={up ? 'forecast-edge-up' : 'forecast-edge-down'}
      aria-label={`${up ? 'Weapon advantage' : 'Weapon disadvantage'} ${bonus}`}
      title={`${up ? 'Weapon advantage' : 'Weapon disadvantage'} ${bonus}`}
      style={{ color: up ? '#4ade80' : '#f87171', fontSize: '12px', fontWeight: 800, flexShrink: 0, whiteSpace: 'nowrap' }}
    >
      {up ? '▲' : '▼'}
      {bonus && <span data-testid="forecast-edge-bonus" style={{ marginLeft: '3px' }}>{bonus}</span>}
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
  edgeBonus: string;
  hpAfter: number;
  strikes: boolean;
  noCounter: boolean;
  color: string;
  align: 'left' | 'right';
}> = ({ unit, side, edge, edgeBonus, hpAfter, strikes, noCounter, color, align }) => {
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
        <Edge edge={edge} bonus={edgeBonus} />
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

/** One of the two actions at the foot of the forecast (owner 2026-12-14). Both share size and radius. */
const ACTION_BUTTON: React.CSSProperties = {
  flex: 1, minHeight: '44px', padding: '0 16px', borderRadius: '10px',
  fontSize: '15px', fontWeight: 800, letterSpacing: '0.06em', cursor: 'pointer', touchAction: 'manipulation',
};

/** The one primary action of the forecast: gold, with the text id forecast_attack. */
export const ForecastAttackButton: React.FC<{ onConfirm: () => void; style?: React.CSSProperties }> = ({ onConfirm, style }) => (
  <button
    type="button"
    onClick={onConfirm}
    aria-label="⚔️ Attack!"
    data-testid="forecast-attack"
    style={{
      ...ACTION_BUTTON,
      border: '2px solid #fde047', background: 'linear-gradient(rgb(250, 204, 21), rgb(234, 179, 8))', color: '#111827',
      ...style,
    }}
  >
    {UI_TEXTS.forecast_attack}
  </button>
);

/**
 * Owner 2026-12-14: no close button; Attack and Cancel sit as text buttons
 * at the foot of the forecast, as in the reference picture, in this game's style.
 */
export const CompactForecastWindow: React.FC<CompactForecastWindowProps> = ({ forecast, attacker, defender, onConfirm, onCancel }) => {
  const { attackerAfter, defenderAfter, counters } = forecastHpAfter(forecast, attacker.stats.hp, defender.stats.hp);
  const attackerWeapon = forecast.attacker.weapon ?? attacker.weapon;
  const defenderWeapon = forecast.defender.weapon ?? defender.weapon;
  return (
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
        padding: '6px 10px 10px',
      }}
    >
      <div style={{ textAlign: 'center', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', color: '#fde047', marginBottom: '4px' }}>COMBAT FORECAST</div>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
        <Side unit={attacker} side={forecast.attacker} edge={triangleEdge(attackerWeapon, defenderWeapon)} edgeBonus={triangleBonusText(attackerWeapon, defenderWeapon, attacker.unit.weaponRanks, defender.unit.weaponRanks)} hpAfter={attackerAfter} strikes noCounter={false} color="#22c55e" align="left" />
        <span style={{ alignSelf: 'center', color: '#facc15', fontWeight: 700, fontSize: '12px' }}>vs</span>
        <Side unit={defender} side={forecast.defender} edge={triangleEdge(defenderWeapon, attackerWeapon)} edgeBonus={triangleBonusText(defenderWeapon, attackerWeapon, defender.unit.weaponRanks, attacker.unit.weaponRanks)} hpAfter={defenderAfter} strikes={counters} noCounter={!forecast.defender.canCounter} color="#ef4444" align="right" />
      </div>
      <div data-testid="forecast-actions" style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
        <ForecastAttackButton onConfirm={onConfirm} />
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel"
          data-testid="forecast-cancel"
          style={{ ...ACTION_BUTTON, border: '2px solid rgba(255,255,255,0.3)', background: 'linear-gradient(rgb(30, 41, 59), rgb(30, 41, 59))', color: '#f1f5f9' }}
        >
          {UI_TEXTS.forecast_cancel}
        </button>
      </div>
    </div>
  );
};
