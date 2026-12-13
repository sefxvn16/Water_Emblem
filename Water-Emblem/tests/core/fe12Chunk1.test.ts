// PLAN 224 chunk 1: FE12 crit from Skill and FE12 terrain avoid
// (https://serenesforest.net/light-and-shadow/miscellaneous/calculations/,
//  https://serenesforest.net/light-and-shadow/classes/terrain-data/).
import { describe, expect, it } from 'vitest';
import { skillCrit } from '../../src/core/combat/calculator';
import terrains from '../../data/terrains.json';
import balance from '../../data/balance.json';

describe('FE12 chunk 1', () => {
  it('uses Skl/2 below 20 and Skl − 10 from 20', () => {
    expect(skillCrit(9)).toBe(4);
    expect(skillCrit(19)).toBe(9);
    expect(skillCrit(20)).toBe(10);
    expect(skillCrit(26)).toBe(16);
  });
  it('gives village, house, shop and arena +5 avoid', () => {
    const avoid = Object.fromEntries(terrains.terrains.map((t) => [t.id, t.avoidBonus]));
    for (const id of ['village', 'house', 'shop', 'arena']) expect(avoid[id]).toBe(5);
  });
  it('switches the pincer bonus off', () => {
    expect((balance.pincer as { enabled?: boolean }).enabled).toBe(false);
  });
});
