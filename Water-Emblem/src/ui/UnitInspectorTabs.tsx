// Tab strip and the Skills / Supports parts of the fixed-size unit
// details panel (PLAN item 221). The tabs are not <button>s: the panel's
// only button stays Close (design-system/A1).
import React from 'react';
import type { FactionTone } from '../core/grid/factionTones';
import { activeSupportTotal, SUPPORT_RANK_BONUSES, type SupportRank, type SupportRow } from './supportList';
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

const bonusText = (b: { hit: number; avoid: number; crit: number }, dodge: number) =>
  `Hit +${b.hit} · Avo +${b.avoid}${b.crit ? ` · Crit +${b.crit}` : ''}${dodge ? ` · Dodge +${dodge}` : ''}`;

const RANK_C = SUPPORT_RANK_BONUSES.find((b) => b.rank === 'C');

const RankCell: React.FC<{ rank: SupportRank | null; points: number; nextAt: number | null }> = ({ rank, points, nextAt }) => {
  if (rank === null) return <td style={{ ...cell, color: '#5b6b85' }}>—</td>;
  return (
    <td style={cell}>
      <span style={{ fontWeight: 800, fontSize: 16, color: rank === '—' ? '#5b6b85' : '#facc15' }}>{rank}</span>
      <span style={{ marginLeft: 8, fontSize: 12, color: DS_COLORS.inspectorLabel }}>{nextAt === null ? points : `${points}/${nextAt}`}</span>
    </td>
  );
};

// Supports are one-way per direction (FE11/FE12), so each partner row shows
// both: what the partner gives this unit, and what this unit gives the partner.
export const SupportsTab: React.FC<{ rows: readonly SupportRow[]; tone: FactionTone }> = ({ rows, tone }) => {
  if (rows.length === 0) return <div data-testid="inspector-supports" style={emptyStyle}>—</div>;
  const now = activeSupportTotal(rows);
  return (
    <div data-testid="inspector-supports">
      <div data-testid="support-active-total" style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '4px 10px 10px' }}>
        <span style={{ color: DS_COLORS.mutedGold, fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase' }}>Bonus now</span>
        <span style={{ fontWeight: 700, fontSize: 15, color: now ? '#4ade80' : '#5b6b85' }}>
          {now ? bonusText(now, now.dodge) : '—'}
        </span>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
        <thead>
          <tr style={{ color: DS_COLORS.mutedGold, fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase' }}>
            <th style={cell}>Partner</th>
            <th style={cell}>Gives you</th>
            <th style={cell}>You give</th>
            <th style={cell}>In range</th>
            <th style={cell}>You get</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const active = Boolean(row.inRange && row.bonus);
            return (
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
                <RankCell rank={row.receives ? row.rank : null} points={row.points} nextAt={row.nextAt} />
                <RankCell rank={row.gives ? row.gives.rank : null} points={row.gives?.points ?? 0} nextAt={row.gives?.nextAt ?? null} />
                <td style={{ ...cell, color: row.inRange ? '#4ade80' : DS_COLORS.inspectorLabel }}>
                  {row.inRange === null ? '—' : row.inRange ? '✓' : '✗'}
                </td>
                <td style={{ ...cell, color: active ? '#4ade80' : '#7b8aa3' }}>
                  {row.bonus ? bonusText(row.bonus, row.critAvoid)
                    : row.receives && row.nextAt !== null && RANK_C ? `C: ${bonusText(RANK_C, RANK_C.dodge)}` : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div data-testid="support-rank-bonuses" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, padding: '10px 10px 2px', borderTop: `1px solid ${tone.hairline}`, fontSize: 12.5 }}>
        {SUPPORT_RANK_BONUSES.map((b) => (
          <span key={b.rank} style={{ color: DS_COLORS.inspectorLabel }}>
            <span style={{ fontWeight: 800, color: '#facc15', marginRight: 6 }}>{b.rank}</span>
            {bonusText(b, b.dodge)}
          </span>
        ))}
      </div>
    </div>
  );
};
