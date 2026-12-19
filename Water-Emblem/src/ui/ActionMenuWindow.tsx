import React, { useLayoutEffect, useRef, useState } from 'react';
import type { Position } from '../core/grid/types';
import { getTileRect } from './tileAnchor';
import { computeSideMenuPosition, type SideMenuPlacement } from './sideMenuPosition';

export interface PendingActions {
  unitName: string | undefined;
  canSeize: boolean;
  talkTargetName: string | null;
  canUseVulnerary: boolean;
  /** Items the unit can use to heal itself (Vulnerary, FE12 Falchion; PLAN 242).
   * When given, one row per item replaces the single Vulnerary row. */
  healItems?: readonly { itemId: string; name: string }[];
  promotions: readonly { id: string; name: string }[];
  villageName: string | null;
  hasAttackTargets: boolean;
  targetPositions?: readonly Position[];
  /** Usable weapons that can be equipped instead (PLAN item 85). */
  equipOptions: readonly { itemId: string; name: string }[];
  /** An adjacent ally can trade (PLAN item 87). */
  canTrade: boolean;
  /** False after trading: FE3 ends movement on trade exit (PLAN item 87). */
  canCancelMove: boolean;
  /** Marth or adjacent to Marth: Storage available (PLAN item 88). */
  canStorage: boolean;
  /** Usable heal staves with at least one target (PLAN item 89). */
  staffOptions: readonly { itemId: string; name: string }[];
  /** Standing on a shop tile: Shop available (PLAN item 91). */
  canShop: boolean;
  /** Standing on a closed chest this unit can open (PLAN item 92). */
  canOpenChest: boolean;
  /** Adjacent to a closed door this unit can open (PLAN item 92). */
  canOpenDoor: boolean;
  /** Standing on an arena tile, armed, with gold to wager (PLAN item 93). */
  canArena: boolean;
  /** Standing on an escape tile in an escape chapter (PLAN item 109). */
  canEscape: boolean;
  /** Manakete ready to transform (PLAN item 121). */
  canTransform: boolean;
  /** Adjacent acted ally a dancer can refresh (PLAN item 124). */
  danceTargetName: string | null;
  /** Adjacent ally Xane can imitate (PLAN item 124). */
  imitateTargetName: string | null;
}

interface ActionMenuWindowProps {
  /** Tile of the acting unit; the popup opens beside it (PLAN item 219). */
  anchorTile: Position | null;
  avoidPositions?: readonly Position[];
  mountLabel: string | null;
  actions: PendingActions | null;
  onToggleMount: () => void;
  onAttack: () => void;
  onEquip: (itemId: string) => void;
  onTrade: () => void;
  onStorage: () => void;
  onStaff: (itemId: string) => void;
  onShop: () => void;
  onOpenChest: () => void;
  onOpenDoor: () => void;
  onArena: () => void;
  onSeize: () => void;
  onEscape: () => void;
  onTransform: () => void;
  onDance: () => void;
  onImitate: () => void;
  onTalk: () => void;
  onUseVulnerary: (itemId?: string) => void;
  onPromote: (classId: string) => void;
  onVisitVillage: () => void;
  onWait: () => void;
  onCancelMove: () => void;
}

/**
 * Command popup (PLAN item 219, owner 2026-12-13): one vertical column beside
 * the acting unit, inside a bordered panel with a see-through blurred
 * background. Special commands (Talk, Visit, Seize…) come first, so they sit
 * at the top; each row is at least 44px tall for touch. Near the screen edge,
 * or when an enemy stands on the side it would open, it opens on the other
 * side (sideMenuPosition.ts).
 */

const MENU_WIDTH = 176;

interface ActionDescriptor {
  key: string;
  glyph: string;
  label: string;
  onClick: () => void;
  priority: number;
  danger?: boolean;
}

export const ActionMenuWindow: React.FC<ActionMenuWindowProps> = (props) => {
  const { mountLabel, actions } = props;
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<SideMenuPlacement | null>(null);
  const visible = !(mountLabel === null && actions === null);

  useLayoutEffect(() => {
    const box = rootRef.current;
    const anchor = visible ? getTileRect(props.anchorTile) : null;
    let next: SideMenuPlacement | null = null;
    // Owner 2026-12-13: Mount/Dismount alone (unit selected, not moved yet)
    // sits in the bottom-right corner so it never covers the tile beside the unit.
    if (box && anchor && actions !== null) {
      const avoid = (actions?.targetPositions ?? [])
        .map((tile) => getTileRect(tile))
        .filter((rect): rect is NonNullable<typeof rect> => rect !== null);
      const hud = Array.from(document.querySelectorAll('[data-hud-cluster]')).map((el) => el.getBoundingClientRect());
      next = computeSideMenuPosition(anchor, avoid, box.offsetWidth || MENU_WIDTH, box.offsetHeight || 200, window.innerWidth, window.innerHeight, hud);
    }
    setPlacement((prev) => (prev?.left === next?.left && prev?.top === next?.top && prev?.side === next?.side ? prev : next));
  });

  if (!visible) return null;

  const descriptors: ActionDescriptor[] = [];
  if (actions !== null) {
    // PLAN item 139: Fixed action order per Fire Emblem canon:
    // Owner 2026-12-13: special commands show the command only, no target name.
    // Talk > Visit > Seize > Escape > Chest > Door > Shop > Arena > Attack > Staff > Equip > Vulnerary > Trade > Storage > Transform > Dance > Imitate > Promote > Mount > Wait > Cancel Move
    if (actions.talkTargetName !== null) descriptors.push({ key: 'talk', glyph: '💬', label: 'Talk', onClick: props.onTalk, priority: 1 });
    if (actions.villageName !== null) descriptors.push({ key: 'village', glyph: '🏠', label: 'Visit', onClick: props.onVisitVillage, priority: 2 });
    if (actions.canSeize) descriptors.push({ key: 'seize', glyph: '👑', label: 'Seize', onClick: props.onSeize, priority: 3 });
    if (actions.canEscape) descriptors.push({ key: 'escape', glyph: '🏃', label: 'Escape', onClick: props.onEscape, priority: 4 });
    if (actions.canOpenChest) descriptors.push({ key: 'chest', glyph: '🎁', label: 'Open Chest', onClick: props.onOpenChest, priority: 5 });
    if (actions.canOpenDoor) descriptors.push({ key: 'door', glyph: '🚪', label: 'Open Door', onClick: props.onOpenDoor, priority: 6 });
    if (actions.canShop) descriptors.push({ key: 'shop', glyph: '🏪', label: 'Shop', onClick: props.onShop, priority: 7 });
    if (actions.canArena) descriptors.push({ key: 'arena', glyph: '🏟️', label: 'Arena', onClick: props.onArena, priority: 8 });
    if (actions.hasAttackTargets) descriptors.push({ key: 'attack', glyph: '⚔️', label: 'Attack', onClick: props.onAttack, priority: 9 });
    for (const option of actions.staffOptions) {
      descriptors.push({ key: `staff-${option.itemId}`, glyph: '✨', label: `Staff: ${option.name}`, onClick: () => props.onStaff(option.itemId), priority: 10 });
    }
    for (const option of actions.equipOptions) {
      descriptors.push({ key: `equip-${option.itemId}`, glyph: '🗡️', label: `Equip: ${option.name}`, onClick: () => props.onEquip(option.itemId), priority: 11 });
    }
    if (actions.healItems) {
      for (const option of actions.healItems) {
        descriptors.push({ key: `heal-${option.itemId}`, glyph: '🧪', label: `Use ${option.name}`, onClick: () => props.onUseVulnerary(option.itemId), priority: 12 });
      }
    } else if (actions.canUseVulnerary) {
      descriptors.push({ key: 'vulnerary', glyph: '🧪', label: 'Use Vulnerary', onClick: () => props.onUseVulnerary(), priority: 12 });
    }
    if (actions.canTrade) descriptors.push({ key: 'trade', glyph: '🔁', label: 'Trade', onClick: props.onTrade, priority: 13 });
    if (actions.canStorage) descriptors.push({ key: 'storage', glyph: '📦', label: 'Storage', onClick: props.onStorage, priority: 14 });
    if (actions.canTransform) descriptors.push({ key: 'transform', glyph: '🐉', label: 'Transform', onClick: props.onTransform, priority: 15 });
    if (actions.danceTargetName !== null) descriptors.push({ key: 'dance', glyph: '💃', label: 'Dance', onClick: props.onDance, priority: 16 });
    if (actions.imitateTargetName !== null) descriptors.push({ key: 'imitate', glyph: '🎭', label: 'Imitate', onClick: props.onImitate, priority: 17 });
    for (const p of actions.promotions) {
      descriptors.push({ key: `promote-${p.id}`, glyph: '⬆️', label: `Promote: ${p.name}`, onClick: () => props.onPromote(p.id), priority: 18 });
    }
    descriptors.push({ key: 'wait', glyph: '⏳', label: 'Wait', onClick: props.onWait, priority: 20 });
    if (actions.canCancelMove) descriptors.push({ key: 'cancel', glyph: '↩️', label: 'Cancel Move', onClick: props.onCancelMove, priority: 21, danger: true });
  }
  if (mountLabel !== null) {
    descriptors.push({ key: 'mount', glyph: '🐴', label: mountLabel, onClick: props.onToggleMount, priority: 19 });
  }
  descriptors.sort((a, b) => a.priority - b.priority);
  const topKey = descriptors.find((d) => d.key !== 'wait' && d.key !== 'cancel')?.key;

  const renderRow = (descriptor: ActionDescriptor) => {
    const { key, glyph, label, onClick } = descriptor;
    const variant = descriptor.danger ? 'danger' : key === topKey ? 'primary' : 'normal';
    const isHovered = hoveredKey === key;
    const isCancel = key === 'cancel';
    return (
      <button
        key={key}
        type="button"
        className={variant === 'primary' ? 'we-action-primary' : undefined}
        data-testid={`action-${key}`}
        aria-label={label}
        title={isCancel ? `${label} (Right Click)` : label}
        onClick={onClick}
        onMouseEnter={() => setHoveredKey(key)}
        onMouseLeave={() => setHoveredKey(null)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          width: '100%',
          minHeight: '44px',
          padding: '0 12px',
          margin: 0,
          border: 0,
          ...(isCancel ? { borderTop: '1px solid rgba(255,255,255,0.15)', marginTop: '2px' } : {}),
          borderRadius: '10px',
          background: variant === 'primary'
            ? (isHovered ? '#facc15' : '#eab308')
            : isHovered ? 'rgba(255,255,255,0.14)' : 'transparent',
          color: variant === 'primary' ? '#111827' : variant === 'danger' ? '#fca5a5' : '#f1f5f9',
          fontSize: '14px',
          fontWeight: 600,
          fontFamily: 'inherit',
          textAlign: 'left',
          cursor: 'pointer',
          touchAction: 'manipulation',
          textShadow: variant === 'primary' ? 'none' : '1px 1px 0 #000',
        }}
      >
        <span aria-hidden="true" style={{ width: '22px', textAlign: 'center', fontSize: '18px', lineHeight: 1, flexShrink: 0 }}>{glyph}</span>
        <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      </button>
    );
  };

  return (
    <div
      ref={rootRef}
      data-testid="action-menu"
      data-side={actions === null ? 'corner' : placement?.side}
      style={{
        position: 'fixed',
        ...(placement && actions !== null
          ? { left: `${placement.left}px`, top: `${placement.top}px` }
          : { right: '16px', bottom: '16px' }),
        zIndex: 900,
        width: `${MENU_WIDTH}px`,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: 'calc(100dvh - 16px)',
        overflowY: 'auto',
        boxSizing: 'border-box',
        padding: '6px',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        borderRadius: '14px',
        border: '1.5px solid rgba(234, 179, 8, 0.85)',
        background: 'rgba(12, 30, 91, 0.55)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
      }}
    >
      {actions !== null && (
        <div
          style={{
            fontWeight: 'bold',
            color: '#fde047',
            fontSize: '12px',
            padding: '2px 8px 4px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            textShadow: '1px 1px 0 #000',
          }}
        >
          {`Actions (${actions.unitName})`}
        </div>
      )}
      {descriptors.map(renderRow)}
    </div>
  );
};
