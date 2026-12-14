import { describe, expect, it } from 'vitest';
import charactersJson from '../../data/characters.json' with { type: 'json' };
import classesJson from '../../data/classes.json' with { type: 'json' };
import itemsJson from '../../data/items.json' with { type: 'json' };
import skillsJson from '../../data/skills.json' with { type: 'json' };
import terrainsJson from '../../data/terrains.json' with { type: 'json' };
import worldMapJson from '../../data/world_map.json' with { type: 'json' };
import talysChapterJson from '../../data/chapters/chapter_01_talys.json' with { type: 'json' };
import talysMapJson from '../../data/maps/chapter_01_talys.json' with { type: 'json' };
import ch01Dialogues from '../../data/dialogues/chapter_01_dialogues.json' with { type: 'json' };
import defaultPackJson from '../../data/content/content_pack.json' with { type: 'json' };
import { applyContentPack, collectContentBase, dialogueLines, type ContentSources, type DataRow } from '../../src/core/content/applyContent';
import {
  checkContentPack, countContentChanges, emptyContentPack, mergeContentPacks, replaceInDialogues, setContentValue,
} from '../../src/core/content/contentPack';
import { initialChapterData } from '../../src/core/data/chapterData';
import { migrateSaveGameData, type GameSnapshot } from '../../src/storage/saveLoad';

// Fresh copies, so the tests never change the data other tests read.
function makeSources(): ContentSources {
  const copy = <T,>(value: T): T => structuredClone(value);
  return {
    characters: copy(charactersJson.characters) as unknown as DataRow[],
    classes: copy(classesJson.classes) as unknown as DataRow[],
    items: copy(itemsJson.items) as unknown as DataRow[],
    skills: copy(skillsJson.skills) as unknown as DataRow[],
    terrains: copy(terrainsJson.terrains) as unknown as DataRow[],
    terrainStyles: { plains: { bg: '#4a7c59', label: 'Plains', icon: '🌿' } },
    chapters: [copy(talysChapterJson) as unknown as DataRow],
    maps: [copy(talysMapJson) as unknown as DataRow],
    dialogues: { chapter_01: copy(ch01Dialogues) as unknown as DataRow },
    regions: copy(worldMapJson.regions) as unknown as DataRow[],
    images: { world_map: '/maps/world_map_archanea_4x.png' },
  };
}

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('content pack (PLAN item 183)', () => {
  it('reads the original names, units, speakers and dialogue lines by id', () => {
    const base = collectContentBase(makeSources());
    expect(base.characters.marth).toEqual({ name: 'Marth', title: 'Prince of Altea', avatar: '/avatars/marth.png' });
    expect(base.units['chapter_01/enemy_pirate_1']?.name).toBe('Galder Pirate (North 1)');
    expect(base.units['chapter_01/marth']?.name).toBe('Marth');
    expect(base.dialogues['chapter_01/opening.0']?.speaker).toBe('Caeda');
    expect(base.speakers.Caeda).toEqual({ name: 'Caeda' });
    expect(base.terrains.plains?.color).toBe('#4a7c59');
    expect(dialogueLines(ch01Dialogues as unknown as DataRow).length).toBeGreaterThan(5);
  });

  it('checks a pack: format, known ids, known fields and usable values', () => {
    const base = collectContentBase(makeSources());
    expect(checkContentPack(defaultPackJson, base).ok).toBe(true);
    expect(checkContentPack({ format: 'other', version: 1 }, base).ok).toBe(false);
    expect(checkContentPack({ ...emptyContentPack(), version: 2 }, base).ok).toBe(false);
    const bad = checkContentPack({
      ...emptyContentPack(),
      characters: { marth: { name: '  ', avatar: 'http://x/a.png' }, nobody: { name: 'X' } },
      terrains: { plains: { color: 'green', speed: '2' } },
    }, base);
    expect(bad.ok).toBe(false);
    expect(bad.problems.map((p) => `${p.id}.${p.field}`).sort()).toEqual(['marth.avatar', 'marth.name', 'nobody.', 'plains.color', 'plains.speed']);
    const good = checkContentPack({ ...emptyContentPack(), characters: { marth: { name: 'Tân', avatar: PNG } } }, base);
    expect(good.ok).toBe(true);
  });

  it('keeps only real changes: a value equal to the original is dropped', () => {
    const base = collectContentBase(makeSources());
    let pack = setContentValue(emptyContentPack(), base, 'items', 'iron_sword', 'name', 'Kiếm thép');
    expect(pack.items.iron_sword).toEqual({ name: 'Kiếm thép' });
    pack = setContentValue(pack, base, 'items', 'iron_sword', 'name', 'Iron Sword');
    expect(pack.items).toEqual({});
    expect(countContentChanges(mergeContentPacks(
      setContentValue(emptyContentPack(), base, 'classes', 'lord', 'name', 'Chủ tướng'),
      setContentValue(emptyContentPack(), base, 'classes', 'lord', 'name', 'Thủ lĩnh'),
    ))).toBe(1);
  });

  it('writes names and pictures into the game data; ids stay the same', () => {
    const sources = makeSources();
    const base = collectContentBase(sources);
    let pack = emptyContentPack();
    const set = (section: Parameters<typeof setContentValue>[2], id: string, field: string, value: string) => {
      pack = setContentValue(pack, base, section, id, field, value);
    };
    set('characters', 'caeda', 'name', 'Hoa Biển');
    set('characters', 'caeda', 'avatar', PNG);
    set('characters', 'galder_pirate', 'name', 'Giặc biển');
    set('units', 'chapter_01/enemy_thief', 'name', 'Kẻ trộm');
    set('items', 'iron_sword', 'name', 'Kiếm thép');
    set('classes', 'lord', 'name', 'Chủ tướng');
    set('skills', 'charisma', 'name', 'Uy danh');
    set('terrains', 'plains', 'name', 'Cánh đồng');
    set('terrains', 'plains', 'image', PNG);
    set('chapters', 'chapter_01', 'name', 'Chương 1: Ra khơi');
    set('maps', 'chapter_01_talys', 'name', 'Đảo Ngọc');
    set('dialogues', 'chapter_01/opening.1', 'text', 'Lời mới.');
    set('images', 'world_map', 'image', PNG);
    applyContentPack(pack, sources);

    const caeda = sources.characters.find((row) => row.id === 'caeda')!;
    expect([caeda.id, caeda.name, caeda.avatarUrl]).toEqual(['caeda', 'Hoa Biển', PNG]);
    const units = sources.chapters[0]!.units as DataRow[];
    // A unit with its own name keeps it; a renamed unit takes the new name.
    expect(units.find((u) => u.id === 'enemy_pirate_1')!.name).toBe('Galder Pirate (North 1)');
    expect(units.find((u) => u.id === 'enemy_thief')!.name).toBe('Kẻ trộm');
    const opening = (sources.dialogues.chapter_01!.opening as DataRow[]);
    expect(opening[0]!.speaker).toBe('Hoa Biển');
    expect(opening[0]!.avatarUrl).toBe(PNG);
    expect(opening[1]!.text).toBe('Lời mới.');
    const sword = sources.items.find((row) => row.id === 'iron_sword')!;
    expect([sword.name, sword.nameVi]).toEqual(['Kiếm thép', 'Kiếm thép']);
    expect(sources.classes.find((row) => row.id === 'lord')!.name).toBe('Chủ tướng');
    expect(sources.skills.find((row) => row.id === 'charisma')!.name).toBe('Uy danh');
    expect(sources.terrainStyles.plains).toMatchObject({ label: 'Cánh đồng', image: PNG, icon: '🌿' });
    expect(sources.chapters[0]!.name).toBe('Chương 1: Ra khơi');
    expect(sources.maps[0]!.name).toBe('Đảo Ngọc');
    expect(sources.images.world_map).toBe(PNG);
  });

  it('replaces a word in every dialogue line', () => {
    const base = collectContentBase(makeSources());
    const { pack, count } = replaceInDialogues(emptyContentPack(), base, 'Marth', 'Tân');
    expect(count).toBeGreaterThan(0);
    expect(Object.values(pack.dialogues).every((entry) => entry.text?.includes('Tân') && !entry.text.includes('Marth'))).toBe(true);
  });

  it('an older save still loads after a rename and shows the current names', () => {
    const snapshot: GameSnapshot = {
      chapterId: initialChapterData.id,
      turnState: { turnNumber: 2, activePhase: 'player_phase' },
      extendedUnits: structuredClone(initialChapterData.units),
      rngSeed: 1,
      chapterOutcome: 'ongoing',
      showStoryIntro: false,
      combatLog: [],
      gold: 0,
      villageStates: {},
    };
    const marth = snapshot.extendedUnits.find(({ unit }) => unit.id === 'marth')!;
    (marth.unit as { name: string }).name = 'Old name';
    marth.weapon = { ...marth.weapon!, name: 'Old sword', nameVi: 'Kiếm cũ' };
    const loaded = migrateSaveGameData({ ...snapshot, version: '6.0.0', timestamp: 1000 });
    expect(loaded).not.toBeNull();
    const after = loaded!.extendedUnits.find(({ unit }) => unit.id === 'marth')!;
    expect(after.unit.name).toBe('Marth');
    expect(after.weapon?.name).toBe('Rapier');
  });

  // PLAN item 236 (owner 2026-12-14): the link was taken off the title screen.
  it('the title screen has no link to the content admin page', async () => {
    const { renderToString } = await import('react-dom/server');
    const React = await import('react');
    const { TitleScreen } = await import('../../src/ui/TitleScreen');
    const noop = () => {};
    const html = renderToString(React.createElement(TitleScreen, {
      onStartNewGame: noop, onOpenSaveSlots: noop, onOpenWorldMap: noop, onContinueGame: noop,
      isMuted: true, onToggleMute: noop, difficulty: 'normal', onDifficultyChange: noop,
    } as never));
    expect(html).not.toContain('href="/?admin"');
    expect(html).not.toContain('QUẢN TRỊ NỘI DUNG');
  });
});
