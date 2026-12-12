import { assign, setup } from 'xstate';
import type { GridUnit, MoveTileResult, Position } from '../grid/types';

/**
 * Phase loop as an XState v5 machine (PLAN item 59, owner chose XState on 2026-12-12).
 *
 * The machine has exactly two states, `player_phase` and `enemy_phase`. Commands
 * that only make sense in the player phase (select, move, wait, end turn) are
 * declared only on `player_phase`, so in the enemy phase they are ignored instead
 * of corrupting the turn; `END_ENEMY_PHASE` exists only on `enemy_phase`, so a
 * second "end enemy phase" cannot skip a whole turn. Every action builds new
 * objects: no unit object handed in is written to.
 */

export type GamePhase = 'player_phase' | 'enemy_phase';

export interface TurnContext {
  turnNumber: number;
  activePhase: GamePhase;
  selectedUnitId: string | null;
  reachableTiles: Map<string, MoveTileResult> | null;
  units: GridUnit[];
  autoEndTurn: boolean;
}

export type TurnMachineEvent =
  | { type: 'SELECT_UNIT'; unitId: string; reachableTiles: Map<string, MoveTileResult> }
  | { type: 'CANCEL_SELECT' }
  | { type: 'MOVE_UNIT'; targetPos: Position }
  | { type: 'WAIT_UNIT' }
  | { type: 'CHECK_AUTO_END' }
  | { type: 'END_PLAYER_PHASE' }
  | { type: 'END_ENEMY_PHASE' }
  | { type: 'REPLACE_UNITS'; units: GridUnit[] }
  | { type: 'SET_AUTO_END_TURN'; enabled: boolean }
  | { type: 'RESTORE'; turnNumber: number; activePhase: GamePhase; units: GridUnit[] };

export interface TurnMachineInput {
  units: GridUnit[];
}

function selectedUnit(context: TurnContext): GridUnit | undefined {
  if (!context.selectedUnitId) return undefined;
  return context.units.find((u) => u.id === context.selectedUnitId);
}

function playerUnitsLeft(units: GridUnit[]): number {
  return units.filter((u) => u.faction === 'player' && !u.isDead && !u.hasActed).length;
}

function resetFaction(units: GridUnit[], phase: GamePhase): GridUnit[] {
  return units.map((u) => {
    if (u.isDead) return u;
    if (phase === 'player_phase' && u.faction === 'player') {
      return { ...u, hasActed: false, hasTraded: false, hasStored: false };
    }
    if (phase === 'enemy_phase' && u.faction === 'enemy') return { ...u, hasActed: false };
    return u;
  });
}

function markSelectedActed(context: TurnContext): GridUnit[] {
  const id = context.selectedUnitId;
  return context.units.map((u) => (u.id === id ? { ...u, hasActed: true } : u));
}

export const turnMachine = setup({
  types: {
    context: {} as TurnContext,
    events: {} as TurnMachineEvent,
    input: {} as TurnMachineInput,
  },
  guards: {
    canSelect: ({ context, event }) => {
      if (event.type !== 'SELECT_UNIT') return false;
      const unit = context.units.find((u) => u.id === event.unitId);
      return !!unit && unit.faction === 'player' && !unit.isDead && !unit.hasActed;
    },
    canMove: ({ context, event }) => {
      if (event.type !== 'MOVE_UNIT' || !context.reachableTiles || !selectedUnit(context)) return false;
      return context.reachableTiles.has(`${event.targetPos.x},${event.targetPos.y}`);
    },
    hasSelection: ({ context }) => !!selectedUnit(context),
    waitEndsPhase: ({ context }) => {
      if (!context.autoEndTurn || !selectedUnit(context)) return false;
      return playerUnitsLeft(markSelectedActed(context)) === 0;
    },
    allPlayerUnitsDone: ({ context }) => context.autoEndTurn && playerUnitsLeft(context.units) === 0,
    restoresEnemyPhase: ({ event }) => event.type === 'RESTORE' && event.activePhase === 'enemy_phase',
  },
  actions: {
    selectUnit: assign(({ event }) => {
      if (event.type !== 'SELECT_UNIT') return {};
      return { selectedUnitId: event.unitId, reachableTiles: event.reachableTiles };
    }),
    clearSelection: assign({ selectedUnitId: null, reachableTiles: null }),
    moveUnit: assign(({ context, event }) => {
      if (event.type !== 'MOVE_UNIT') return {};
      const id = context.selectedUnitId;
      return {
        units: context.units.map((u) => (u.id === id ? { ...u, position: { ...event.targetPos } } : u)),
      };
    }),
    waitUnit: assign(({ context }) => ({
      units: markSelectedActed(context),
      selectedUnitId: null,
      reachableTiles: null,
    })),
    startEnemyPhase: assign(({ context }) => ({
      activePhase: 'enemy_phase' as const,
      selectedUnitId: null,
      reachableTiles: null,
      units: resetFaction(context.units, 'enemy_phase'),
    })),
    startPlayerPhase: assign(({ context }) => ({
      activePhase: 'player_phase' as const,
      selectedUnitId: null,
      reachableTiles: null,
      turnNumber: context.turnNumber + 1,
      units: resetFaction(context.units, 'player_phase'),
    })),
    replaceUnits: assign(({ event }) => (event.type === 'REPLACE_UNITS' ? { units: event.units } : {})),
    setAutoEndTurn: assign(({ event }) =>
      event.type === 'SET_AUTO_END_TURN' ? { autoEndTurn: event.enabled } : {},
    ),
    restore: assign(({ event }) => {
      if (event.type !== 'RESTORE') return {};
      return {
        turnNumber: event.turnNumber,
        activePhase: event.activePhase,
        selectedUnitId: null,
        reachableTiles: null,
        // Restored units are new objects, never the caller's references.
        units: event.units.map((u) => ({ ...u, position: { ...u.position } })),
      };
    }),
  },
}).createMachine({
  id: 'turn',
  initial: 'player_phase',
  context: ({ input }) => ({
    turnNumber: 1,
    activePhase: 'player_phase',
    selectedUnitId: null,
    reachableTiles: null,
    units: input.units,
    autoEndTurn: false,
  }),
  on: {
    REPLACE_UNITS: { actions: 'replaceUnits' },
    SET_AUTO_END_TURN: { actions: 'setAutoEndTurn' },
    RESTORE: [
      { guard: 'restoresEnemyPhase', target: '.enemy_phase', actions: 'restore' },
      { target: '.player_phase', actions: 'restore' },
    ],
  },
  states: {
    player_phase: {
      on: {
        SELECT_UNIT: { guard: 'canSelect', actions: 'selectUnit' },
        CANCEL_SELECT: { actions: 'clearSelection' },
        MOVE_UNIT: { guard: 'canMove', actions: 'moveUnit' },
        WAIT_UNIT: [
          { guard: 'waitEndsPhase', target: 'enemy_phase', actions: ['waitUnit', 'startEnemyPhase'] },
          { guard: 'hasSelection', actions: 'waitUnit' },
        ],
        CHECK_AUTO_END: { guard: 'allPlayerUnitsDone', target: 'enemy_phase', actions: 'startEnemyPhase' },
        END_PLAYER_PHASE: { target: 'enemy_phase', actions: 'startEnemyPhase' },
      },
    },
    enemy_phase: {
      on: {
        END_ENEMY_PHASE: { target: 'player_phase', actions: 'startPlayerPhase' },
      },
    },
  },
});
