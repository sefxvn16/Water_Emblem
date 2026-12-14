import React, { useRef } from 'react';
import type { Position } from '../core/grid/types';
import { defaultTerrainRegistry } from '../core/grid/terrain';
import { DS_COLORS, DS_RADII, DS_Z, sharedPanelStyle } from './designSystem';
import { getTileRect } from './tileAnchor';
import { useAnchoredOverlay } from './overlayAnchor';
import { nextPhoneCardSide, phoneCardRect, type PhoneCardSide } from './phoneCardSide';

const BOX_WIDTH = 160;

interface TerrainInfoWindowProps {
  terrainId: string;
  tile: Position;
}

/** FE3-style terrain info popup: compact box showing terrain name and avoid bonus (Image 2). */
export const TerrainInfoWindow: React.FC<TerrainInfoWindowProps> = ({ terrainId, tile }) => {
  const terrain = defaultTerrainRegistry.get(terrainId);
  // PLAN item 236 (owner 2026-12-14): always bottom-left; moves to the other
  // side only when the box covers the tile or lies within one tile of it, and
  // stays there while that side is clear (same rule as the phone unit card).
  const rect = getTileRect(tile);
  const sideRef = useRef<PhoneCardSide>('left');
  const { ref } = useAnchoredOverlay({ tile, width: BOX_WIDTH, prefer: 'bottom-left', avoidHudCluster: true });
  let anchorStyle: React.CSSProperties = { position: 'fixed', left: 16, bottom: 16 };
  if (typeof window !== 'undefined') {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const boxW = Math.min(ref.current?.offsetWidth ?? BOX_WIDTH, vw - 32);
    const boxH = ref.current?.offsetHeight ?? 70;
    sideRef.current = nextPhoneCardSide(sideRef.current, [rect], boxW, boxH, vw, vh);
    const pos = phoneCardRect(sideRef.current, boxW, boxH, vw, vh);
    anchorStyle = { position: 'fixed', left: pos.left, top: pos.top };
  }

  if (!terrain) return null;

  return (
    <div
      ref={ref}
      data-testid="terrain-window"
      role="status"
      aria-label={`Terrain: ${terrain.name}, Avoid: ${terrain.avoidBonus}%`}
      style={{
        ...sharedPanelStyle,
        ...anchorStyle,
        minWidth: '120px',
        zIndex: DS_Z.hover,
        pointerEvents: 'none',
        padding: '12px',
        borderRadius: DS_RADII.panel,
        fontSize: '13px',
        lineHeight: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
      }}
    >
      <div style={{ fontWeight: 'bold', fontSize: '15px', color: DS_COLORS.text }}>
        {terrain.name}
      </div>
      <div style={{ color: DS_COLORS.goldText, fontSize: '13px' }}>
        {`Avoid : ${terrain.avoidBonus}%`}{terrain.defenseBonus > 0 ? ` · Def : +${terrain.defenseBonus}` : ''}
      </div>
    </div>
  );
};
