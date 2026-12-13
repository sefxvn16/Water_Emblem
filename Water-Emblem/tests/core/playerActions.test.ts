// PLAN item 55: player actions are pure core functions (src/core/turn/playerActions.ts
// plus TurnManager for wait and walking back). None writes into the board it gets.
import { describe, it, expect } from 'vitest';
import {
  adoptTurnUnits,
  promotePlayerUnit,
  resolvePlayerAttack,
  toggleMounted,
  useHealingItem,
} from '../../src/core/turn/playerActions';
import { TurnManager } from '../../src/core/turn/turnManager';
import { chapter01Data, type ExtendedUnitState } from '../../src/core/data/chapterData';
import { calculateCombatForecast, getManhattanDistance } from '../../src/core/combat/calculator';
import { SeededRNG } from '../../src/core/combat/rng';
import { defaultTerrainRegistry } from '../../src/core/grid/terrain';
import { getTerrainAt } from '../../src/core/grid/pathfinding';
import talysMapRaw from '../../data/maps/chapter_01_talys.json';
import itemsJson from '../../data/items.json';
import type { MapData, MoveTileResult, Position } from '../../src/core/grid/types';
import type { ItemDefinition, UnitCombatStats } from '../../src/core/combat/types';

const mapData = talysMapRaw as MapData;
const items = itemsJson.items as ItemDefinition[];
const itemById = new Map(items.map((i) => [i.id, i]));
const vulnerary = itemById.get('vulnerary')!;

interface Keep { id: string; at?: Position; stats?: Partial<UnitCombatStats>; patch?: Partial<ExtendedUnitState> }

function board(keep: readonly Keep[]): ExtendedUnitState[] {
  const wanted = new Map(keep.map((k) => [k.id, k]));
  if (!wanted.has('marth')) wanted.set('marth', { id: 'marth' });
  return structuredClone(chapter01Data.units).map((entry) => {
    const k = wanted.get(entry.unit.id);
    if (!k) return { ...entry, unit: { ...entry.unit, isDead: true } };
    return {
      ...entry,
      ...k.patch,
      unit: { ...entry.unit, position: k.at ?? entry.unit.position, hasActed: false },
      stats: { ...entry.stats, ...k.stats },
    };
  });
}

const unit = (units: readonly ExtendedUnitState[], id: string) => units.find((u) => u.unit.id === id)!;

function attack(units: ExtendedUnitState[], attackerId: string, defenderId: string, seed: number) {
  const a = unit(units, attackerId);
  const d = unit(units, defenderId);
  const forecast = calculateCombatForecast(
    a.unit, a.stats, a.weapon, d.unit, d.stats, d.weapon,
    getManhattanDistance(a.unit.position, d.unit.position), defaultTerrainRegistry,
    getTerrainAt(a.unit.position, mapData) ?? 'plain', getTerrainAt(d.unit.position, mapData) ?? 'plain',
  );
  return resolvePlayerAttack({
    units, forecast, attackerId, defenderId,
    rng: new SeededRNG(seed), itemById, items, chapter: chapter01Data, dialogues: {},
    gold: 0, villageStates: {}, objective: chapter01Data.objective,
    lordUnitId: chapter01Data.lordUnitId, turnNumber: 2,
  });
}

describe('player actions in core (PLAN 55)', () => {
  it('tấn công giải trong core bằng RNG có seed và không sửa bàn cờ đầu vào', () => {
    const units = board([{ id: 'gazzak' }, { id: 'jagen', at: { x: 12, y: 8 } }, { id: 'enemy_pirate_9', at: { x: 13, y: 8 } }]);
    const snapshot = structuredClone(units);
    const first = attack(units, 'jagen', 'enemy_pirate_9', 7)!;
    const second = attack(structuredClone(snapshot), 'jagen', 'enemy_pirate_9', 7)!;
    expect(first).not.toBeNull();
    expect(units).toEqual(snapshot);
    expect(first.hpBefore).toEqual({ attacker: unit(snapshot, 'jagen').stats.hp, defender: unit(snapshot, 'enemy_pirate_9').stats.hp });
    expect(first.units.map((u) => [u.unit.id, u.stats.hp, u.unit.isDead])).toEqual(second.units.map((u) => [u.unit.id, u.stats.hp, u.unit.isDead]));
    expect(first.logs[0]).toContain('ENGAGEMENT');
    expect(first.chapterOutcome).toBe('ongoing');
    expect(unit(first.units, 'enemy_pirate_9').stats.hp).toBeLessThan(unit(snapshot, 'enemy_pirate_9').stats.hp);
  });

  it('tấn công hạ địch thì địch chết và người đánh nhặt đồ rơi', () => {
    const units = board([
      { id: 'gazzak' },
      { id: 'jagen', at: { x: 12, y: 8 }, stats: { hp: 40, maxHp: 40, str: 30, skill: 30, spd: 30, lck: 30 } },
      { id: 'enemy_pirate_9', at: { x: 13, y: 8 }, stats: { hp: 1, def: 0, spd: 0, lck: 0 }, patch: { dropItemId: 'vulnerary' } },
    ]);
    const result = attack(units, 'jagen', 'enemy_pirate_9', 3)!;
    expect(unit(result.units, 'enemy_pirate_9').unit.isDead).toBe(true);
    expect(result.defeatEvents).toContainEqual(expect.objectContaining({ type: 'item_gained', unitId: 'jagen', itemId: 'vulnerary' }));
    expect(result.chapterOutcome).toBe('ongoing');
  });

  it('lord tấn công rồi bị phản đòn hạ thì kết quả chương là thua', () => {
    const units = board([
      { id: 'gazzak' },
      { id: 'marth', at: { x: 12, y: 8 }, stats: { hp: 1, def: 0, spd: 0, lck: 0 } },
      { id: 'enemy_pirate_9', at: { x: 13, y: 8 }, stats: { hp: 60, maxHp: 60, str: 30, skill: 30, spd: 30, def: 30 } },
    ]);
    const result = attack(units, 'marth', 'enemy_pirate_9', 5)!;
    expect(unit(result.units, 'marth').unit.isDead).toBe(true);
    expect(result.chapterOutcome).toBe('defeat');
  });

  it('dùng thuốc hồi máu trả bàn cờ mới, trừ một lần dùng, không đổi đầu vào', () => {
    const units = board([{ id: 'marth', stats: { hp: 5 }, patch: { inventory: [{ itemId: 'vulnerary', uses: 3 }] } }]);
    const snapshot = structuredClone(units);
    const used = useHealingItem(units, 'marth', vulnerary)!;
    expect(units).toEqual(snapshot);
    expect(unit(used.units, 'marth').stats.hp).toBe(Math.min(unit(snapshot, 'marth').stats.maxHp, 5 + vulnerary.healAmount!));
    expect(unit(used.units, 'marth').inventory.find((i) => i.itemId === 'vulnerary')?.uses).toBe(2);
    expect(used.log).toContain('Vulnerary');
    expect(useHealingItem(units, 'marth', itemById.get('iron_sword')!)).toBeNull();
  });

  it('thăng cấp bằng Master Seal từ cấp 10, dùng hết ấn, từ chối khi chưa đủ cấp hoặc không có ấn (PLAN 224)', () => {
    const sealed = (level: number) => board([{ id: 'marth', patch: { level } }]).map((e) => (e.unit.id === 'marth'
      ? { ...e, inventory: [...e.inventory, { itemId: 'master_seal', uses: 1 }] } : e));
    expect(promotePlayerUnit(board([{ id: 'marth', patch: { level: 10 } }]), 'marth', 'warlord')).toBeNull();
    const units = sealed(10);
    const snapshot = structuredClone(units);
    const promoted = promotePlayerUnit(units, 'marth', 'warlord')!;
    expect(units).toEqual(snapshot);
    expect(unit(promoted.units, 'marth').unit.classId).toBe('warlord');
    expect(unit(promoted.units, 'marth').level).toBe(1);
    expect(promoted.log).toContain('Warlord');
    expect(unit(promoted.units, 'marth').inventory.some((i) => i.itemId === 'master_seal')).toBe(false);
    expect(promotePlayerUnit(sealed(9), 'marth', 'warlord')).toBeNull();
  });

  it('lên xuống ngựa đổi class mà không sửa đầu vào, quân đã hành động thì không đổi', () => {
    const units = board([{ id: 'cain' }]);
    const snapshot = structuredClone(units);
    const down = toggleMounted(units, 'cain')!;
    expect(units).toEqual(snapshot);
    expect(unit(down.units, 'cain').unit.classId).not.toBe(unit(snapshot, 'cain').unit.classId);
    const up = toggleMounted(down.units, 'cain')!;
    expect(unit(up.units, 'cain').unit.classId).toBe(unit(snapshot, 'cain').unit.classId);
    const acted = units.map((e) => (e.unit.id === 'cain' ? { ...e, unit: { ...e.unit, hasActed: true } } : e));
    expect(toggleMounted(acted, 'cain')).toBeNull();
  });

  it('chờ và hủy di chuyển qua TurnManager tạo object mới và adoptTurnUnits không ghi vào entry cũ', () => {
    const units = board([{ id: 'marth' }]);
    const snapshot = structuredClone(units);
    const marth = unit(units, 'marth');
    const origin = { ...marth.unit.position };
    const dest = { x: origin.x, y: origin.y - 1 };
    const tm = new TurnManager(units.map((u) => u.unit));
    const reach = new Map<string, MoveTileResult>([
      [`${origin.x},${origin.y}`, { position: origin, cost: 0, path: [origin] } as unknown as MoveTileResult],
      [`${dest.x},${dest.y}`, { position: dest, cost: 1, path: [origin, dest] } as unknown as MoveTileResult],
    ]);
    expect(tm.selectUnit('marth', reach)).toBe(true);
    expect(tm.moveSelectedUnit(dest)).toBe(true);
    const moved = adoptTurnUnits(units, tm.getState().units);
    expect(unit(moved, 'marth').unit.position).toEqual(dest);
    expect(units).toEqual(snapshot);
    expect(tm.moveSelectedUnit(origin)).toBe(true);
    expect(unit(adoptTurnUnits(units, tm.getState().units), 'marth').unit.position).toEqual(origin);
    expect(tm.waitSelectedUnit()).toBe(true);
    const waited = adoptTurnUnits(moved, tm.getState().units);
    expect(unit(waited, 'marth').unit.hasActed).toBe(true);
    expect(unit(moved, 'marth').unit.hasActed).toBe(false);
    expect(units).toEqual(snapshot);
  });
});
