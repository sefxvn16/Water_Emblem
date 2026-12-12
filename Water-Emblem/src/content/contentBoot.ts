// Start-up step for the content pack (PLAN item 183). main.tsx imports this
// module first, so it runs before any game module parses the data: it reads
// the original names and pictures, then writes the pack's values into the
// same data objects. The pack is data/content/content_pack.json, with the
// admin page's saved copy (browser storage) on top.
import charactersJson from '../../data/characters.json' with { type: 'json' };
import classesJson from '../../data/classes.json' with { type: 'json' };
import itemsJson from '../../data/items.json' with { type: 'json' };
import skillsJson from '../../data/skills.json' with { type: 'json' };
import terrainsJson from '../../data/terrains.json' with { type: 'json' };
import worldMapJson from '../../data/world_map.json' with { type: 'json' };
import testChapterJson from '../../data/chapters/test_chapter_01.json' with { type: 'json' };
import talysChapterJson from '../../data/chapters/chapter_01_talys.json' with { type: 'json' };
import galderChapterJson from '../../data/chapters/chapter_02_galder.json' with { type: 'json' };
import devilMountainChapterJson from '../../data/chapters/chapter_03_devil_mountain.json' with { type: 'json' };
import testMapJson from '../../data/maps/test_map_01.json' with { type: 'json' };
import talysMapJson from '../../data/maps/chapter_01_talys.json' with { type: 'json' };
import galderMapJson from '../../data/maps/chapter_02_galder.json' with { type: 'json' };
import devilMountainMapJson from '../../data/maps/chapter_03_devil_mountain.json' with { type: 'json' };
import aurelisMapJson from '../../data/maps/chapter_04_champions_of_aurelis.json' with { type: 'json' };
import ch01Dialogues from '../../data/dialogues/chapter_01_dialogues.json' with { type: 'json' };
import ch02Dialogues from '../../data/dialogues/chapter_02_dialogues.json' with { type: 'json' };
import ch03Dialogues from '../../data/dialogues/chapter_03_dialogues.json' with { type: 'json' };
import defaultPackJson from '../../data/content/content_pack.json' with { type: 'json' };
import { TERRAIN_COLORS } from '../renderer/terrainStyle2d';
import { REGION_PORTRAITS, WORLD_MAP_IMAGES } from '../ui/worldMapImages';
import { ITEM_ICONS } from '../ui/itemIcon';
import { SOUND_FILES } from '../audio/soundSources';
import { UI_TEXTS } from './uiTexts';
import { applyContentPack, collectContentBase, type ContentSources, type DataRow } from '../core/content/applyContent';
import { checkContentPack, emptyContentPack, mergeContentPacks, type ContentPack } from '../core/content/contentPack';

/** Browser storage key of the pack saved by the admin page. */
export const CONTENT_STORAGE_KEY = 'water-emblem:content-pack';

const rows = (value: unknown): DataRow[] => value as DataRow[];

export const contentSources: ContentSources = {
  characters: rows(charactersJson.characters),
  classes: rows(classesJson.classes),
  items: rows(itemsJson.items),
  skills: rows(skillsJson.skills),
  terrains: rows(terrainsJson.terrains),
  terrainStyles: TERRAIN_COLORS as unknown as Record<string, DataRow>,
  chapters: rows([talysChapterJson, galderChapterJson, devilMountainChapterJson, testChapterJson]),
  maps: rows([talysMapJson, galderMapJson, devilMountainMapJson, aurelisMapJson, testMapJson]),
  dialogues: {
    chapter_01: ch01Dialogues as unknown as DataRow,
    chapter_02: ch02Dialogues as unknown as DataRow,
    chapter_03: ch03Dialogues as unknown as DataRow,
  },
  regions: rows(worldMapJson.regions),
  images: WORLD_MAP_IMAGES,
  itemIcons: ITEM_ICONS,
  regionPortraits: REGION_PORTRAITS,
  texts: UI_TEXTS,
  sounds: SOUND_FILES,
};

/** Names and pictures as the game ships them, before any pack. */
export const contentBase = collectContentBase(contentSources);

function readPacks(): { defaultPack: ContentPack; savedPack: ContentPack | null; problem: string | null } {
  const fromFile = checkContentPack(defaultPackJson, contentBase);
  const defaultPack = fromFile.ok ? fromFile.pack : emptyContentPack();
  let problem = fromFile.ok ? null : 'data/content/content_pack.json không hợp lệ nên bị bỏ qua.';
  let savedPack: ContentPack | null = null;
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(CONTENT_STORAGE_KEY);
    if (raw !== null) {
      const saved = checkContentPack(JSON.parse(raw), contentBase);
      if (saved.ok) savedPack = saved.pack;
      else problem = 'Bản lưu trong trình duyệt không hợp lệ nên bị bỏ qua.';
    }
  } catch {
    problem = 'Không đọc được bản lưu trong trình duyệt nên bị bỏ qua.';
  }
  return { defaultPack, savedPack, problem };
}

const packs = readPacks();
/** Pack shipped in data/content (what a fresh browser sees). */
export const defaultContentPack = packs.defaultPack;
/** Pack saved by the admin page in this browser, if any. */
export const savedContentPack = packs.savedPack;
/** Why a pack was skipped at start-up, for the admin page to show. */
export const contentBootProblem = packs.problem;
/** The pack the game is using now. */
export const activeContentPack = savedContentPack ? mergeContentPacks(defaultContentPack, savedContentPack) : defaultContentPack;

applyContentPack(activeContentPack, contentSources);
