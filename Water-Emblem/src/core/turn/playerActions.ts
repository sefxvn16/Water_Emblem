import type { ChapterData, ExtendedUnitState } from '../data/chapterData';
import type { GridUnit } from '../grid/types';
import type { CombatForecast, CombatResult, ItemDefinition } from '../combat/types';
import type { SeededRNG } from '../combat/rng';
import { executeCombat } from '../combat/calculator';
import { resolveCombatConsequences, type CombatSoundCue } from '../combat/combatResolution';
import { bossStartEvent, type DialogueTable, type GameEvent, type VillageState } from '../chapter/events';
import { evaluateChapterOutcome, type ChapterObjective, type ChapterOutcome } from '../chapter/types';
import { changeMountedState, getClassDefinition, getSelfHealItems, promoteWithMasterSeal, useVulnerary } from '../class/classRules';
import { getUsableBoosters, isStatBooster, useStatBooster } from '../progression/statBoosters';

/**
 * Player actions as pure functions (PLAN item 55). Each one takes the board
 * and returns a new board; no input object is written to. The UI plays the
 * result back (sounds, logs, popups) and stores the new board.
 *
 * Wait and moving/walking back (cancel move) stay in TurnManager, which is
 * already clone-on-write core (PLAN item 133); `adoptTurnUnits` brings its
 * unit objects into the board without writing into the old entries.
 */

/** Replaces each entry whose unit TurnManager has replaced. Unchanged entries are shared. */
export function adoptTurnUnits(entries: readonly ExtendedUnitState[], turnUnits: readonly GridUnit[]): ExtendedUnitState[] {
  return entries.map((entry) => {
    const unit = turnUnits.find((u) => u.id === entry.unit.id);
    return unit && unit !== entry.unit ? { ...entry, unit } : entry;
  });
}

function replaceEntry(units: readonly ExtendedUnitState[], changed: ExtendedUnitState): ExtendedUnitState[] {
  return units.map((entry) => (entry.unit.id === changed.unit.id ? changed : entry));
}

export interface PlayerAttackInput {
  readonly units: readonly ExtendedUnitState[];
  readonly forecast: CombatForecast;
  readonly attackerId: string;
  readonly defenderId: string;
  readonly rng: SeededRNG;
  readonly itemById: ReadonlyMap<string, ItemDefinition>;
  readonly items: readonly ItemDefinition[];
  readonly chapter: ChapterData;
  readonly dialogues: DialogueTable;
  readonly gold: number;
  readonly villageStates: Record<string, VillageState>;
  readonly objective: ChapterObjective;
  readonly lordUnitId: string;
  readonly turnNumber: number;
}

export interface PlayerAttackResult {
  readonly combatResult: CombatResult;
  readonly hpBefore: { readonly attacker: number; readonly defender: number };
  readonly units: ExtendedUnitState[];
  readonly gold: number;
  readonly villageStates: Record<string, VillageState>;
  /** Boss opening line (if any) followed by defeat events. */
  readonly events: readonly GameEvent[];
  readonly defeatEvents: readonly GameEvent[];
  readonly bossStart: GameEvent | undefined;
  readonly logs: readonly string[];
  readonly soundCues: readonly CombatSoundCue[];
  readonly chapterOutcome: ChapterOutcome;
}

/** Resolves an attack the player confirmed in the forecast. Ending the unit's action is the caller's (TurnManager.waitSelectedUnit). */
export function resolvePlayerAttack(input: PlayerAttackInput): PlayerAttackResult | null {
  const attacker = input.units.find((u) => u.unit.id === input.attackerId);
  const defender = input.units.find((u) => u.unit.id === input.defenderId);
  if (!attacker || !defender) return null;
  const hpBefore = { attacker: attacker.stats.hp, defender: defender.stats.hp };
  const combatResult = executeCombat(input.forecast, input.rng);
  const bossStart = bossStartEvent(input.dialogues, defender.unit.id, defender.unit.name);
  const resolution = resolveCombatConsequences({
    units: input.units,
    result: combatResult,
    rng: input.rng,
    itemById: input.itemById,
    itemsList: input.items,
    chapter: input.chapter,
    dialogues: input.dialogues,
    gold: input.gold,
    villageStates: input.villageStates,
  });
  const chapterOutcome = evaluateChapterOutcome(
    resolution.units.map((u) => u.unit), input.objective, false, input.lordUnitId, { turnNumber: input.turnNumber });
  return {
    combatResult,
    hpBefore,
    units: resolution.units,
    gold: resolution.gold,
    villageStates: resolution.villageStates,
    events: bossStart ? [bossStart, ...resolution.defeatEvents] : [...resolution.defeatEvents],
    defeatEvents: resolution.defeatEvents,
    bossStart,
    logs: [`⚔️ ENGAGEMENT: ${attacker.unit.name} vs ${defender.unit.name}`, ...resolution.logs],
    soundCues: resolution.soundCues,
    chapterOutcome,
  };
}

export interface UnitChangeResult {
  readonly units: ExtendedUnitState[];
  readonly changed: ExtendedUnitState;
  readonly log: string;
}

/** Uses a healing item or a stat booster on the unit itself. Null when it cannot be used. */
export function useHealingItem(units: readonly ExtendedUnitState[], unitId: string, item: ItemDefinition): UnitChangeResult | null {
  const entry = units.find((u) => u.unit.id === unitId);
  if (!entry) return null;
  if (isStatBooster(item)) {
    const boosted = useStatBooster(entry, item);
    if (!boosted) return null;
    const gains = Object.entries(item.statBoost ?? {}).map(([key, amount]) => `${key === 'hp' ? 'Max HP' : key === 'skill' ? 'Skl' : key.charAt(0).toUpperCase() + key.slice(1)} +${amount}`);
    return { units: replaceEntry(units, boosted), changed: boosted, log: `${boosted.unit.name} used ${item.name}: ${gains.join(', ')}` };
  }
  const changed = useVulnerary(entry, item);
  if (!changed) return null;
  return {
    units: replaceEntry(units, changed),
    changed,
    log: `${changed.unit.name} used ${item.name}: HP ${changed.stats.hp}/${changed.stats.maxHp}`,
  };
}

/** Items the unit can use on itself now: healing items, then FE12 stat boosters (PLAN 242, 243). */
export function getSelfUseItems(entry: ExtendedUnitState, itemById: ReadonlyMap<string, ItemDefinition>): ItemDefinition[] {
  return [...getSelfHealItems(entry, itemById), ...getUsableBoosters(entry, itemById)];
}

/** Promotion to the chosen class, using up a Master Seal (PLAN item 224). */
export function promotePlayerUnit(units: readonly ExtendedUnitState[], unitId: string, targetClassId: string): UnitChangeResult | null {
  const entry = units.find((u) => u.unit.id === unitId);
  if (!entry) return null;
  const changed = promoteWithMasterSeal(entry, targetClassId);
  if (!changed) return null;
  return {
    units: replaceEntry(units, changed),
    changed,
    log: `${changed.unit.name} promoted to ${getClassDefinition(targetClassId)?.name ?? targetClassId}`,
  };
}

/** Mounts or dismounts (PLAN item 129). Does not end the unit's action. */
export function toggleMounted(units: readonly ExtendedUnitState[], unitId: string): Omit<UnitChangeResult, 'log'> | null {
  const entry = units.find((u) => u.unit.id === unitId);
  if (!entry || entry.unit.hasActed) return null;
  const changed = changeMountedState(entry, Boolean(entry.unit.mountedClassId));
  if (!changed) return null;
  return { units: replaceEntry(units, changed), changed };
}
