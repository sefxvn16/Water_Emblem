// Weapon row under the combat forecast (PLAN item 219, owner 2026-12-13):
// picking an enemy shows the forecast at once; the weapons that can hit that
// enemy sit as icons in one row along the bottom screen edge (the forecast
// strip is at the top, PLAN item 220), and tapping one
// re-equips it and redraws the forecast. The small number on each icon is the
// weapon's might, so two weapons of the same type can be told apart; the
// full name is in the forecast and in each button's label.
import React from 'react';
import type { UsableWeapon } from '../core/combat/equip';
import type { GridUnit } from '../core/grid/types';
import { getAttackRange } from '../core/class/classRules';
import { getItemIcon } from './itemIcon';

interface ForecastWeaponRowProps {
  unit: GridUnit;
  weapons: readonly UsableWeapon[];
  selectedItemId: string | null;
  onPick: (itemId: string) => void;
  /** Shown after the weapons in the same bottom group (the Attack button). */
  trailing?: React.ReactNode;
}

// Same wording as the old weapon picker rows (name, range, uses), so the
// recorded chapter replays still find each weapon by its accessible name.
function weaponLabel(unit: GridUnit, weapon: UsableWeapon): string {
  const range = getAttackRange(unit, weapon.definition);
  const rng = range.min === range.max ? `Rng ${range.min}` : `Rng ${range.min}-${range.max}`;
  return `${weapon.definition.name} ${rng} · ${weapon.uses}/${weapon.definition.maxUses}`;
}

/** A weapon with this many uses or fewer left shows a red uses count (PLAN item 220). */
export const LOW_USES = 3;

export const ForecastWeaponRow: React.FC<ForecastWeaponRowProps> = ({ unit, weapons, selectedItemId, onPick, trailing }) => {
  if (weapons.length === 0 && trailing === undefined) return null;
  const row = weapons.length === 0 ? null : (
    <div
      data-testid="forecast-weapon-row"
      aria-label="Weapon"
      style={{
        ...(trailing === undefined
          ? { position: 'fixed', left: '50%', bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%)', zIndex: 1200 }
          : { minWidth: 0 }),
        display: 'flex',
        gap: '8px',
        padding: '6px',
        borderRadius: '14px',
        border: '1.5px solid rgba(234, 179, 8, 0.85)',
        background: 'rgba(12, 30, 91, 0.55)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
        maxWidth: 'calc(100vw - 16px)',
        overflowX: 'auto',
      }}
    >
      {weapons.map((weapon) => {
        const selected = weapon.itemId === selectedItemId;
        return (
          <button
            key={weapon.itemId}
            type="button"
            aria-pressed={selected}
            data-testid={`forecast-weapon-${weapon.itemId}`}
            aria-label={weaponLabel(unit, weapon)}
            title={`${weapon.definition.name} · Mt ${weapon.definition.might} · ${weapon.uses}/${weapon.definition.maxUses}`}
            onClick={() => { if (!selected) onPick(weapon.itemId); }}
            style={{
              position: 'relative',
              width: '52px',
              height: '52px',
              flexShrink: 0,
              padding: 0,
              borderRadius: '12px',
              border: selected ? '2px solid #facc15' : '1px solid rgba(255,255,255,0.25)',
              background: selected ? 'rgba(234, 179, 8, 0.28)' : 'rgba(12, 30, 91, 0.7)',
              cursor: 'pointer',
              touchAction: 'manipulation',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {weapon.uses <= LOW_USES && (
              <span
                data-testid="weapon-low-uses"
                aria-hidden="true"
                style={{
                  position: 'absolute', left: '3px', top: '2px', minWidth: '14px', height: '14px', borderRadius: '7px',
                  background: '#dc2626', color: '#fff', fontSize: '10px', fontWeight: 800, lineHeight: '14px', textAlign: 'center',
                }}
              >
                {weapon.uses}
              </span>
            )}
            <img
              src={getItemIcon(weapon.itemId, weapon.definition.type)}
              alt=""
              style={{ width: '32px', height: '32px', imageRendering: 'pixelated' }}
            />
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: '3px',
                bottom: '2px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#fff',
                textShadow: '1px 1px 0 #000, -1px -1px 0 #000',
                lineHeight: 1,
              }}
            >
              {weapon.definition.might}
            </span>
          </button>
        );
      })}
    </div>
  );
  if (trailing === undefined) return row;
  // Weapons and Attack as one bottom group: the finger that picked the weapon
  // is already next to Attack.
  return (
    <div
      data-testid="forecast-bottom-group"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
        transform: 'translateX(-50%)',
        zIndex: 1200,
        display: 'flex',
        alignItems: 'stretch',
        gap: '12px',
        maxWidth: 'calc(100vw - 16px)',
      }}
    >
      {row}
      {trailing}
    </div>
  );
};
