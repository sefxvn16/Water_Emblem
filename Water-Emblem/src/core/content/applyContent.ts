// Read the original display values out of the game data, and write a content
// pack's values back into it (PLAN item 183). The game data objects are
// changed in place, before the game parses them, so every screen that shows a
// name or a picture shows the pack's version without knowing about packs.
import { emptyTables, type ContentBase, type ContentPack } from './contentPack';

export type DataRow = Record<string, unknown>;

/** The game data the pack can change. Every object here is changed in place. */
export interface ContentSources {
  readonly characters: DataRow[];
  readonly classes: DataRow[];
  readonly items: DataRow[];
  readonly skills: DataRow[];
  readonly terrains: DataRow[];
  /** 2D board look per terrain id: bg (colour), label, icon, image. */
  readonly terrainStyles: Record<string, DataRow>;
  readonly chapters: DataRow[];
  readonly maps: DataRow[];
  /** Dialogue file per chapter id. */
  readonly dialogues: Record<string, DataRow>;
  readonly regions: DataRow[];
  /** Picture paths by key, e.g. world_map. */
  readonly images: Record<string, string>;
  /** Icon per item id. */
  readonly itemIcons?: Record<string, string>;
  /** Ruler portrait (image) and caption (title) per region id. */
  readonly regionPortraits?: Record<string, { image: string; title: string }>;
  /** Words written into screens, by id. */
  readonly texts?: Record<string, string>;
  /** Sound file per track, keyed "bgm/battle" or "sfx/cursor". */
  readonly sounds?: Record<string, string>;
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const isRow = (value: unknown): value is DataRow => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Unit rows of a chapter: units, optionalUnits and every reinforcement group. */
export function chapterUnitRows(chapter: DataRow): DataRow[] {
  const lists: unknown[] = [chapter.units, chapter.optionalUnits];
  if (Array.isArray(chapter.reinforcements)) {
    for (const group of chapter.reinforcements) if (isRow(group)) lists.push(group.units);
  }
  return lists.flatMap((list) => (Array.isArray(list) ? list.filter(isRow) : []));
}

/** Every dialogue line ({speaker, text}) in a dialogue file, keyed by its path such as "opening.0". */
export function dialogueLines(file: DataRow): [string, DataRow][] {
  const lines: [string, DataRow][] = [];
  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => {
        const key = path === '' ? String(index) : `${path}.${index}`;
        if (isRow(entry) && typeof entry.text === 'string') lines.push([key, entry]);
        else walk(entry, key);
      });
    } else if (isRow(value)) {
      for (const [key, entry] of Object.entries(value)) {
        if (path === '' && key === 'chapterId') continue;
        walk(entry, path === '' ? key : `${path}.${key}`);
      }
    }
  };
  walk(file, '');
  return lines;
}

const displayName = (row: DataRow): string => str(row.nameVi) || str(row.name);

/** Original values, read before any pack is applied. */
export function collectContentBase(sources: ContentSources): ContentBase {
  const base = emptyTables();
  for (const row of sources.characters) {
    base.characters[str(row.id)] = { name: str(row.name), title: str(row.title), avatar: str(row.avatarUrl) };
  }
  for (const row of sources.classes) base.classes[str(row.id)] = { name: str(row.name) };
  for (const row of sources.items) base.items[str(row.id)] = { name: str(row.name), image: sources.itemIcons?.[str(row.id)] ?? '' };
  for (const row of sources.skills) base.skills[str(row.id)] = { name: str(row.name), description: str(row.description) };
  for (const row of sources.terrains) {
    const style = sources.terrainStyles[str(row.id)] ?? {};
    base.terrains[str(row.id)] = { name: displayName(row), icon: str(style.icon), color: str(style.bg), image: str(style.image) };
  }
  const characterName = new Map(sources.characters.map((row) => [str(row.id), str(row.name)]));
  for (const chapter of sources.chapters) {
    const objective = isRow(chapter.objective) ? chapter.objective : {};
    base.chapters[str(chapter.id)] = { name: str(chapter.name), objective: str(objective.descriptionVi) || str(objective.description) };
    for (const unit of chapterUnitRows(chapter)) {
      base.units[`${str(chapter.id)}/${str(unit.id)}`] = { name: str(unit.name) || (characterName.get(str(unit.characterId)) ?? '') };
    }
  }
  for (const row of sources.maps) base.maps[str(row.id)] = { name: str(row.name) };
  for (const [chapterId, file] of Object.entries(sources.dialogues)) {
    for (const [path, line] of dialogueLines(file)) {
      base.dialogues[`${chapterId}/${path}`] = { speaker: str(line.speaker), text: str(line.text) };
      if (str(line.speaker) !== '') base.speakers[str(line.speaker)] = { name: str(line.speaker) };
    }
  }
  for (const row of sources.regions) {
    const portrait = sources.regionPortraits?.[str(row.id)];
    const notable = Array.isArray(row.notableCharacters) ? row.notableCharacters.map(str).join(', ') : '';
    base.regions[str(row.id)] = {
      name: displayName(row), ruler: str(row.ruler), notable, description: str(row.description),
      figure: portrait?.title ?? '', portrait: portrait?.image ?? '',
    };
  }
  for (const [key, url] of Object.entries(sources.images)) base.images[key] = { image: url };
  for (const [key, text] of Object.entries(sources.texts ?? {})) base.texts[key] = { text };
  for (const [key, file] of Object.entries(sources.sounds ?? {})) base.sounds[key] = { audio: file };
  return base;
}

function setName(row: DataRow, name: string | undefined): void {
  if (name === undefined) return;
  row.name = name;
  if ('nameVi' in row) row.nameVi = name;
}

/** Write a checked pack into the game data. Call once, after collectContentBase. */
export function applyContentPack(pack: ContentPack, sources: ContentSources): void {
  const renamed = new Map<string, string>();
  const avatarSwap = new Map<string, string>();
  const originalName = new Map<string, string>();
  for (const row of sources.characters) {
    const id = str(row.id);
    originalName.set(id, str(row.name));
    const change = pack.characters[id];
    if (!change) continue;
    if (change.name !== undefined) renamed.set(str(row.name), change.name);
    if (change.avatar !== undefined) avatarSwap.set(str(row.avatarUrl), change.avatar);
    setName(row, change.name);
    if (change.title !== undefined) row.title = change.title;
    if (change.avatar !== undefined) row.avatarUrl = change.avatar;
  }
  for (const chapter of sources.chapters) {
    const chapterId = str(chapter.id);
    const change = pack.chapters[chapterId];
    if (change?.name !== undefined) chapter.name = change.name;
    if (change?.objective !== undefined && isRow(chapter.objective)) {
      chapter.objective.description = change.objective;
      if ('descriptionVi' in chapter.objective) chapter.objective.descriptionVi = change.objective;
    }
    for (const unit of chapterUnitRows(chapter)) {
      // A unit named like its character follows the character's new name.
      const characterNew = pack.characters[str(unit.characterId)]?.name;
      if (characterNew !== undefined && typeof unit.name === 'string' && unit.name === originalName.get(str(unit.characterId))) {
        unit.name = characterNew;
      }
      const own = pack.units[`${chapterId}/${str(unit.id)}`]?.name;
      if (own !== undefined) unit.name = own;
    }
  }
  for (const row of sources.classes) setName(row, pack.classes[str(row.id)]?.name);
  for (const row of sources.items) {
    const change = pack.items[str(row.id)];
    setName(row, change?.name);
    if (change?.image !== undefined && sources.itemIcons) sources.itemIcons[str(row.id)] = change.image;
  }
  for (const row of sources.skills) {
    const change = pack.skills[str(row.id)];
    setName(row, change?.name);
    if (change?.description !== undefined) row.description = change.description;
  }
  for (const row of sources.terrains) {
    const change = pack.terrains[str(row.id)];
    if (!change) continue;
    setName(row, change.name);
    const style = sources.terrainStyles[str(row.id)];
    if (!style) continue;
    if (change.name !== undefined) style.label = change.name;
    if (change.icon !== undefined) style.icon = change.icon;
    if (change.color !== undefined) style.bg = change.color;
    if (change.image !== undefined) style.image = change.image;
  }
  for (const row of sources.maps) setName(row, pack.maps[str(row.id)]?.name);
  for (const row of sources.regions) {
    const change = pack.regions[str(row.id)];
    setName(row, change?.name);
    if (change?.ruler !== undefined) row.ruler = change.ruler;
    if (change?.description !== undefined) row.description = change.description;
    if (change?.notable !== undefined) row.notableCharacters = change.notable.split(',').map((name) => name.trim()).filter((name) => name !== '');
    else if (Array.isArray(row.notableCharacters)) row.notableCharacters = row.notableCharacters.map((name) => renamed.get(str(name)) ?? name);
    if (!sources.regionPortraits || (change?.figure === undefined && change?.portrait === undefined)) continue;
    const old = sources.regionPortraits[str(row.id)] ?? { image: '', title: '' };
    sources.regionPortraits[str(row.id)] = { image: change.portrait ?? old.image, title: change.figure ?? old.title };
  }
  for (const [chapterId, file] of Object.entries(sources.dialogues)) {
    for (const [path, line] of dialogueLines(file)) {
      const own = pack.dialogues[`${chapterId}/${path}`];
      const speaker = str(line.speaker);
      // A line that names its character by id follows that character; older lines match the shipped name.
      const character = typeof line.speakerId === 'string' ? pack.characters[line.speakerId] : undefined;
      const newSpeaker = own?.speaker ?? pack.speakers[speaker]?.name ?? character?.name ?? renamed.get(speaker);
      if (newSpeaker !== undefined) line.speaker = newSpeaker;
      if (own?.text !== undefined) line.text = own.text;
      const avatar = character?.avatar ?? avatarSwap.get(str(line.avatarUrl));
      if (avatar !== undefined) line.avatarUrl = avatar;
    }
  }
  for (const key of Object.keys(sources.images)) {
    const image = pack.images[key]?.image;
    if (image !== undefined) sources.images[key] = image;
  }
  const { texts, sounds } = sources;
  for (const key of Object.keys(texts ?? {})) {
    const text = pack.texts[key]?.text;
    if (texts && text !== undefined) texts[key] = text;
  }
  for (const key of Object.keys(sounds ?? {})) {
    const audio = pack.sounds[key]?.audio;
    if (sounds && audio !== undefined) sounds[key] = audio;
  }
}
