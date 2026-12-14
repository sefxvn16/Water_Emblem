import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { initialChapterData, type ExtendedUnitState } from '../../src/core/data/chapterData';
import { getClassDefinition } from '../../src/core/class/classRules';
import { gainWeaponExp } from '../../src/core/combat/weaponExp';
import { DS_Z } from '../../src/ui/designSystem';
import { weaponRankRows } from '../../src/ui/weaponRankRows';

function twoWeaponUnit(): ExtendedUnitState {
  const entry = structuredClone(initialChapterData.units).find(
    (u) => (getClassDefinition(u.unit.classId)?.usableWeapons.length ?? 0) === 2,
  );
  if (!entry) throw new Error('no unit with two weapon types');
  return entry;
}

describe('weapon ranks in the unit inspector (PLAN item 231)', () => {
  it('lists one rank row per usable weapon type with progress to the next rank', () => {
    const unit = twoWeaponUnit();
    const types = getClassDefinition(unit.unit.classId)?.usableWeapons ?? [];
    const first = types[0] ?? '';
    const before = weaponRankRows(unit);
    expect(before).toHaveLength(2);
    const rank = unit.unit.weaponRanks?.[first] ?? 'E';
    expect(before[0]?.value.startsWith(rank)).toBe(true);

    const trained = weaponRankRows(gainWeaponExp({ ...unit, unit: { ...unit.unit, weaponRanks: { ...unit.unit.weaponRanks, [first]: 'D' }, weaponExp: {} } }, first, 12));
    expect(trained[0]).toEqual({ label: `${first.charAt(0).toUpperCase()}${first.slice(1)}:`, value: 'D · 12/45' });
  });

  it('shows rank A without progress', () => {
    const unit = twoWeaponUnit();
    const first = getClassDefinition(unit.unit.classId)?.usableWeapons[0] ?? '';
    const maxed = weaponRankRows({ ...unit, unit: { ...unit.unit, weaponRanks: { [first]: 'A' } } });
    expect(maxed[0]?.value).toBe('A');
  });
});

describe('HUD buttons sit under popups (PLAN item 233)', () => {
  it('the HUD layer is below every popup layer and the cluster uses it', () => {
    const popupLayers = Object.entries(DS_Z).filter(([key]) => key !== 'hud').map(([, z]) => z);
    expect(DS_Z.hud).toBeLessThan(Math.min(...popupLayers));
    const menu = readFileSync(join(__dirname, '../../src/ui/BattleSettingsMenu.tsx'), 'utf-8');
    const cluster = menu.slice(menu.indexOf('data-hud-cluster'), menu.indexOf('data-hud-cluster') + 300);
    expect(cluster).toContain('zIndex: DS_Z.hud');
  });
});
