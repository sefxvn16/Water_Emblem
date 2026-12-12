// Content pack: item icons, screen words, region portraits and sounds (PLAN item 183).
import { describe, expect, it } from 'vitest';
import itemsJson from '../../data/items.json' with { type: 'json' };
import worldMapJson from '../../data/world_map.json' with { type: 'json' };
import { applyContentPack, collectContentBase, type ContentSources, type DataRow } from '../../src/core/content/applyContent';
import { checkContentPack, emptyContentPack, setContentValue } from '../../src/core/content/contentPack';
import { soundSourceList, SOUND_FILES } from '../../src/audio/soundSources';
import { ITEM_ICONS, getItemIcon, shippedItemIcon } from '../../src/ui/itemIcon';
import { UI_TEXTS } from '../../src/content/uiTexts';

function makeSources(): ContentSources {
  const copy = <T,>(value: T): T => structuredClone(value);
  return {
    characters: [], classes: [], skills: [], terrains: [], terrainStyles: {}, chapters: [], maps: [], dialogues: {}, images: {},
    items: copy(itemsJson.items) as unknown as DataRow[],
    regions: copy(worldMapJson.regions) as unknown as DataRow[],
    itemIcons: { ...ITEM_ICONS },
    regionPortraits: { talys: { image: '/avatars/marth.png', title: 'Prince Marth (Exiled in Talys)' } },
    texts: { ...UI_TEXTS },
    sounds: { ...SOUND_FILES },
  };
}

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const MP3 = 'data:audio/mpeg;base64,SUQzBAAAAAAA';

describe('content pack, more parts (PLAN item 183)', () => {
  it('reads the shipped icons, words, portraits and sounds', () => {
    const base = collectContentBase(makeSources());
    expect(base.items.iron_sword?.image).toBe(shippedItemIcon('iron_sword'));
    expect(base.regions.talys?.figure).toBe('Prince Marth (Exiled in Talys)');
    expect(base.regions.talys?.ruler).toBe('King Mostyn');
    expect(base.regions.talys?.notable).toBe('Marth, Caeda, Ogma, Barst, Bord, Cord');
    expect(base.texts.world_map_title?.text).toBe('The Continent of Archanea');
    expect(base.sounds['bgm/battle']?.audio).toBe('/audio/bgm/bgm_battle.ogg');
  });

  it('writes a new icon, words, portrait and sound into the sources', () => {
    const sources = makeSources();
    const base = collectContentBase(sources);
    let pack = emptyContentPack();
    pack = setContentValue(pack, base, 'items', 'iron_sword', 'image', PNG);
    pack = setContentValue(pack, base, 'texts', 'world_map_title', 'text', 'Lục địa Thuỷ Quốc');
    pack = setContentValue(pack, base, 'regions', 'talys', 'portrait', PNG);
    pack = setContentValue(pack, base, 'regions', 'talys', 'figure', 'Người giữ đảo');
    pack = setContentValue(pack, base, 'regions', 'talys', 'notable', 'An, Bình , Chi');
    pack = setContentValue(pack, base, 'sounds', 'bgm/battle', 'audio', '/audio/bgm/nhac_moi.mp3');
    const checked = checkContentPack(pack, base);
    expect(checked.ok).toBe(true);
    applyContentPack(pack, sources);
    expect(sources.itemIcons?.iron_sword).toBe(PNG);
    expect(sources.texts?.world_map_title).toBe('Lục địa Thuỷ Quốc');
    expect(sources.regionPortraits?.talys).toEqual({ image: PNG, title: 'Người giữ đảo' });
    expect(sources.regions.find((row) => row.id === 'talys')?.notableCharacters).toEqual(['An', 'Bình', 'Chi']);
    expect(sources.sounds?.['bgm/battle']).toBe('/audio/bgm/nhac_moi.mp3');
  });

  it('refuses a sound that is not an audio file and accepts a small uploaded one', () => {
    const base = collectContentBase(makeSources());
    const pack = emptyContentPack();
    pack.sounds['bgm/battle'] = { audio: 'https://example.com/a.mp3' };
    pack.sounds['sfx/cursor'] = { audio: MP3 };
    const result = checkContentPack(pack, base);
    expect(result.ok).toBe(false);
    expect(result.problems.map((p) => p.id)).toEqual(['bgm/battle']);
  });

  it('plays the shipped .ogg/.mp3 pair until a track is replaced, then only the new file', () => {
    expect(soundSourceList('bgm', 'battle')).toEqual(['/audio/bgm/bgm_battle.ogg', '/audio/bgm/bgm_battle.mp3']);
    const before = SOUND_FILES['sfx/cursor'];
    SOUND_FILES['sfx/cursor'] = MP3;
    try {
      expect(soundSourceList('sfx', 'cursor')).toEqual([MP3]);
    } finally {
      SOUND_FILES['sfx/cursor'] = before!;
    }
  });

  it('the item icon helper follows a replaced icon', () => {
    const before = ITEM_ICONS.iron_sword;
    ITEM_ICONS.iron_sword = PNG;
    try {
      expect(getItemIcon('iron_sword')).toBe(PNG);
      expect(getItemIcon(null, 'sword')).toBe(PNG);
      expect(getItemIcon(null, 'lance')).toBe(shippedItemIcon('iron_lance'));
    } finally {
      ITEM_ICONS.iron_sword = before!;
    }
  });
});
