/**
 * Pure edits on a stage draft (PLAN item 180). A draft is the raw JSON of a
 * stage package (see stagePackage.ts); every function returns a new draft and
 * never mutates its input, so the editor can keep an undo history cheaply.
 * Checking stays in checkStagePackage: these edits only keep the draft
 * consistent where the editor itself can (villages and chests follow their tiles).
 */

export interface DraftPosition { readonly x: number; readonly y: number }

export interface DraftUnit {
  readonly id: string;
  readonly characterId: string;
  readonly faction: 'player' | 'enemy' | 'ally';
  readonly position: DraftPosition;
  readonly weaponId: string;
  readonly name?: string;
  readonly aiRole?: string;
  readonly [key: string]: unknown;
}

export interface DraftReward { readonly type: 'gold' | 'item'; readonly amount?: number; readonly itemId?: string }

export interface StageDraft {
  readonly format: 'water-emblem-stage';
  readonly version: 1;
  readonly map: { readonly id: string; readonly name: string; readonly width: number; readonly height: number; readonly grid: readonly (readonly string[])[]; readonly elevations?: readonly (readonly number[])[] };
  readonly chapter: {
    readonly id: string;
    readonly name: string;
    readonly mapId: string;
    readonly lordUnitId: string;
    readonly objective: { readonly type: string; readonly bossUnitId?: string; readonly description?: string; readonly [key: string]: unknown };
    readonly units: readonly DraftUnit[];
    readonly villages?: readonly { readonly id: string; readonly name: string; readonly position: DraftPosition; readonly reward: DraftReward }[];
    readonly chests?: readonly { readonly id: string; readonly position: DraftPosition; readonly reward: DraftReward }[];
    readonly [key: string]: unknown;
  };
  readonly characters?: readonly Record<string, unknown>[];
}

/** Default reward for a village or chest that the author paints; they can edit it in the file afterwards. */
export const DEFAULT_VILLAGE_REWARD: DraftReward = { type: 'item', itemId: 'vulnerary' };
export const DEFAULT_CHEST_REWARD: DraftReward = { type: 'gold', amount: 500 };

const same = (a: DraftPosition, b: DraftPosition): boolean => a.x === b.x && a.y === b.y;

export function newDraft(id: string, name: string, width: number, height: number): StageDraft {
  return {
    format: 'water-emblem-stage',
    version: 1,
    map: { id, name, width, height, grid: Array.from({ length: height }, () => Array.from({ length: width }, () => 'plains')) },
    chapter: { id, name, mapId: id, lordUnitId: '', objective: { type: 'rout', description: '' }, units: [], villages: [], chests: [] },
    characters: [],
  };
}

function freeId(prefix: string, taken: readonly string[]): string {
  let n = 1;
  while (taken.includes(`${prefix}_${n}`)) n += 1;
  return `${prefix}_${n}`;
}

/** Sets one tile's terrain. Painting a village or chest tile adds its entry; painting over one removes it. */
export function paintTile(draft: StageDraft, pos: DraftPosition, terrainId: string): StageDraft {
  const { map, chapter } = draft;
  if (pos.x < 0 || pos.y < 0 || pos.x >= map.width || pos.y >= map.height) return draft;
  const grid = map.grid.map((row, y) => (y === pos.y ? row.map((cell, x) => (x === pos.x ? terrainId : cell)) : row));
  let villages = (chapter.villages ?? []).filter((v) => !same(v.position, pos));
  let chests = (chapter.chests ?? []).filter((c) => !same(c.position, pos));
  if (terrainId === 'village') {
    const id = freeId('village', villages.map((v) => v.id));
    villages = [...villages, { id, name: `Làng ${villages.length + 1}`, position: pos, reward: DEFAULT_VILLAGE_REWARD }];
  }
  if (terrainId === 'chest') {
    chests = [...chests, { id: freeId('chest', chests.map((c) => c.id)), position: pos, reward: DEFAULT_CHEST_REWARD }];
  }
  return { ...draft, map: { ...map, grid }, chapter: { ...chapter, villages, chests } };
}

/** Puts a unit on a tile, replacing any unit there. The first player unit becomes the lord when none is set. */
export function placeUnit(
  draft: StageDraft,
  pos: DraftPosition,
  unit: { readonly characterId: string; readonly faction: DraftUnit['faction']; readonly weaponId: string; readonly aiRole?: string },
): StageDraft {
  const { chapter } = removeUnitAt(draft, pos);
  const kept = chapter.units;
  const id = freeId(unit.characterId.replace(/^stage_/, ''), kept.map((u) => u.id));
  const placed: DraftUnit = {
    id,
    characterId: unit.characterId,
    faction: unit.faction,
    position: pos,
    weaponId: unit.weaponId,
    ...(unit.faction === 'enemy' && unit.aiRole ? { aiRole: unit.aiRole } : {}),
  };
  const lordUnitId = chapter.lordUnitId === '' && unit.faction === 'player' ? id : chapter.lordUnitId;
  return { ...draft, chapter: { ...chapter, lordUnitId, units: [...kept, placed] } };
}

/** Removes the unit on a tile; clears the lord or boss pointer when that unit was removed. */
export function removeUnitAt(draft: StageDraft, pos: DraftPosition): StageDraft {
  const { chapter } = draft;
  const gone = chapter.units.find((u) => same(u.position, pos));
  if (!gone) return draft;
  const objective = chapter.objective.bossUnitId === gone.id ? { ...chapter.objective, bossUnitId: '' } : chapter.objective;
  return {
    ...draft,
    chapter: {
      ...chapter,
      units: chapter.units.filter((u) => u !== gone),
      lordUnitId: chapter.lordUnitId === gone.id ? '' : chapter.lordUnitId,
      objective,
    },
  };
}

/** Sets the win condition to rout or defeat_boss (the two the editor offers; others are written in the file). */
export function setObjective(draft: StageDraft, type: 'rout' | 'defeat_boss', bossUnitId = '', description = ''): StageDraft {
  const objective = type === 'defeat_boss' ? { type, bossUnitId, description } : { type, description };
  return { ...draft, chapter: { ...draft.chapter, objective } };
}

export function setLord(draft: StageDraft, unitId: string): StageDraft {
  return { ...draft, chapter: { ...draft.chapter, lordUnitId: unitId } };
}

/** Renames the stage; map id, chapter id and mapId stay in step. */
export function renameStage(draft: StageDraft, id: string, name: string): StageDraft {
  return { ...draft, map: { ...draft.map, id, name }, chapter: { ...draft.chapter, id, name, mapId: id } };
}
