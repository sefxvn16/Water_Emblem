// PLAN 224 chunk 2: FE12 Star Shards and Starsphere add stats while carried,
// stack, and ignore class caps (https://fireemblemwiki.org/wiki/Star_Shard).
import { describe, expect, it } from 'vitest';
import { heldStatBonus, statsWithHeld } from '../../src/core/combat/heldBonus';
import items from '../../data/items.json';

const base = { hp: 20, maxHp: 20, str: 5, mag: 0, skill: 5, spd: 5, lck: 5, def: 5, res: 0 };

describe('Star Shards', () => {
  it('has all 12 shards, each worth +2 in total', () => {
    const shards = (items.items as { id: string; heldStatBonus?: Record<string, number> }[]).filter((i) => i.id.startsWith('star_shard_'));
    expect(shards).toHaveLength(12);
    for (const s of shards) expect(Object.values(s.heldStatBonus ?? {}).reduce((a, b) => a + b, 0)).toBe(2);
  });
  it('adds Leo Str +2 and stacks with Aries', () => {
    const inv = [{ itemId: 'star_shard_leo' }, { itemId: 'star_shard_aries' }, { itemId: 'iron_sword' }];
    expect(heldStatBonus(inv)).toEqual({ str: 2, skill: 1, lck: 1 });
    const s = statsWithHeld(base, inv);
    expect(s.str).toBe(7);
    expect(s.skill).toBe(6);
    expect(base.str).toBe(5);
  });
  it('gives the Starsphere +2 to every stat but HP and Mov', () => {
    const s = statsWithHeld(base, [{ itemId: 'starsphere' }]);
    expect(s).toEqual({ ...base, str: 7, mag: 2, skill: 7, spd: 7, lck: 7, def: 7, res: 2 });
  });
  it('returns the same stats object when nothing is carried', () => {
    expect(statsWithHeld(base, [])).toBe(base);
  });
});
