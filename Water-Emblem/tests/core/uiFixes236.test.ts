import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeMoveAttackFringeKeys } from '../../src/core/grid/threatRange';
import { ROTATE_OVERLAY_CSS } from '../../src/ui/RotateDeviceOverlay';

// PLAN item 236: fixes after the owner's phone play test on 2026-12-14.
const source = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('PLAN 236 UI fixes', () => {
  it('a selected ally gets a red edge of the tiles it could strike beyond its move area', () => {
    const moveTiles = [{ x: 2, y: 2 }, { x: 3, y: 2 }];
    const fringe = computeMoveAttackFringeKeys(moveTiles, () => [{ min: 1, max: 1 }], { width: 6, height: 6 });
    expect([...fringe].sort()).toEqual(['1,2', '2,1', '2,3', '3,1', '3,3', '4,2'].sort());
    // Bows (range 2 only) skip the adjacent ring; tiles off the map are left out.
    const bow = computeMoveAttackFringeKeys([{ x: 0, y: 0 }], () => [{ min: 2, max: 2 }], { width: 6, height: 6 });
    expect([...bow].sort()).toEqual(['0,2', '1,1', '2,0']);
  });

  it('asks a phone held upright to turn sideways, by CSS so it follows the turn', () => {
    expect(ROTATE_OVERLAY_CSS).toMatch(/@media \(orientation: portrait\) and \(pointer: coarse\)/);
    expect(ROTATE_OVERLAY_CSS).toMatch(/\.we-rotate-overlay \{ display: none; \}/);
    expect(source('src/App.tsx')).toContain('<RotateDeviceOverlay />');
  });

  it('shows the reward popup only after the village text is done or skipped', () => {
    expect(source('src/app/BattleWindows.tsx')).toMatch(/rewardPopups\.length > 0 && !activeVillageDialogue &&/);
  });

  it('keeps the terrain box bottom-left and moves it only off a covered or close tile', () => {
    const win = source('src/ui/TerrainInfoWindow.tsx');
    expect(win).toContain("useRef<PhoneCardSide>('left')");
    expect(win).toContain('nextPhoneCardSide(sideRef.current, [rect]');
  });

  it('unit details: no coloured bar on top, and the portrait has a set width', () => {
    const win = source('src/ui/UnitInspectorWindow.tsx');
    expect(win).not.toContain('inspector-accent');
    expect(win).toMatch(/aspectRatio: '1 \/ 1',[\s\S]{0,200}width: 76,/);
  });
});
