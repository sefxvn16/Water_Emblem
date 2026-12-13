// Tab strip and the Skills / Supports parts of the fixed-size unit
// details panel (PLAN item 221). The tabs are not <button>s: the panel's
// only button stays Close (design-system/A1).
import React from 'react';
import type { FactionTone } from '../core/grid/factionTones';
import type { SupportRow } from './supportList';
import { DS_COLORS, DS_RADII } from './designSystem';

export type InspectorTab = 'stats' | 'gear' | 'supports';

export const INSPECTOR_TABS: ReadonlyArray<{ id: InspectorTab; label: string }> = [
  { id: 'stats', label: 'Stats' },
  { id: 'gear', label: 'Gear & Skills' },
  { id: 'supports', label: 'Supports' },
];

export const InspectorTabStrip: React.FC<{
  active: InspectorTab;
  onPick: (tab: InspectorTab) => void;
  tone: FactionTone;
}> = ({ active, onPick, tone }) => (
  <div role="tablist" aria-label="Unit details sections" style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
    {INSPECTOR_TABS.map((tab) => {
      const selected = tab.id === active;
      return (
        <div
          key={tab.id}
          role="tab"
          tabIndex={0}
          aria-selected={selected}
          data-testid={`inspector-tab-${tab.id}`}
          onClick={() => onPick(tab.id)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onPick(tab.id);
            }
          }}
          style={{
            minWidth: 84,
            height: 44,
            padding: '0 12px',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: DS_RADII.medium,
            fontSize: 14,
            fontWeight: selected ? 700 : 500,
            cursor: 'pointer',
            userSelect: 'none',
            color: selected ? '#f8fafc' : DS_COLORS.inspectorLabel,
            backgroundColor: selected ? tone.tile : 'transparent',
            border: `1px solid ${selected ? DS_COLORS.inspectorFrame : tone.hairline}`,
          }}
        >
          {tab.label}
        </div>
      );
    })}
  </div>
);

const emptyStyle: React.CSSProperties = { color: '#5b6b85', fontSize: 13, padding: '8px 0' };

export const SkillsTab: React.FC<{
  skills: ReadonlyArray<{ id: string; name: string; description?: string }>;
  tone: FactionTone;
}> = ({ skills, tone }) => (
  <div data-testid="inspector-skills" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    {skills.length === 0 && <div style={emptyStyle}>—</div>}
    {skills.map((skill) => (
      <div
        key={skill.id}
        style={{
          backgroundColor: tone.box,
          border: `1px solid ${tone.hairline}`,
          borderRadius: DS_RADII.panel,
          padding: '10px 14px',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 14 }}>✦ {skill.name}</div>
        {skill.description && (
          <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 4, lineHeight: 1.45 }}>{skill.description}</div>
        )}
      </div>
    ))}
  </div>
);

const cell: React.CSSProperties = { padding: '9px 10px', textAlign: 'left' };

export const SupportsTab: React.FC<{ rows: readonly SupportRow[]; tone: FactionTone }> = ({ rows, tone }) => {
  if (rows.length === 0) return <div data-testid="inspector-supports" style={emptyStyle}>—</div>;
  return (
    <table data-testid="inspector-supports" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
      <thead>
        <tr style={{ color: DS_COLORS.mutedGold, fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase' }}>
          <th style={cell}>Partner</th>
          <th style={cell}>Rank</th>
          <th style={cell}>Points</th>
          <th style={cell}>In range</th>
          <th style={cell}>Bonus</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.partnerId} style={{ borderTop: `1px solid ${tone.hairline}` }}>
            <td style={{ ...cell, fontWeight: 700 }}>{row.partnerName}</td>
            <td style={{ ...cell, fontWeight: 800, fontSize: 16, color: row.rank === '—' ? '#5b6b85' : '#facc15' }}>{row.rank}</td>
            <td style={cell}>{row.nextAt === null ? row.points : `${row.points} / ${row.nextAt}`}</td>
            <td style={{ ...cell, color: row.inRange ? '#4ade80' : DS_COLORS.inspectorLabel }}>
              {row.inRange === null ? '—' : row.inRange ? '✓' : '✗'}
            </td>
            <td style={{ ...cell, color: '#bfdbfe' }}>
              {row.bonus ? `Hit +${row.bonus.hit} · Avo +${row.bonus.avoid}${row.bonus.crit ? ` · Crit +${row.bonus.crit}` : ''}` : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
