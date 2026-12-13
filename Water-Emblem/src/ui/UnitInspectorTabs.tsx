// Tab strip and the Skills / Supports parts of the fixed-size unit
// details panel (PLAN item 221). The tabs are not <button>s: the panel's
// only button stays Close (design-system/A1).
import React from 'react';
import type { FactionTone } from '../core/grid/factionTones';
import type { SupportRow } from './supportList';
import { DS_COLORS, DS_RADII } from './designSystem';
import { SKILLS_ENABLED } from '../core/class/classRules';

export type InspectorTab = 'stats' | 'gear' | 'supports';

export const INSPECTOR_TABS: ReadonlyArray<{ id: InspectorTab; label: string }> = [
  { id: 'stats', label: 'Stats' },
  { id: 'gear', label: SKILLS_ENABLED ? 'Gear & Skills' : 'Gear' }, // skills off like FE12 (PLAN 224)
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
  /**
   * Fixed number of equal slots that fill the column's height, so the last
   * slot ends on the same line as the item list beside it (owner 2026-12-13;
   * a unit has at most 2 skills). Without it the list just stacks.
   */
  slots?: number;
}> = ({ skills, tone, slots }) => {
  const fill = slots !== undefined;
  const cardStyle: React.CSSProperties = {
    backgroundColor: tone.box,
    border: `1px solid ${tone.hairline}`,
    borderRadius: DS_RADII.panel,
    padding: fill ? '8px 12px' : '10px 14px',
    boxSizing: 'border-box',
    ...(fill ? { flex: 1, minHeight: 0, overflow: 'hidden' } : {}),
  };
  const empties = fill ? Math.max(0, slots - skills.length) : 0;
  return (
    <div
      data-testid="inspector-skills"
      style={{ display: 'flex', flexDirection: 'column', gap: fill ? 4 : 8, ...(fill ? { flex: 1, minHeight: 0, contain: 'size' } : {}) }}
    >
      {!fill && skills.length === 0 && <div style={emptyStyle}>—</div>}
      {skills.map((skill) => (
        <div key={skill.id} style={cardStyle}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>✦ {skill.name}</div>
          {skill.description && (
            <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 4, lineHeight: 1.4 }}>{skill.description}</div>
          )}
        </div>
      ))}
      {Array.from({ length: empties }).map((_, idx) => (
        <div
          key={`empty-s-${idx}`}
          style={{ ...cardStyle, borderStyle: 'dashed', backgroundColor: tone.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5b6b85', fontSize: 13 }}
        >
          —
        </div>
      ))}
    </div>
  );
};

const cell: React.CSSProperties = { padding: '6px 10px', textAlign: 'left', verticalAlign: 'middle' };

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
            <td style={{ ...cell, fontWeight: 700 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {row.avatarUrl ? (
                  <img
                    src={row.avatarUrl}
                    alt=""
                    style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: DS_RADII.medium, flexShrink: 0, display: 'block' }}
                  />
                ) : (
                  <span style={{ width: 36, height: 36, borderRadius: DS_RADII.medium, backgroundColor: tone.tile, flexShrink: 0 }} />
                )}
                <span style={{ minWidth: 0 }}>{row.partnerName}</span>
              </span>
            </td>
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
