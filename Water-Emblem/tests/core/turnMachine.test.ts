import { describe, it, expect } from 'vitest';
import { createActor } from 'xstate';
import { turnMachine } from '../../src/core/turn/turnMachine';
import { TurnManager } from '../../src/core/turn/turnManager';
import type { GridUnit, MoveTileResult } from '../../src/core/grid/types';

const unit = (id: string, faction: 'player' | 'enemy', x: number): GridUnit => ({
  id,
  name: id,
  faction,
  position: { x, y: 0 },
  mov: 4,
  moveType: 'foot',
  hasActed: false,
});

const units = (): GridUnit[] => [unit('marth', 'player', 0), unit('jagen', 'player', 1), unit('pirate', 'enemy', 6)];

const reach = (x: number, y: number): Map<string, MoveTileResult> =>
  new Map([[`${x},${y}`, { position: { x, y }, costRemaining: 1, path: [{ x, y }] }]]);

describe('Vòng phase bằng XState (PLAN 59)', () => {
  it('vòng phase chạy qua máy trạng thái XState và lệnh sai phase bị bỏ qua', () => {
    const manager = new TurnManager(units());
    expect(manager.getPhase()).toBe('player_phase');

    manager.switchPhase('enemy_phase');
    expect(manager.getPhase()).toBe('enemy_phase');
    expect(manager.getState().activePhase).toBe('enemy_phase');

    // Player commands do not exist in the enemy phase.
    expect(manager.selectUnit('marth', reach(0, 1))).toBe(false);
    expect(manager.getState().selectedUnitId).toBeNull();
    // Pressing End Turn again during the enemy phase changes nothing.
    manager.switchPhase('enemy_phase');
    expect(manager.getState().turnNumber).toBe(1);

    manager.switchPhase('player_phase');
    expect(manager.getPhase()).toBe('player_phase');
    expect(manager.getState().turnNumber).toBe(2);
    // A second "end enemy phase" cannot skip a turn.
    manager.switchPhase('player_phase');
    expect(manager.getState().turnNumber).toBe(2);
  });

  it('bắt đầu Enemy Phase reset quân địch và Player Phase reset quân ta', () => {
    const start = units().map((u) => ({ ...u, hasActed: true, hasTraded: true }));
    const manager = new TurnManager(start);
    manager.switchPhase('enemy_phase');
    let state = manager.getState();
    expect(state.units.find((u) => u.id === 'pirate')?.hasActed).toBe(false);
    expect(state.units.find((u) => u.id === 'marth')?.hasActed).toBe(true);

    manager.switchPhase('player_phase');
    state = manager.getState();
    expect(state.units.find((u) => u.id === 'marth')).toMatchObject({ hasActed: false, hasTraded: false, hasStored: false });
    // The objects handed in are untouched.
    expect(start[0]!.hasActed).toBe(true);
  });

  it('khôi phục bản lưu ở Enemy Phase đặt máy về đúng trạng thái', () => {
    const manager = new TurnManager(units());
    manager.restoreState({ turnNumber: 5, activePhase: 'enemy_phase' }, units());
    expect(manager.getPhase()).toBe('enemy_phase');
    expect(manager.getState().turnNumber).toBe(5);
    expect(manager.selectUnit('marth', reach(0, 1))).toBe(false);

    manager.restoreState({ turnNumber: 2, activePhase: 'player_phase' }, units());
    expect(manager.getPhase()).toBe('player_phase');
    expect(manager.selectUnit('marth', reach(0, 1))).toBe(true);
  });

  it('di chuyển ngoài vùng đi được hoặc chưa chọn quân thì bị từ chối', () => {
    const manager = new TurnManager(units());
    expect(manager.moveSelectedUnit({ x: 0, y: 1 })).toBe(false);
    expect(manager.waitSelectedUnit()).toBe(false);
    expect(manager.selectUnit('pirate', reach(6, 1))).toBe(false);
    expect(manager.selectUnit('marth', reach(0, 1))).toBe(true);
    expect(manager.moveSelectedUnit({ x: 3, y: 3 })).toBe(false);
    expect(manager.moveSelectedUnit({ x: 0, y: 1 })).toBe(true);
    expect(manager.getSelectedUnit()?.position).toEqual({ x: 0, y: 1 });
  });

  it('Auto End Turn qua máy: quân cuối chờ thì sang Enemy Phase, tắt thì không', () => {
    const actor = createActor(turnMachine, { input: { units: units() } }).start();
    actor.send({ type: 'SET_AUTO_END_TURN', enabled: true });
    for (const id of ['marth', 'jagen']) {
      actor.send({ type: 'SELECT_UNIT', unitId: id, reachableTiles: new Map() });
      actor.send({ type: 'WAIT_UNIT' });
    }
    expect(actor.getSnapshot().value).toBe('enemy_phase');

    const off = createActor(turnMachine, { input: { units: units() } }).start();
    for (const id of ['marth', 'jagen']) {
      off.send({ type: 'SELECT_UNIT', unitId: id, reachableTiles: new Map() });
      off.send({ type: 'WAIT_UNIT' });
    }
    expect(off.getSnapshot().value).toBe('player_phase');
    off.send({ type: 'SET_AUTO_END_TURN', enabled: true });
    off.send({ type: 'CHECK_AUTO_END' });
    expect(off.getSnapshot().value).toBe('enemy_phase');
  });
});
