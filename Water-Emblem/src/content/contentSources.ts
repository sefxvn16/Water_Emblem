// The game data the admin page can change, and its original values (PLAN items 183, 210).
// Importing this changes nothing; contentBoot.ts applies the packs. The hosted site's server
// (server/adminApi.ts) imports it too, to check a pack before storing it.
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
import { TERRAIN_COLORS } from '../renderer/terrainStyle2d';
import { REGION_PORTRAITS, WORLD_MAP_IMAGES } from '../ui/worldMapImages';
import { ITEM_ICONS } from '../ui/itemIcon';
import { SOUND_FILES } from '../audio/soundSources';
import { UI_TEXTS } from './uiTexts';
import { collectContentBase, type ContentSources, type DataRow } from '../core/content/applyContent';
import { collectTuningBase, type TuningSources } from '../core/content/tuningPack';
import type { AdminBases } from '../core/content/adminPack';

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

export const tuningSources: TuningSources = {
  characters: contentSources.characters,
  classes: contentSources.classes,
  items: contentSources.items,
  terrains: contentSources.terrains,
};

/** Names, pictures and numbers as the game ships them. Read before any pack is applied. */
export const adminBases: AdminBases = {
  content: collectContentBase(contentSources),
  tuning: collectTuningBase(tuningSources),
};
