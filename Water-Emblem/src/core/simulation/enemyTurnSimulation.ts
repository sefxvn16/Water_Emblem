import type { MapData, Position } from '../grid/types';
import type { TerrainRegistry } from '../grid/terrain';
import { defaultTerrainRegistry, healUnitsOnTerrain } from '../grid/terrain';
import type { ChapterData, ExtendedUnitState } from '../data/chapterData';
import type { DialogueTable, GameEvent, VillageState, ChestState } from '../chapter/events';
import { pillageVillage } from '../chapter/events';
import type { TurnManager } from '../turn/turnManager';
import { evaluateAITurn, type AIDecision } from '../ai/decision';
import { executeCombat } from '../combat/calculator';
import type { SeededRNG } from '../combat/rng';
import { defaultRNG } from '../combat/rng';
import { resolveCombatConsequences, type CombatResolutionResult } from '../combat/combatResolution';
import { computeCombinedThreatKeys, computeUnitThreatKeys } from '../grid/threatRange';
import { getAttackRange, skillIdsOf } from '../class/classRules';
import { dueReinforcements, spawnReinforcements, announcedReinforcements } from '../chapter/reinforcements';
import { evaluateChapterOutcome, type ChapterObjective, type ChapterOutcome } from '../chapter/types';
import { tickSpecialStates } from '../combat/transform';
import { applyStaffUse } from '../combat/staff';
import type { CombatResult, ItemDefinition } from '../combat/types';
import { statsWithHeld } from '../combat/heldBonus';

export interface EnemyPhaseContext {
  mapData: MapData;
  terrains?: TerrainRegistry;
  chapter: ChapterData;
  chapterObjective: ChapterObjective;
  items: readonly ItemDefinition[];
  itemById: ReadonlyMap<string, ItemDefinition>;
  dialogues: DialogueTable;
  rng?: SeededRNG;
  turnNumber: number;
  openedDoors: ReadonlySet<string>;
  gold: number;
  villageStates: Record<string, VillageState>;
  chestStates: Record<string, ChestState>;
  spawnedReinforcements: readonly string[];
}

export interface EnemyActionStep {
  enemy: ExtendedUnitState;
  decision: AIDecision;
  movePosition: Position;
  combatResult?: CombatResolutionResult;
  rawCombatResult?: CombatResult;
  hpBefore?: { attacker: number; defender: number };
  pillageEvents?: readonly GameEvent[];
  lootedChestId?: string;
  logs: string[];
}

export interface EnemyPhaseOutcome {
  units: ExtendedUnitState[];
  gold: number;
  villageStates: Record<string, VillageState>;
  chestStates: Record<string, ChestState>;
  spawnedReinforcements: string[];
  chapterOutcome: ChapterOutcome;
  isPhaseEnded: boolean;
  announcements: string[];
  logs: string[];
}

/**
 * Computes the enemy danger zone for all active enemies (PLAN item 135).
 */
export function computeDangerZone(
  units: readonly ExtendedUnitState[],
  mapData: MapData,
  terrains: TerrainRegistry = defaultTerrainRegistry,
  openedDoors: ReadonlySet<string> = new Set(),
): Set<string> {
  const threatSources = units
    .filter((u) => u.unit.faction === 'enemy' && !u.unit.isDead)
    .map((enemy) => ({
      unit: enemy.unit,
      attackRange: getAttackRange(enemy.unit, enemy.weapon),
      stationary: enemy.aiRole === 'stationary',
    }));

  return computeCombinedThreatKeys(
    threatSources,
    { map: mapData, terrains, units: units.map((u) => u.unit), openedDoors },
  );
}

/**
 * Computes threat keys for a single inspected enemy (PLAN items 135/145/167).
 */
export function computeInspectedEnemyThreatKeys(
  enemy: ExtendedUnitState,
  units: readonly ExtendedUnitState[],
  mapData: MapData,
  terrains: TerrainRegistry = defaultTerrainRegistry,
  openedDoors: ReadonlySet<string> = new Set(),
): Set<string> {
  return computeUnitThreatKeys(
    {
      unit: enemy.unit,
      attackRange: getAttackRange(enemy.unit, enemy.weapon),
      stationary: enemy.aiRole === 'stationary',
    },
    { map: mapData, terrains, units: units.map((u) => u.unit), openedDoors },
  );
}

/**
 * Prepares initial enemy phase state by applying terrain healing to all active enemies (PLAN item 135).
 */
export function prepareEnemyPhaseUnits(
  units: readonly ExtendedUnitState[],
  mapData: MapData,
  terrains: TerrainRegistry = defaultTerrainRegistry,
): ExtendedUnitState[] {
  return healUnitsOnTerrain(
    units.map((entry) => ({ ...entry, unit: { ...entry.unit }, stats: { ...entry.stats } })),
    'enemy',
    mapData,
    terrains,
  );
}

/**
 * Evaluates and executes the AI action for one enemy unit (PLAN item 135).
 */
export function executeSingleEnemyAction(
  enemy: ExtendedUnitState,
  currentUnits: ExtendedUnitState[],
  context: EnemyPhaseContext,
): { step: EnemyActionStep; updatedUnits: ExtendedUnitState[]; updatedVillageStates: Record<string, VillageState>; updatedChestStates: Record<string, ChestState>; updatedGold: number } {
  const terrains = context.terrains ?? defaultTerrainRegistry;
  const rng = context.rng ?? defaultRNG;

  // Work on copies so the caller's units are never mutated (AGENTS.md: pure rule functions).
  let workingUnits: ExtendedUnitState[] = currentUnits.map((entry) => ({
    ...entry, unit: { ...entry.unit }, stats: { ...entry.stats },
  }));
  const statsMap = new Map(workingUnits.map((u) => [u.unit.id, statsWithHeld(u.stats, u.inventory, u.weapon)]));
  const weaponsMap = new Map(workingUnits.map((u) => [u.unit.id, u.weapon]));

  let workingVillageStates = { ...context.villageStates };
  let workingChestStates = { ...context.chestStates };
  let workingGold = context.gold;
  const self = (): ExtendedUnitState | undefined => workingUnits.find((u) => u.unit.id === enemy.unit.id);
  const moveSelf = (pos: Position) => {
    const me = self();
    if (me) me.unit = { ...me.unit, position: { ...pos } };
  };

  const openingMove = enemy.openingMove;
  const isOpeningMoveActive = openingMove && (context.turnNumber === (openingMove.turn ?? 1));
  let decision: AIDecision;

  if (isOpeningMoveActive) {
    const target = openingMove.targetPosition;
    if (enemy.unit.position.x !== target.x || enemy.unit.position.y !== target.y) {
      decision = { type: 'move_only', movePosition: target };
    } else {
      decision = { type: 'wait' };
    }
  } else {
    const current = self() ?? enemy;
    decision = evaluateAITurn(current.unit, current.aiRole ?? 'pursue', {
      map: context.mapData,
      terrains,
      units: workingUnits.map((u) => u.unit),
      unitStatsMap: statsMap,
      unitWeaponsMap: weaponsMap,
      unitSkillsMap: new Map(workingUnits.map((u) => [u.unit.id, skillIdsOf(u)])),
      unitLevelsMap: new Map(workingUnits.map((u) => [u.unit.id, u.level])),
      sphereHolders: {
        light: new Set(workingUnits.filter((u) => u.inventory.some((i) => i.itemId === 'lightsphere')).map((u) => u.unit.id)),
        dark: new Set(workingUnits.filter((u) => u.inventory.some((i) => i.itemId === 'darksphere')).map((u) => u.unit.id)),
      },
      villageTargets: context.chapter.villages?.filter(
        (v) => (workingVillageStates[v.id] ?? 'intact') === 'intact',
      ).map((v) => v.position),
      chestTargets: (context.chapter.chests ?? [])
        .filter((c) => workingChestStates[c.id] !== 'opened')
        .map((c) => c.position),
      patrolTargets: enemy.patrolPoints,
      turnNumber: context.turnNumber,
      openedDoors: context.openedDoors,
      unitInventoriesMap: new Map(workingUnits.map((u) => [u.unit.id, u.inventory])),
      itemsCatalog: context.itemById,
      bossUnitIds: new Set(workingUnits.filter((u) => u.isBoss === true).map((u) => u.unit.id)),
      lordUnitId: context.chapter.lordUnitId,
    });
  }

  const stepLogs: string[] = [];
  let combatResolutionResult: CombatResolutionResult | undefined;
  let rawResult: CombatResult | undefined;
  let hpBefore: { attacker: number; defender: number } | undefined;
  const movePos = 'movePosition' in decision ? decision.movePosition : enemy.unit.position;

  if (decision.type === 'attack') {
    if (decision.weapon.id !== enemy.weapon?.id) {
      stepLogs.push(`  ⚔️ ${enemy.unit.name} switches to ${decision.weapon.name}!`);
      const meInWorking = self();
      if (meInWorking) {
        meInWorking.weapon = decision.weapon;
      }
    }
    moveSelf(decision.movePosition);
    stepLogs.push(`🔴 ${enemy.unit.name} moves to (${decision.movePosition.x},${decision.movePosition.y}) and attacks ${decision.targetUnit.name}!`);
    const targetEntry = workingUnits.find((u) => u.unit.id === decision.targetUnit.id);
    hpBefore = { attacker: self()?.stats.hp ?? enemy.stats.hp, defender: targetEntry?.stats.hp ?? 0 };
    rawResult = executeCombat(decision.forecast, rng);

    combatResolutionResult = resolveCombatConsequences({
      units: workingUnits,
      result: rawResult,
      rng,
      itemById: context.itemById,
      itemsList: context.items,
      chapter: context.chapter,
      dialogues: context.dialogues,
      gold: workingGold,
      villageStates: workingVillageStates,
    });

    workingUnits = combatResolutionResult.units;
    workingGold = combatResolutionResult.gold;
    workingVillageStates = combatResolutionResult.villageStates;
    stepLogs.push(...combatResolutionResult.logs);
  } else if (decision.type === 'staff') {
    stepLogs.push(`🟢 ${enemy.unit.name} moves to (${decision.movePosition.x},${decision.movePosition.y}) and uses ${decision.staff.name} on ${decision.targetUnit.name}!`);
    // Cập nhật vị trí di chuyển trước khi dùng gậy
    moveSelf(decision.movePosition);
    const staffResult = applyStaffUse(
      workingUnits,
      enemy.unit.id,
      decision.targetUnit.id,
      decision.staff.id,
      context.itemById,
      rng,
    );
    if (staffResult) {
      workingUnits = staffResult.units;
      stepLogs.push(...staffResult.messages);
    } else {
      const targetEntry = workingUnits.find((u) => u.unit.id === decision.targetUnit.id);
      if (targetEntry) {
        targetEntry.stats.hp = Math.min(targetEntry.stats.maxHp, targetEntry.stats.hp + decision.healAmount);
        stepLogs.push(`  ✨ ${targetEntry.unit.name} recovered ${decision.healAmount} HP!`);
      }
    }
  } else if (decision.type === 'move_only') {
    moveSelf(decision.movePosition);
    stepLogs.push(`🔴 ${enemy.unit.name} advances towards (${decision.movePosition.x},${decision.movePosition.y}).`);
  } else {
    stepLogs.push(`🔴 ${enemy.unit.name} holds position on guard.`);
  }

  let pillageEvents: readonly GameEvent[] | undefined;
  if (decision.type === 'move_only' || decision.type === 'attack' || decision.type === 'staff') {
    const raid = pillageVillage(
      { units: workingUnits, gold: workingGold, villageStates: workingVillageStates },
      enemy.unit.id,
      context.chapter,
    );
    workingVillageStates = { ...raid.state.villageStates };
    pillageEvents = raid.events;
  }

  // The opening move hands over to its follow-up AI role before the chest check,
  // as the App enemy loop did (PLAN item 176).
  const acted = self();
  if (acted) {
    acted.unit = { ...acted.unit, hasActed: true };
    if (isOpeningMoveActive && openingMove?.nextAiRole) acted.aiRole = openingMove.nextAiRole;
  }

  let lootedChestId: string | undefined;
  if (acted && acted.aiRole === 'thief' && !acted.unit.isDead) {
    const chest = (context.chapter.chests ?? []).find(
      (c) => workingChestStates[c.id] !== 'opened' && c.position.x === acted.unit.position.x && c.position.y === acted.unit.position.y,
    );
    if (chest) {
      workingChestStates = { ...workingChestStates, [chest.id]: 'opened' };
      lootedChestId = chest.id;
      stepLogs.push(`  💰 ${enemy.unit.name} loots the chest!`);
    }
  }

  return {
    step: {
      enemy,
      decision,
      movePosition: movePos,
      combatResult: combatResolutionResult,
      rawCombatResult: rawResult,
      hpBefore,
      pillageEvents,
      lootedChestId,
      logs: stepLogs,
    },
    updatedUnits: workingUnits,
    updatedVillageStates: workingVillageStates,
    updatedChestStates: workingChestStates,
    updatedGold: workingGold,
  };
}

/**
 * Settles the end of the enemy phase without touching a TurnManager (PLAN items 94, 135, 54):
 * reinforcements arrive, the chapter outcome is evaluated and, if the chapter goes on,
 * the player phase is prepared (terrain healing, transform/imitation ticks, hasActed reset).
 */
export function settleEnemyPhase(units: readonly ExtendedUnitState[], context: EnemyPhaseContext): EnemyPhaseOutcome {
  const terrains = context.terrains ?? defaultTerrainRegistry;
  let phaseUnits = [...units];
  const logs: string[] = [];
  const announcements: string[] = [];

  const nextSpawned = [...context.spawnedReinforcements];
  for (const group of dueReinforcements(context.chapter, context.turnNumber, context.spawnedReinforcements)) {
    const spawned = spawnReinforcements(phaseUnits, group, context.mapData, terrains);
    phaseUnits = spawned.units;
    nextSpawned.push(group.id);
    if (spawned.spawned.length > 0) logs.push(`⚔️ Enemy reinforcements have arrived! (${spawned.spawned.length} units)`);
  }

  const outcome = evaluateChapterOutcome(
    phaseUnits.map((u) => u.unit), context.chapterObjective, false, context.chapter.lordUnitId, { turnNumber: context.turnNumber },
  );

  if (outcome === 'ongoing') {
    phaseUnits = healUnitsOnTerrain(phaseUnits, 'player', context.mapData, terrains);
    const ticked = tickSpecialStates(phaseUnits, context.itemById);
    phaseUnits = ticked.units;
    for (const event of ticked.events) {
      logs.push(event.kind === 'transform_end' ? `🐉 ${event.unitName} returns to human form.` : `🎭 ${event.unitName}'s imitation ends.`);
    }
    phaseUnits = phaseUnits.map((u) =>
      u.unit.faction === 'player' && !u.unit.isDead ? { ...u, unit: { ...u.unit, hasActed: false } } : u,
    );
    if (announcedReinforcements(context.chapter, context.turnNumber + 1, nextSpawned).length > 0) {
      announcements.push('⚠️ Enemy reinforcements will arrive at the end of this turn!');
      logs.push('⚠️ Enemy reinforcements will arrive at the end of this turn!');
    }
  }

  return {
    units: phaseUnits,
    gold: context.gold,
    villageStates: context.villageStates,
    chestStates: context.chestStates,
    spawnedReinforcements: nextSpawned,
    chapterOutcome: outcome,
    isPhaseEnded: outcome === 'ongoing',
    announcements,
    logs,
  };
}

/** {@link settleEnemyPhase}, then hands the turn back to the player on the given TurnManager. */
export function finalizeEnemyPhase(
  units: ExtendedUnitState[],
  context: EnemyPhaseContext,
  turnManager: TurnManager,
): EnemyPhaseOutcome {
  const outcome = settleEnemyPhase(units, context);
  if (outcome.chapterOutcome === 'ongoing') turnManager.switchPhase('player_phase');
  turnManager.replaceUnits(outcome.units.map(({ unit }) => unit));
  return outcome;
}
