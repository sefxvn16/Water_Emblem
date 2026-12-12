import type { ExtendedUnitState } from '../data/chapterData';
import type { GameEvent, VillageState, ChestState } from '../chapter/events';
import type { CombatSoundCue } from '../combat/combatResolution';
import { evaluateChapterOutcome, type ChapterOutcome } from '../chapter/types';
import {
  executeSingleEnemyAction,
  prepareEnemyPhaseUnits,
  settleEnemyPhase,
  type EnemyActionStep,
  type EnemyPhaseContext,
} from '../simulation/enemyTurnSimulation';

/**
 * One enemy's turn, resolved in full. The UI plays it back (walk, popup, sounds,
 * log) without recomputing anything: `unitsBefore` is the board it walks on,
 * `unitsAfter` the board once the action and its consequences are applied.
 */
export interface EnemyPhaseStep extends EnemyActionStep {
  readonly unitsBefore: readonly ExtendedUnitState[];
  readonly unitsAfter: readonly ExtendedUnitState[];
  readonly soundCues: readonly CombatSoundCue[];
  readonly events: readonly GameEvent[];
  readonly chestStates: Readonly<Record<string, ChestState>>;
  /** Chapter outcome right after this action ('ongoing' unless it ended the chapter). */
  readonly chapterOutcome: ChapterOutcome;
}

export interface EnemyPhaseResult {
  /** Board after terrain healing at the start of the phase, before any enemy acts. */
  readonly startUnits: readonly ExtendedUnitState[];
  readonly steps: readonly EnemyPhaseStep[];
  readonly units: ExtendedUnitState[];
  readonly gold: number;
  readonly villageStates: Record<string, VillageState>;
  readonly chestStates: Record<string, ChestState>;
  readonly spawnedReinforcements: string[];
  readonly chapterOutcome: ChapterOutcome;
  /** True when the chapter goes on and the turn returns to the player. */
  readonly returnsToPlayer: boolean;
  readonly events: readonly GameEvent[];
  /** Phase header and every enemy action's lines, in play order. */
  readonly logs: readonly string[];
  /** End-of-phase lines: reinforcements, transform/imitation ends, the reinforcement warning. */
  readonly endLogs: readonly string[];
  readonly announcements: readonly string[];
}

/**
 * Resolves a whole enemy phase (PLAN item 54): terrain healing, each living
 * enemy's AI action in order (stopping as soon as the chapter is decided),
 * then reinforcements, the chapter outcome and the hand-back to the player.
 *
 * Pure: takes the board and the context (RNG included) and returns the new
 * board plus everything the UI needs to replay it. The caller's units are not
 * mutated, and the RNG is consumed in the same order as the old App loop.
 */
export function runEnemyPhase(units: readonly ExtendedUnitState[], context: EnemyPhaseContext): EnemyPhaseResult {
  const startUnits = prepareEnemyPhaseUnits(units, context.mapData, context.terrains);
  const order = startUnits.filter((u) => u.unit.faction === 'enemy' && !u.unit.isDead).map((u) => u.unit.id);

  let board: ExtendedUnitState[] = startUnits;
  let gold = context.gold;
  let villageStates = { ...context.villageStates };
  let chestStates = { ...context.chestStates };
  const steps: EnemyPhaseStep[] = [];
  const events: GameEvent[] = [];
  const logs: string[] = [`🔴 ENEMY PHASE (Turn ${context.turnNumber})`];
  let outcome: ChapterOutcome = 'ongoing';

  for (const enemyId of order) {
    const enemy = board.find((u) => u.unit.id === enemyId);
    if (!enemy || enemy.unit.isDead) continue;
    const acted = executeSingleEnemyAction(enemy, board, { ...context, gold, villageStates, chestStates });
    const stepEvents = [...(acted.step.combatResult?.defeatEvents ?? []), ...(acted.step.pillageEvents ?? [])];
    outcome = evaluateChapterOutcome(
      acted.updatedUnits.map((u) => u.unit), context.chapterObjective, false, context.chapter.lordUnitId, { turnNumber: context.turnNumber },
    );
    steps.push({
      ...acted.step,
      unitsBefore: board,
      unitsAfter: acted.updatedUnits,
      soundCues: acted.step.combatResult?.soundCues ?? [],
      events: stepEvents,
      chestStates: acted.updatedChestStates,
      chapterOutcome: outcome,
    });
    board = acted.updatedUnits;
    gold = acted.updatedGold;
    villageStates = acted.updatedVillageStates;
    chestStates = acted.updatedChestStates;
    events.push(...stepEvents);
    logs.push(...acted.step.logs);
    if (outcome !== 'ongoing') break;
  }

  const settled = settleEnemyPhase(board, { ...context, gold, villageStates, chestStates });

  return {
    startUnits,
    steps,
    units: settled.units,
    gold,
    villageStates,
    chestStates,
    spawnedReinforcements: settled.spawnedReinforcements,
    chapterOutcome: settled.chapterOutcome,
    returnsToPlayer: settled.isPhaseEnded,
    events,
    logs,
    endLogs: settled.logs,
    announcements: settled.announcements,
  };
}
