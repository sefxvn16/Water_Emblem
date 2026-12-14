import React, { useRef } from 'react';
import { getClassDefinition } from '../core/class/classRules';
import type { ExtendedUnitState } from '../core/data/chapterData';
import type { Position } from '../core/grid/types';
import { DS_COLORS, DS_RADII, DS_Z, sharedPanelStyle } from './designSystem';
import { defaultTerrainRegistry } from '../core/grid/terrain';
import type { TerrainDefinition } from '../core/grid/types';
import { getTileRect } from './tileAnchor';
import { useAnchoredOverlay, type OverlayCorner } from './overlayAnchor';
import { getItemIcon } from './itemIcon';
import { nextPhoneCardSide, phoneCardRect, type PhoneCardSide } from './phoneCardSide';

/** "Def +1 · Avo +20%", plus healing when the tile heals. */
export function terrainBonusText(t: Pick<TerrainDefinition, 'defenseBonus' | 'avoidBonus' | 'healPercent'>): string {
  const parts = [`Def +${t.defenseBonus}`, `Avo +${t.avoidBonus}%`];
  if (t.healPercent > 0) parts.push(`Heal ${t.healPercent}%`);
  return parts.join(' · ');
}

const CARD_WIDTH = 220;

interface UnitHoverWindowProps {
  unit: ExtendedUnitState;
  tile: Position;
  hasActionBar?: boolean;
  /** Terrain under the unit: its bonus is shown on the card (owner 2026-12-13). */
  terrainId?: string;
  /** Cursor tile: on touch screens the card also moves off it (PLAN item 230). */
  cursorTile?: Position | null;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

/** Basic unit info card: narrow and vertical on every screen (owner 2026-12-14). */
export const UnitHoverWindow: React.FC<UnitHoverWindowProps> = ({
  unit: u,
  tile,
  hasActionBar,
  terrainId,
  cursorTile = null,
  onMouseEnter,
  onMouseLeave,
}) => {
  // The banner sits on the side opposite the tile's horizontal half, and flips
  // when the map scrolls or the window resizes (hud-basic-info R4/R6).
  // When an action menu is active at bottom-right (PLAN item 164), prefer bottom-left
  // and avoid the action bar so the two never overlap.
  const rect = getTileRect(tile);
  const tileCenterX = rect ? (rect.left + rect.right) / 2 : null;
  const prefer: OverlayCorner = hasActionBar
    ? 'bottom-left'
    : (tileCenterX === null || typeof window === 'undefined' || tileCenterX >= window.innerWidth / 2
      ? 'bottom-left'
      : 'bottom-right');
  const { ref, style: anchorStyle } = useAnchoredOverlay({
    tile,
    width: CARD_WIDTH,
    prefer,
    avoidHudCluster: true,
    avoidActionBar: hasActionBar,
  });
  const terrain = terrainId ? defaultTerrainRegistry.get(terrainId) : undefined;
  // Touch devices (PLAN item 230): fixed bottom-left; flips only when the card
  // covers or is within one tile of the unit or the cursor, then stays on that side.
  const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const sideRef = useRef<PhoneCardSide>('left');
  let cardStyle = anchorStyle;
  if (isTouch) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const boxW = Math.min(CARD_WIDTH, vw - 32);
    const boxH = ref.current?.offsetHeight ?? 150;
    sideRef.current = nextPhoneCardSide(sideRef.current, [rect, getTileRect(cursorTile)], boxW, boxH, vw, vh);
    const pos = phoneCardRect(sideRef.current, boxW, boxH, vw, vh);
    cardStyle = { position: 'fixed', left: pos.left, top: pos.top };
  }
  const weaponIcon = u.weapon ? getItemIcon(u.weapon.id, u.weapon.type) : '';
  const className = getClassDefinition(u.unit.classId)?.name ?? u.unit.classId ?? '—';
  const equippedInv = u.weapon ? u.inventory.find((inv) => inv.itemId === u.weapon!.id) : undefined;
  const weaponUses = equippedInv ? equippedInv.uses : (u.weapon?.maxUses ?? 0);

  const avatarSize = 56;
  return (
    <div
      ref={ref}
      data-testid="hover-banner"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        ...sharedPanelStyle,
        ...cardStyle,
        width: `${CARD_WIDTH}px`,
        maxWidth: 'calc(100vw - 32px)',
        boxSizing: 'border-box',
        zIndex: DS_Z.hover,
        pointerEvents: 'auto',
        padding: '12px',
        borderRadius: DS_RADII.panel,
        fontSize: '13px',
        lineHeight: 1.4,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      {/* Owner 2026-12-14: narrow vertical card. Identity first, then weapon and terrain. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            width: `${avatarSize}px`,
            height: `${avatarSize}px`,
            flexShrink: 0,
            backgroundColor: DS_COLORS.navyDark,
            borderRadius: '4px',
            border: `1.5px solid ${DS_COLORS.gold}`,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {u.avatarUrl ? (
            <img src={u.avatarUrl} alt={u.unit.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <span style={{ fontSize: '24px' }}>👤</span>
          )}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 'bold', fontSize: '15px', color: DS_COLORS.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {u.unit.name}
          </div>
          <div style={{ color: '#93c5fd', fontSize: '12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {className}
          </div>
          <div style={{ color: DS_COLORS.muted, fontSize: '12px' }}>
            LV {u.level} · EX {u.exp < 100 ? u.exp : '--'}
          </div>
        </div>
      </div>

      <div style={{ color: DS_COLORS.hpRemainingText, fontWeight: 'bold', fontSize: '14px' }}>
        HP {u.stats.hp} / {u.stats.maxHp}
      </div>

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {weaponIcon && (
            <img src={weaponIcon} alt="" style={{ width: '18px', height: '18px', imageRendering: 'pixelated', flexShrink: 0 }} />
          )}
          <span style={{ fontWeight: 'bold', fontSize: '14px', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {u.weapon?.name ?? 'Unarmed'}
          </span>
          <span style={{ color: DS_COLORS.muted, fontSize: '13px' }}>{weaponUses}</span>
        </div>
        {terrain && (
          <div data-testid="hover-banner-terrain" style={{ fontSize: '12.5px', color: '#cbd5e1' }}>
            <span style={{ color: DS_COLORS.muted }}>{terrain.name}:</span> {terrainBonusText(terrain)}
          </div>
        )}
      </div>
    </div>
  );
};
