// PLAN item 210: numbers the owner changes on the admin page (src/core/content/tuningPack.ts).
import { describe, expect, it } from 'vitest';
import charactersJson from '../../data/characters.json' with { type: 'json' };
import classesJson from '../../data/classes.json' with { type: 'json' };
import itemsJson from '../../data/items.json' with { type: 'json' };
import terrainsJson from '../../data/terrains.json' with { type: 'json' };
import {
  applyTuningPack, checkTuningPack, collectTuningBase, countTuningChanges, emptyTuningPack, setTuningValue,
  type DataRow, type TuningSources,
} from '../../src/core/content/tuningPack';

// Fresh copies, so the tests never change the data other tests read.
function makeSources(): TuningSources {
  const copy = (rows: unknown): DataRow[] => JSON.parse(JSON.stringify(rows)) as DataRow[];
  return {
    characters: copy(charactersJson.characters),
    classes: copy(classesJson.classes),
    items: copy(itemsJson.items),
    terrains: copy(terrainsJson.terrains),
  };
}

const row = (rows: DataRow[], id: string): DataRow => rows.find((r) => r.id === id)!;

describe('tuning pack (PLAN 210)', () => {
  it('reads the original numbers of every section', () => {
    const base = collectTuningBase(makeSources());
    expect(base.characters.marth).toMatchObject({ level: 1, 'baseStats.hp': 18, 'personalGrowths.hp': 40 });
    expect(base.classes.lord).toMatchObject({ baseMov: 7, 'maxStats.hp': 60, 'growths.mag': -10 });
    expect(base.items.iron_sword).toMatchObject({ might: 5, hit: 100, maxUses: 40, minRange: 1, maxRange: 1 });
    expect(base.terrains.mountain).toMatchObject({ 'movementCosts.foot': 4, 'movementCosts.armor': null });
  });

  it('does not offer the own growths of a character that levels with personal growths', () => {
    const base = collectTuningBase(makeSources());
    expect(base.characters.marth?.['growths.hp']).toBeUndefined();
    const withoutPersonal = charactersJson.characters.find((c) => !('personalGrowths' in c))!;
    expect(base.characters[withoutPersonal.id]?.['growths.hp']).toBe(withoutPersonal.growths.hp);
    const refused = checkTuningPack({ ...emptyTuningPack(), characters: { marth: { 'growths.hp': 50 } } }, base);
    expect(refused.ok).toBe(false);
  });

  it('accepts values in range and refuses values out of range, not whole, or blank where not allowed', () => {
    const base = collectTuningBase(makeSources());
    const good = checkTuningPack({ ...emptyTuningPack(), items: { iron_sword: { might: 7 } }, terrains: { forest: { 'movementCosts.cavalry': null } } }, base);
    expect(good.ok).toBe(true);
    for (const bad of [{ might: 100 }, { might: 2.5 }, { might: '7' }, { might: null }, { hit: -1 }]) {
      const result = checkTuningPack({ ...emptyTuningPack(), items: { iron_sword: bad } }, base);
      expect(result.ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it('refuses unknown ids, unknown fields, other formats and a far range shorter than the near range', () => {
    const base = collectTuningBase(makeSources());
    expect(checkTuningPack({ ...emptyTuningPack(), items: { no_such_item: { might: 1 } } }, base).ok).toBe(false);
    expect(checkTuningPack({ ...emptyTuningPack(), items: JSON.parse('{"__proto__":{"might":1}}') }, base).ok).toBe(false);
    expect(checkTuningPack({ ...emptyTuningPack(), items: { iron_sword: { name: 1 } } }, base).ok).toBe(false);
    expect(checkTuningPack({ ...emptyTuningPack(), format: 'other' }, base).ok).toBe(false);
    expect(checkTuningPack({ ...emptyTuningPack(), weapons: {} }, base).ok).toBe(false);
    const range = checkTuningPack({ ...emptyTuningPack(), items: { iron_sword: { minRange: 2 } } }, base);
    expect(range.ok).toBe(false);
    if (!range.ok) expect(range.problems[0]).toMatchObject({ id: 'iron_sword', field: 'maxRange' });
  });

  it('keeps only real changes and counts them', () => {
    const base = collectTuningBase(makeSources());
    let pack = setTuningValue(emptyTuningPack(), base, 'classes', 'lord', 'baseMov', 8);
    expect(countTuningChanges(pack)).toBe(1);
    pack = setTuningValue(pack, base, 'classes', 'lord', 'baseMov', 7);
    expect(pack.classes).toEqual({});
  });

  it('writes the numbers into the game data rows, nested ones included', () => {
    const sources = makeSources();
    const base = collectTuningBase(sources);
    const checked = checkTuningPack({
      ...emptyTuningPack(),
      characters: { marth: { level: 3, 'baseStats.spd': 9, 'personalGrowths.str': 60 } },
      classes: { lord: { baseMov: 8 } },
      items: { iron_sword: { might: 6 } },
      terrains: { forest: { 'movementCosts.cavalry': null, avoidBonus: 25 } },
    }, base);
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    applyTuningPack(checked.pack, sources);
    expect(row(sources.characters, 'marth')).toMatchObject({ level: 3, baseStats: { spd: 9, hp: 18 }, personalGrowths: { str: 60 } });
    expect(row(sources.classes, 'lord').baseMov).toBe(8);
    expect(row(sources.items, 'iron_sword').might).toBe(6);
    expect(row(sources.terrains, 'forest')).toMatchObject({ avoidBonus: 25, movementCosts: { cavalry: null, foot: 2 } });
  });
});
