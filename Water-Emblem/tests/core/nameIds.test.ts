// Renaming a character follows ids, not names (PLAN item 211).
import { describe, expect, it } from 'vitest';
import charactersJson from '../../data/characters.json' with { type: 'json' };
import worldMapJson from '../../data/world_map.json' with { type: 'json' };
import chapter2Dialogues from '../../data/dialogues/chapter_02_dialogues.json' with { type: 'json' };
import { applyContentPack, collectContentBase, dialogueLines, type ContentSources, type DataRow } from '../../src/core/content/applyContent';
import { emptyContentPack, setContentValue } from '../../src/core/content/contentPack';
import { parseChapterDialogues } from '../../src/core/data/loadData';

function makeSources(): ContentSources {
  const copy = <T,>(value: T): T => structuredClone(value);
  return {
    characters: copy(charactersJson.characters) as unknown as DataRow[],
    classes: [], items: [], skills: [], terrains: [], terrainStyles: {}, chapters: [], maps: [], images: {},
    regions: copy(worldMapJson.regions) as unknown as DataRow[],
    dialogues: { chapter_02: copy(chapter2Dialogues) as unknown as DataRow },
  };
}

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('names follow ids (PLAN item 211)', () => {
  it('every dialogue line spoken by a character names that character by id', () => {
    const names = new Map((charactersJson.characters as { id: string; name: string }[]).map((c) => [c.name, c.id]));
    for (const [, line] of dialogueLines(chapter2Dialogues as unknown as DataRow)) {
      const id = names.get(String(line.speaker));
      if (id !== undefined) expect(line.speakerId).toBe(id);
    }
  });

  it('a renamed character renames its lines, its picture in them and the regions that list it', () => {
    const sources = makeSources();
    const base = collectContentBase(sources);
    let pack = emptyContentPack();
    pack = setContentValue(pack, base, 'characters', 'castor', 'name', 'Tên Mới');
    pack = setContentValue(pack, base, 'characters', 'castor', 'avatar', PNG);
    pack = setContentValue(pack, base, 'characters', 'caeda', 'name', 'Hoa Biển');
    applyContentPack(pack, sources);
    const lines = dialogueLines(sources.dialogues.chapter_02 as DataRow).map(([, line]) => line).filter((line) => line.speakerId === 'castor');
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line.speaker).toBe('Tên Mới');
      expect(line.avatarUrl).toBe(PNG);
    }
    const talys = (sources.regions as { id: string; notableCharacters: string[] }[]).find((r) => r.id === 'talys');
    expect(talys?.notableCharacters).toContain('Hoa Biển');
    expect(talys?.notableCharacters).not.toContain('Caeda');
  });

  it('the dialogue loader keeps the speaker id', () => {
    const loaded = parseChapterDialogues(chapter2Dialogues);
    expect(loaded.opening.some((line) => line.speakerId === 'marth')).toBe(true);
  });
});
