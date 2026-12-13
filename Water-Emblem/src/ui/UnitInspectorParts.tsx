import React from 'react';
import { FACTION_TONES, type FactionTone } from '../core/grid/factionTones';
import { DS_COLORS, DS_RADII, DS_SPACING, statRowStyle, statValueStyle } from './designSystem';

/** Muted-gold section title (mockup J2): small, letter-spaced, uppercase. */
export const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3
    style={{
      margin: 0,
      marginBottom: DS_SPACING.lg,
      fontSize: 10.5,
      fontWeight: 600,
      letterSpacing: 3,
      textTransform: 'uppercase',
      color: DS_COLORS.mutedGold,
    }}
  >
    {children}
  </h3>
);

/** One inner box (Weapons, Items, Vitals): the faction tone's box colour. */
export const StatBox: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  tone?: FactionTone;
}> = ({ children, style, tone = FACTION_TONES.player }) => (
  <div
    style={{
      backgroundColor: tone.box,
      border: `1px solid ${tone.hairline}`,
      borderRadius: DS_RADII.large,
      padding: '14px 16px',
      boxSizing: 'border-box',
      ...style,
    }}
  >
    {children}
  </div>
);

/** One label–value row: the value sits in a right-aligned column. */
export const StatRow: React.FC<{
  label: string;
  value: React.ReactNode;
  valueColor?: string;
  divider?: boolean;
  tone?: FactionTone;
  /** Vertical padding in px (the fixed-size panel uses a tighter 4). */
  pad?: number;
  /** Keep the row on one line: a long value is cut with an ellipsis. */
  oneLine?: boolean;
}> = ({ label, value, valueColor, divider = true, tone = FACTION_TONES.player, pad = 6, oneLine = false }) => (
  <div
    style={{
      ...statRowStyle,
      padding: `${pad}px 0`,
      borderBottom: divider ? `1px solid ${tone.hairline}` : 'none',
    }}
  >
    <span style={{ color: DS_COLORS.inspectorLabel, ...(oneLine ? { whiteSpace: 'nowrap', flexShrink: 0 } : {}) }}>{label}</span>
    <strong
      style={{
        ...statValueStyle,
        ...(oneLine ? { flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } : {}),
        color: valueColor ?? '#f8fafc',
      }}
    >
      {value}
    </strong>
  </div>
);

/** Soft tile holding one 26px FE3 icon. */
export const IconTile: React.FC<{ src: string; alt: string; tone?: FactionTone }> = ({
  src,
  alt,
  tone = FACTION_TONES.player,
}) => (
  <div
    style={{
      width: 40,
      height: 40,
      flexShrink: 0,
      backgroundColor: tone.tile,
      border: `1px solid ${tone.hairline}`,
      borderRadius: DS_RADII.panel,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <img src={src} alt={alt} style={{ width: 26, height: 26, imageRendering: 'pixelated' }} />
  </div>
);

/** Height of one row in the Gear & Skills lists (PLAN item 222). */
export const GEAR_ROW_HEIGHT = 46;

const gearRowStyle = (tone: FactionTone): React.CSSProperties => ({
  height: GEAR_ROW_HEIGHT,
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  gap: DS_SPACING.md,
  backgroundColor: tone.panel,
  border: `1px solid ${tone.hairline}`,
  borderRadius: DS_RADII.panel,
  padding: '0 10px 0 3px',
  boxSizing: 'border-box',
});

/**
 * One weapon or item row (owner 2026-12-13): icon, full name with room to
 * read it, uses large and bold at the right. Empty slots are dashed "—".
 */
export const GearRow: React.FC<{
  entry?: { name: string; uses: number | string; icon: string };
  tone?: FactionTone;
}> = ({ entry, tone = FACTION_TONES.player }) => {
  if (!entry) {
    return (
      <div style={{ ...gearRowStyle(tone), justifyContent: 'center', borderStyle: 'dashed', color: '#5b6b85', fontSize: 13 }}>—</div>
    );
  }
  return (
    <div style={gearRowStyle(tone)} title={entry.name}>
      <IconTile src={entry.icon} alt={entry.name} tone={tone} />
      <div style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {entry.name}
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{entry.uses}</div>
    </div>
  );
};
