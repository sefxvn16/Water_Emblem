import React, { useEffect, useRef, useState } from 'react';
import itemsJson from '../../data/items.json' with { type: 'json' };
import { calculateDisplayedCombatStats } from '../core/combat/calculator';
import { calculateSupportBonus } from '../core/combat/support';
import { listSupports } from './supportList';
import { getClassDefinition, skillIdsOf, SKILLS_ENABLED } from '../core/class/classRules';
import { SKILLS } from '../core/combat/skills';
import type { ExtendedUnitState } from '../core/data/chapterData';
import { getFactionTone } from '../core/grid/factionTones';
import type { Position } from '../core/grid/types';
import { defaultTerrainRegistry } from '../core/grid/terrain';
import { DS_COLORS, DS_FONTS, DS_RADII, DS_Z } from './designSystem';
import { getItemDisplayName, getItemIcon } from './itemIcon';
import { GearRow, SectionTitle, StatRow } from './UnitInspectorParts';
import { INSPECTOR_HEIGHT, INSPECTOR_WIDTH, inspectorScale } from './inspectorScale';
import { InspectorTabStrip, SkillsTab, SupportsTab, type InspectorTab } from './UnitInspectorTabs';
import { statsWithHeld } from '../core/combat/heldBonus';
import { weaponRankRows } from './weaponRankRows';

interface UnitInspectorWindowProps {
  unit: ExtendedUnitState;
  allUnits: readonly ExtendedUnitState[];
  terrainId: string;
  tile: Position;
  onClose: () => void;
}

export const UnitInspectorWindow: React.FC<UnitInspectorWindowProps> = ({
  unit: u,
  allUnits,
  terrainId,
  onClose,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<InspectorTab>('stats');
  const [scale, setScale] = useState(() =>
    typeof window === 'undefined' ? 1 : inspectorScale(window.innerWidth, window.innerHeight),
  );

  useEffect(() => {
    const onResize = () => setScale(inspectorScale(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const shownAt = performance.now();
    const onMouseDown = (event: MouseEvent | TouchEvent) => {
      if (event.timeStamp < shownAt) return;
      if (event.target instanceof Node && rootRef.current && !rootRef.current.contains(event.target)) {
        onClose();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('touchstart', onMouseDown, { passive: true });
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('touchstart', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const units = allUnits.map((item) => item.unit);
  const combat = calculateDisplayedCombatStats(u.unit, statsWithHeld(u.stats, u.inventory, u.weapon), u.weapon, terrainId, defaultTerrainRegistry, units);
  const hoveredTerrain = defaultTerrainRegistry.get(terrainId);
  const sup = u.unit.faction === 'player' ? calculateSupportBonus(u.unit, units) : null;
  const hasSupport = Boolean(sup && (sup.hit > 0 || sup.avoid > 0 || sup.crit > 0));
  const className = getClassDefinition(u.unit.classId)?.name ?? u.unit.classId ?? '—';
  const skillNames = skillIdsOf(u).map((id) => SKILLS[id]).filter((s) => s !== undefined);
  // Faction tone (treatment B): muted faction-tinted panel + accent + chip.
  const tone = getFactionTone(u.unit.faction, u.unit.isReinforcement);

  // Separate inventory into weapons and items
  const inventoryItems = u.inventory.map((entry) => {
    const def = itemsJson.items.find((item) => item.id === entry.itemId);
    return {
      id: entry.itemId,
      name: def?.name ?? getItemDisplayName(entry.itemId),
      type: def?.type ?? 'item',
      uses: entry.uses,
    };
  });

  const equippedInv = u.weapon ? u.inventory.find((inv) => inv.itemId === u.weapon!.id) : undefined;
  const weaponList: Array<{ name: string; uses: number | string; icon: string }> = u.weapon
    ? [
        {
          name: u.weapon.name,
          uses: equippedInv ? equippedInv.uses : (u.weapon.maxUses ?? 40),
          icon: getItemIcon(u.weapon.id, u.weapon.type),
        },
      ]
    : [];

  const itemList: Array<{ name: string; uses: number | string; icon: string }> = [];

  let equippedSkipped = false;
  for (const inv of inventoryItems) {
    const isWeapon = ['sword', 'lance', 'axe', 'bow', 'staff'].includes(inv.type);
    // The equipped weapon already heads the list; skip its own inventory
    // entry so slot 1 is not shown twice (PLAN item 82). A second copy of
    // the same weapon still shows.
    if (isWeapon && !equippedSkipped && inv.id === u.weapon?.id) {
      equippedSkipped = true;
      continue;
    }
    const entry = {
      name: inv.name,
      uses: inv.uses,
      icon: getItemIcon(inv.id, inv.type),
    };
    if (isWeapon && weaponList.length < 4) {
      weaponList.push(entry);
    } else {
      itemList.push(entry);
    }
  }

  const hpPct = u.stats.maxHp > 0 ? Math.min(100, (u.stats.hp / u.stats.maxHp) * 100) : 0;

  const supportRows = u.unit.faction === 'player' ? listSupports(u.unit, units, (id) => allUnits.find((e) => e.unit.id === id)?.avatarUrl) : [];

  return (
    <div
      ref={rootRef}
      data-testid="inspector"
      role="dialog"
      aria-label={`${u.unit.name} details`}
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        // PLAN item 221: one fixed design size, scaled evenly to fit.
        transform: `translate(-50%, -50%) scale(${scale})`,
        width: INSPECTOR_WIDTH,
        height: INSPECTOR_HEIGHT,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxSizing: 'border-box',
        zIndex: DS_Z.inspector,
        backgroundColor: tone.panel,
        border: `1px solid ${DS_COLORS.inspectorFrame}`,
        borderRadius: DS_RADII.xlarge,
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        color: '#f8fafc',
        fontSize: '13.5px',
        lineHeight: 1.45,
      }}
    >
      {/* Header: portrait, identity, HP, faction chip, tabs, close */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 12px 6px 16px', borderBottom: `1px solid ${tone.hairline}`, flexShrink: 0 }}>
        <div
          style={{
            // Owner 2026-12-13: the portrait runs from the top of the title line
            // down to the bottom of the HP bar.
            alignSelf: 'stretch',
            aspectRatio: '1 / 1',
            // PLAN item 236: Safari on iPhone gives a stretched aspect-ratio box no
            // width, so the portrait vanished; a set width keeps it on every browser.
            width: 76,
            position: 'relative',
            flexShrink: 0,
            backgroundColor: tone.track,
            borderRadius: DS_RADII.large,
            border: `1px solid ${DS_COLORS.inspectorFrame}`,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {u.avatarUrl ? (
            <img src={u.avatarUrl} alt={u.unit.name} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <span style={{ fontSize: '22px' }}>👤</span>
          )}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 10.5, fontWeight: 600, letterSpacing: 3, textTransform: 'uppercase', color: DS_COLORS.mutedGold }}>
              Unit Details
            </h3>
            <span
              data-testid="inspector-chip"
              style={{
                fontSize: '10.5px',
                padding: '0 8px',
                borderRadius: '10px',
                fontWeight: 500,
                backgroundColor: tone.chipBg,
                color: tone.chipText,
                border: `1px solid ${tone.chipBorder}`,
                flexShrink: 0,
              }}
            >
              {tone.label}
            </span>
          </div>
          <div style={{ fontFamily: DS_FONTS.serif, fontSize: 19, fontWeight: 'bold', lineHeight: 1.15, overflowWrap: 'break-word', marginTop: 2 }}>
            {u.unit.name}
          </div>
          <div style={{ fontSize: 12, color: DS_COLORS.inspectorLabel, marginTop: 1 }}>
            {className} · LV {u.level} · EXP {u.exp < 100 ? u.exp : '--'}
          </div>
          <div
            style={{
              marginTop: 4,
              width: 220,
              maxWidth: '100%',
              height: '12px',
              backgroundColor: tone.track,
              border: `1px solid ${tone.hairline}`,
              borderRadius: DS_RADII.medium,
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <div style={{ height: '100%', width: `${hpPct}%`, background: 'linear-gradient(90deg, #16a34a, #22c55e)' }} />
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                fontWeight: 'bold',
                color: '#fff',
              }}
            >
              HP {u.stats.hp} / {u.stats.maxHp}
            </span>
          </div>
        </div>
        <InspectorTabStrip active={tab} onPick={setTab} tone={tone} />
        <button
          onClick={onClose}
          aria-label="Close unit details"
          style={{
            width: '44px',
            height: '44px',
            minWidth: '44px',
            padding: 0,
            flexShrink: 0,
            fontSize: '15px',
            lineHeight: 1,
            backgroundColor: 'transparent',
            border: `1px solid ${tone.hairline}`,
            borderRadius: DS_RADII.medium,
            color: DS_COLORS.inspectorLabel,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
          }}
        >
          ✕
        </button>
      </div>

      {/* PLAN item 221 (owner pick T2): every tab stays in the page, only the
      chosen one shows, so the panel text is the same whichever tab is open. */}
      <div
        role="tabpanel"
        data-testid="inspector-panel-stats"
        style={{
          display: tab === 'stats' ? 'grid' : 'none',
          // Three equal columns on one row grid (owner, 2026-12-13): every
          // column starts on the same edge and each row sits at the same height.
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          columnGap: 24,
          alignItems: 'start',
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '10px 16px 12px',
        }}
      >
            <div data-testid="inspector-col-combat" style={{ minWidth: 0 }}>
              <SectionTitle>Combat</SectionTitle>
              <StatRow pad={4} oneLine label="Atk:" value={combat.atk} tone={tone} />
              <StatRow pad={4} oneLine label="Hit:" value={combat.hit} tone={tone} />
              <StatRow pad={4} oneLine label="Avo:" value={combat.avoid} tone={tone} />
              <StatRow pad={4} oneLine label="Crit:" value={combat.crit} tone={tone} />
              <StatRow pad={4} oneLine label="AS:" value={combat.as} tone={tone} />
              <StatRow
                pad={4}
                oneLine
                label="Eff:"
                value={u.weapon?.effectiveAgainst?.length ? u.weapon.effectiveAgainst.join(', ') : '—'}
                valueColor="#9ca3af"
                divider={false}
                tone={tone}
              />
            </div>
            <div data-testid="inspector-col-attributes" style={{ minWidth: 0 }}>
              <SectionTitle>Attributes</SectionTitle>
              <StatRow pad={4} oneLine label="Str:" value={u.stats.str} tone={tone} />
              <StatRow pad={4} oneLine label="Skl:" value={u.stats.skill} tone={tone} />
              <StatRow pad={4} oneLine label="Spd:" value={u.stats.spd} tone={tone} />
              <StatRow pad={4} oneLine label="Lck:" value={u.stats.lck} tone={tone} />
              <StatRow pad={4} oneLine label="Mag:" value={u.stats.mag} tone={tone} />
              <StatRow pad={4} oneLine label="Def:" value={u.stats.def} tone={tone} />
              <StatRow pad={4} oneLine label="Res:" value={u.stats.res} divider={false} tone={tone} />
            </div>
            <div data-testid="inspector-box-vitals" style={{ minWidth: 0 }}>
              <SectionTitle>Vitals</SectionTitle>
              <StatRow pad={4} oneLine label="Max HP:" value={u.stats.maxHp} tone={tone} />
              <StatRow
                pad={4}
                oneLine
                label="Move:"
                value={u.unit.mov}
                divider={Boolean(hasSupport || hoveredTerrain)}
                tone={tone}
              />
              {hasSupport && sup && (
                <StatRow
                  pad={4}
                  oneLine
                  label="Support:"
                  value={`Hit +${sup.hit} · Avo +${sup.avoid}${sup.crit > 0 ? ` · Crit +${sup.crit}` : ''}`}
                  valueColor="#bfdbfe"
                  divider={Boolean(hoveredTerrain)}
                  tone={tone}
                />
              )}
              {hoveredTerrain && (
                <StatRow
                  pad={4}
                  oneLine
                  label={`${hoveredTerrain.name}:`}
                  value={`Def +${hoveredTerrain.defenseBonus} · Avo +${hoveredTerrain.avoidBonus}%`}
                  valueColor="#cbd5e1"
                  tone={tone}
                />
              )}
              {weaponRankRows(u).map((row, i, rows) => (
                <StatRow key={row.label} pad={4} oneLine label={row.label} value={row.value} divider={i < rows.length - 1} tone={tone} />
              ))}
            </div>
      </div>
      <div
        role="tabpanel"
        data-testid="inspector-panel-gear"
        style={{ display: tab === 'gear' ? 'grid' : 'none', gridTemplateColumns: `repeat(${SKILLS_ENABLED ? 3 : 2}, minmax(0, 1fr))`, columnGap: 16, flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 16px 12px' }}
      >
            {/* Owner 2026-12-13: three equal columns like the Stats tab; every
                column ends on the same bottom line. */}
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <SectionTitle>Weapons</SectionTitle>
              <div data-testid="inspector-weapons" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {weaponList.slice(0, 4).map((w, idx) => (
                  <GearRow key={idx} entry={w} tone={tone} />
                ))}
                {weaponList.length < 4 &&
                  Array.from({ length: 4 - weaponList.length }).map((_, idx) => <GearRow key={`empty-w-${idx}`} tone={tone} />)}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <SectionTitle>Items</SectionTitle>
              <div data-testid="inspector-items" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {itemList.slice(0, 4).map((it, idx) => (
                  <GearRow key={idx} entry={it} tone={tone} />
                ))}
                {itemList.length < 4 &&
                  Array.from({ length: 4 - itemList.length }).map((_, idx) => <GearRow key={`empty-i-${idx}`} tone={tone} />)}
              </div>
            </div>
            {SKILLS_ENABLED && (
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <SectionTitle>Skills</SectionTitle>
                <SkillsTab slots={2} skills={skillNames.map((s) => ({ id: s.id, name: s.name, description: s.description }))} tone={tone} />
              </div>
            )}
      </div>
      <div
        role="tabpanel"
        data-testid="inspector-panel-supports"
        style={{ display: tab === 'supports' ? 'block' : 'none', gap: 16, flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 16px 12px' }}
      >
        <SupportsTab rows={supportRows} tone={tone} />
      </div>
    </div>
  );
};
