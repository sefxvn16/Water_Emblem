import type { UnitFaction } from '../core/grid/types';
import fe3SpritesJson from '../../data/fe3_sprites.json' with { type: 'json' };

export type BattleAnimAction = 'idle' | 'move' | 'attack' | 'dodge' | 'crit';

export interface BattleSpriteSheet {
  readonly url: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frameCount: number;
  readonly style: 'melee' | 'ranged';
  readonly moveKind?: 'foot' | 'cavalry' | 'flier';
  readonly sequences: {
    readonly idle: readonly number[];
    readonly move: readonly number[];
    readonly attack: readonly number[];
    readonly dodge: readonly number[];
    readonly crit: readonly number[];
  };
  readonly impactIndex: number;
}

interface MapSpritePair {
  readonly player: string;
  readonly enemy: string;
}

const mapSpritesByClass: Readonly<Record<string, MapSpritePair>> = fe3SpritesJson.mapSprites;
const battleSpritesByKey: Readonly<Record<string, BattleSpriteSheet>> = fe3SpritesJson.battleSprites as Readonly<Record<string, BattleSpriteSheet>>;
const classToBattleKey: Readonly<Record<string, string>> = fe3SpritesJson.classToBattleSprite;
const unitOverrides: Readonly<Record<string, string>> = fe3SpritesJson.unitOverrides;
const battleBackgrounds: Readonly<Record<string, string>> = fe3SpritesJson.battleBackgrounds;

/** Returns the animated FE3 map GIF URL for a class and faction. */
export function resolveMapSprite(classId: string, faction: UnitFaction): string | undefined {
  const pair = mapSpritesByClass[classId];
  if (!pair) return undefined;
  return faction === 'enemy' ? pair.enemy : pair.player;
}

/** Returns the multi-frame battle sprite strip metadata for a unit/class. */
export function resolveBattleSprite(classId?: string, unitId?: string): BattleSpriteSheet | undefined {
  const overrideKey = unitId ? unitOverrides[unitId] : undefined;
  if (overrideKey && battleSpritesByKey[overrideKey]) {
    return battleSpritesByKey[overrideKey];
  }
  const classKey = classId ? classToBattleKey[classId] : undefined;
  return classKey ? battleSpritesByKey[classKey] : undefined;
}

/** Returns the FE3 battle background URL matching the defender's terrain. */
export function resolveBattleBackground(terrainId?: string): string {
  if (terrainId && battleBackgrounds[terrainId]) {
    return battleBackgrounds[terrainId];
  }
  return battleBackgrounds.default ?? '/backgrounds/battle/plains.svg';
}
