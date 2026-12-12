// PLAN item 54: the whole enemy phase runs in the core (src/core/turn/enemyPhase.ts),
// with a seeded RNG, and returns the new board plus the events the UI plays back.
import { describe, it, expect } from 'vitest';
import { runEnemyPhase } from '../../src/core/turn/enemyPhase';
import { chapter01Data, type ExtendedUnitState } from '../../src/core/data/chapterData';
import type { EnemyPhaseContext } from '../../src/core/simulation/enemyTurnSimulation';
import { SeededRNG } from '../../src/core/combat/rng';
import { defaultTerrainRegistry } from '../../src/core/grid/terrain';
import talysMapRaw from '../../data/maps/chapter_01_talys.json';
import itemsJson from '../../data/items.json';
import type { MapData, Position } from '../../src/core/grid/types';
import type { ItemDefinition, UnitCombatStats } from '../../src/core/combat/types';

const mapData = talysMapRaw as MapData;
const items = itemsJson.items as ItemDefinition[];
const itemById = new Map(items.map((i) => [i.id, i]));

interface Keep {
  id: string;
  at?: Position;
  stats?: Partial<UnitCombatStats>;
  dropItemId?: string;
}

/** Chapter 1 board where only the listed units are alive (Marth always stays, so the chapter goes on). */
function board(keep: readonly Keep[]): ExtendedUnitState[] {
  const wanted = new Map(keep.map((k) => [k.id, k]));
  if (!wanted.has('marth')) wanted.set('marth', { id: 'marth' });
  return structuredClone(chapter01Data.units).map((entry) => {
    const k = wanted.get(entry.unit.id);
    if (!k) return { ...entry, unit: { ...entry.unit, isDead: true } };
    return {
      ...entry,
      unit: { ...entry.unit, position: k.at ?? entry.unit.position, hasActed: false },
      stats: { ...entry.stats, ...k.stats },
      ...(k.dropItemId ? { dropItemId: k.dropItemId } : {}),
    };
  });
}

function context(seed: number, turnNumber = 2): EnemyPhaseContext {
  return {
    mapData,
    terrains: defaultTerrainRegistry,
    chapter: chapter01Data,
    chapterObjective: chapter01Data.objective,
    items,
    itemById,
    dialogues: {},
    rng: new SeededRNG(seed),
    turnNumber,
    openedDoors: new Set(),
    gold: 0,
    villageStates: {},
    chestStates: {},
    spawnedReinforcements: [],
  };
}

const unit = (units: readonly ExtendedUnitState[], id: string) => units.find((u) => u.unit.id === id)!;

describe('runEnemyPhase (PLAN item 54)', () => {
  it('đánh: quân địch đi tới và tấn công, kết quả tái lập theo seed và không sửa state đầu vào', () => {
    const start = board([{ id: 'enemy_pirate_5' }, { id: 'cain', at: { x: 14, y: 4 } }]);
    const snapshot = structuredClone(start);

    const first = runEnemyPhase(start, context(42));
    const second = runEnemyPhase(start, context(42));

    expect(start).toEqual(snapshot);
    const attack = first.steps.find((s) => s.enemy.unit.id === 'enemy_pirate_5')!;
    expect(attack.decision.type).toBe('attack');
    expect(attack.rawCombatResult?.events.length).toBeGreaterThan(0);
    expect(attack.hpBefore?.defender).toBe(unit(start, 'cain').stats.hp);
    expect(unit(attack.unitsAfter, 'enemy_pirate_5').unit.position).toEqual(attack.movePosition);
    expect(unit(attack.unitsAfter, 'enemy_pirate_5').unit.hasActed).toBe(true);
    expect(unit(attack.unitsAfter, 'cain').stats.hp).toBe(attack.rawCombatResult?.forecast.defender.stats.hp);
    expect(first.units).toEqual(second.units);
    expect(first.logs).toEqual(second.logs);
    expect(first.returnsToPlayer).toBe(true);
    expect(first.chapterOutcome).toBe('ongoing');
    expect(unit(first.units, 'cain').unit.hasActed).toBe(false);
  });

  it('chết và rơi đồ: quân địch bị phản đòn hạ, đồ rơi về tay người hạ nó', () => {
    const start = board([
      { id: 'enemy_pirate_9', stats: { hp: 1, def: 0, spd: 0, lck: 0 }, dropItemId: 'vulnerary' },
      { id: 'jagen', at: { x: 12, y: 8 }, stats: { hp: 40, maxHp: 40, skill: 40, lck: 30 } },
    ]);

    const result = runEnemyPhase(start, context(7));

    const step = result.steps.find((s) => s.enemy.unit.id === 'enemy_pirate_9')!;
    expect(step.decision.type).toBe('attack');
    expect(step.combatResult?.defeatedUnitId).toBe('enemy_pirate_9');
    expect(step.soundCues.some((c) => c.type === 'death')).toBe(true);
    expect(unit(result.units, 'enemy_pirate_9').unit.isDead).toBe(true);
    expect(result.events).toContainEqual(expect.objectContaining({ type: 'item_gained', unitId: 'jagen', itemId: 'vulnerary', source: 'loot' }));
    expect(unit(result.units, 'jagen').inventory.some((i) => i.itemId === 'vulnerary')).toBe(true);
    expect(result.chapterOutcome).toBe('ongoing');
  });

  it('cướp làng: quân cướp đứng lên làng thì làng bị phá và có sự kiện', () => {
    const start = board([{ id: 'enemy_thief', at: { x: 4, y: 8 } }]);

    const result = runEnemyPhase(start, context(3));

    const step = result.steps.find((s) => s.enemy.unit.id === 'enemy_thief')!;
    expect(unit(step.unitsAfter, 'enemy_thief').unit.position).toEqual({ x: 3, y: 8 });
    expect(result.villageStates.village_west).toBe('destroyed');
    expect(result.events).toContainEqual(expect.objectContaining({ type: 'village_destroyed', villageId: 'village_west' }));
  });

  it('kết thúc chương giữa lượt địch khi lord bị hạ thì dừng ngay và không trả lượt', () => {
    const start = board([
      { id: 'enemy_pirate_5', stats: { skill: 40, str: 30 } },
      { id: 'enemy_pirate_9' },
      { id: 'marth', at: { x: 14, y: 4 }, stats: { hp: 1, def: 0, spd: 0, lck: 0 } },
    ]);

    const result = runEnemyPhase(start, context(11));

    expect(result.steps.map((s) => s.enemy.unit.id)).toEqual(['enemy_pirate_5']);
    expect(result.steps[0]!.chapterOutcome).toBe('defeat');
    expect(result.chapterOutcome).toBe('defeat');
    expect(result.returnsToPlayer).toBe(false);
    expect(unit(result.units, 'marth').unit.isDead).toBe(true);
    expect(unit(result.units, 'enemy_pirate_9').unit.position).toEqual(unit(start, 'enemy_pirate_9').unit.position);
  });
});
