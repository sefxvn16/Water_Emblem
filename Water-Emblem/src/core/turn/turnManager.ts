import { createActor, type ActorRefFrom } from 'xstate';
import { Position, GridUnit, MoveTileResult } from '../grid/types';
import { turnMachine, type GamePhase, type TurnContext, type TurnMachineEvent } from './turnMachine';

export type { GamePhase } from './turnMachine';

export interface TurnState {
  turnNumber: number;
  activePhase: GamePhase;
  selectedUnitId: string | null;
  reachableTiles: Map<string, MoveTileResult> | null;
  units: GridUnit[];
}

export type TurnEvent =
  | { type: 'SELECT_UNIT'; unitId: string; reachableTiles: Map<string, MoveTileResult> }
  | { type: 'CANCEL_SELECT' }
  | { type: 'MOVE_UNIT'; targetPos: Position }
  | { type: 'WAIT_UNIT' }
  | { type: 'END_PLAYER_PHASE' }
  | { type: 'END_ENEMY_PHASE' };

/**
 * Turn/phase state holder (PLAN item 133: pure core; PLAN item 59: runs on XState).
 *
 * The phase loop lives in {@link turnMachine}; this class keeps the method API the
 * app already uses and sends the matching event to one actor. No method writes into
 * a unit object it was given: a change replaces the affected unit with a new object
 * inside a new units array and a new state object; unchanged units are shared.
 * A command that does not fit the current phase is ignored by the machine and the
 * method returns false.
 */
export class TurnManager {
  private readonly actor: ActorRefFrom<typeof turnMachine>;
  private cachedContext: TurnContext | null = null;
  private cachedState: TurnState | null = null;

  constructor(initialUnits: GridUnit[]) {
    this.actor = createActor(turnMachine, { input: { units: initialUnits } });
    this.actor.start();
  }

  private context(): TurnContext {
    return this.actor.getSnapshot().context;
  }

  /** Sends one event and reports whether the machine accepted it (its context changed). */
  private send(event: TurnMachineEvent): boolean {
    const before = this.context();
    this.actor.send(event);
    return this.context() !== before;
  }

  setAutoEndTurn(enabled: boolean): void {
    this.send({ type: 'SET_AUTO_END_TURN', enabled });
  }

  getState(): Readonly<TurnState> {
    const ctx = this.context();
    if (ctx !== this.cachedContext || !this.cachedState) {
      const { autoEndTurn: _autoEndTurn, ...state } = ctx;
      this.cachedContext = ctx;
      this.cachedState = state;
    }
    return this.cachedState;
  }

  /** The machine's own state value; always equal to getState().activePhase. */
  getPhase(): GamePhase {
    return this.actor.getSnapshot().value as GamePhase;
  }

  getSelectedUnit(): GridUnit | undefined {
    const ctx = this.context();
    if (!ctx.selectedUnitId) return undefined;
    return ctx.units.find((u) => u.id === ctx.selectedUnitId);
  }

  replaceUnits(units: GridUnit[]): void {
    this.send({ type: 'REPLACE_UNITS', units });
  }

  restoreState(snapshot: Pick<TurnState, 'turnNumber' | 'activePhase'>, units: GridUnit[]): void {
    this.send({ type: 'RESTORE', turnNumber: snapshot.turnNumber, activePhase: snapshot.activePhase, units });
  }

  selectUnit(unitId: string, reachableTiles: Map<string, MoveTileResult>): boolean {
    return this.send({ type: 'SELECT_UNIT', unitId, reachableTiles });
  }

  cancelSelect(): void {
    this.send({ type: 'CANCEL_SELECT' });
  }

  moveSelectedUnit(targetPos: Position): boolean {
    return this.send({ type: 'MOVE_UNIT', targetPos });
  }

  /** Marks the selected unit as having acted; with Auto End Turn on (PLAN 138) the last one ends the player phase. */
  waitSelectedUnit(): boolean {
    return this.send({ type: 'WAIT_UNIT' });
  }

  checkAutoPhaseEnd(): void {
    this.send({ type: 'CHECK_AUTO_END' });
  }

  /**
   * Moves to the given phase. Only player → enemy (End Turn) and enemy → player
   * (next turn) exist; asking for the phase already active changes nothing.
   */
  switchPhase(newPhase: GamePhase): void {
    this.send(newPhase === 'enemy_phase' ? { type: 'END_PLAYER_PHASE' } : { type: 'END_ENEMY_PHASE' });
  }
}
