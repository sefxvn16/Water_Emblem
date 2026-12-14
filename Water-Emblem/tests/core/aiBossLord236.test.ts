import { describe, it, expect } from 'vitest';
import itemsData from '../../data/items.json';
import { TerrainRegistry } from '../../src/core/grid/terrain';
import type { GridUnit, MapData } from '../../src/core/grid/types';
import { evaluateAITurn } from '../../src/core/ai/decision';
import type { ItemDefinition, UnitCombatStats } from '../../src/core/combat/types';

// PLAN item 236: the enemy AI finds the boss and the lord from data
// (`isBoss` on the character, `lordUnitId` on the chapter), not from ids written in code.
describe('AI boss and lord priority come from data', () => {
  const terrains = new TerrainRegistry();
  const items = itemsData.items as readonly ItemDefinition[];
  const getItem = (id: string): ItemDefinition => {
    const item = items.find((i) => i.id === id);
    if (!item) throw new Error(`missing item ${id}`);
    return item;
  };
  const row = (): string[] => Array.from({ length: 7 }, () => 'plains');
  const map: MapData = { id: 'ai236', name: 'AI 236', width: 7, height: 7, grid: Array.from({ length: 7 }, row) };
  const unit = (id: string, faction: GridUnit['faction'], x: number, y: number, classId?: string): GridUnit => ({
    id, name: id, faction, position: { x, y }, mov: 0, moveType: 'foot', ...(classId ? { classId } : {}),
  });
  const stats = (hp: number, maxHp: number): UnitCombatStats => ({ hp, maxHp, str: 6, mag: 4, skill: 6, spd: 6, lck: 4, def: 4, res: 2 });

  it('a healer heals the ally marked as boss, whatever its id', () => {
    const healer = unit('enemy_curate', 'enemy', 3, 3, 'curate');
    const grunt = unit('enemy_pirate', 'enemy', 2, 3);
    const chief = unit('enemy_chief', 'enemy', 4, 3);
    const units = [healer, grunt, chief, unit('hero', 'player', 0, 0)];
    const base = {
      map, terrains, units,
      unitStatsMap: new Map([
        ['enemy_curate', stats(18, 18)], ['enemy_pirate', stats(10, 20)], ['enemy_chief', stats(10, 20)], ['hero', stats(20, 20)],
      ]),
      unitWeaponsMap: new Map([['enemy_curate', getItem('heal_staff')]]),
    };
    const withoutBoss = evaluateAITurn(healer, 'stationary', base);
    const withBoss = evaluateAITurn(healer, 'stationary', { ...base, bossUnitIds: new Set(['enemy_chief']) });
    expect(withoutBoss.type === 'staff' ? withoutBoss.targetUnit.id : null).toBe('enemy_pirate');
    expect(withBoss.type === 'staff' ? withBoss.targetUnit.id : null).toBe('enemy_chief');
  });

  it('an attacker prefers the chapter lord named by lordUnitId, and no id gets it by name', () => {
    const fighter = unit('enemy_fighter', 'enemy', 3, 3);
    const other = unit('marth', 'player', 2, 3);
    const lord = unit('alm', 'player', 4, 3);
    const base = {
      map, terrains, units: [fighter, other, lord],
      unitStatsMap: new Map([['enemy_fighter', stats(20, 20)], ['marth', stats(20, 20)], ['alm', stats(20, 20)]]),
      unitWeaponsMap: new Map([
        ['enemy_fighter', getItem('iron_axe')], ['marth', getItem('iron_sword')], ['alm', getItem('iron_sword')],
      ]),
    };
    const pick = (decision: ReturnType<typeof evaluateAITurn>) => (decision.type === 'attack' ? decision.targetUnit.id : null);
    expect(pick(evaluateAITurn(fighter, 'stationary', base))).toBe('marth');
    expect(pick(evaluateAITurn(fighter, 'stationary', { ...base, lordUnitId: 'alm' }))).toBe('alm');
  });
});
