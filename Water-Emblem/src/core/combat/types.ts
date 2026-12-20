import { GridUnit, MoveType } from '../grid/types';

export type WeaponType = 'sword' | 'lance' | 'axe' | 'bow' | 'tome' | 'staff' | 'consumable';

export interface ItemDefinition {
  readonly id: string;
  readonly name: string;
  readonly nameVi: string;
  readonly type: WeaponType;
  readonly might: number;
  readonly hit: number;
  readonly weight: number;
  readonly crit: number;
  readonly minRange: number;
  readonly maxRange: number;
  readonly maxUses: number;
  readonly requiredRank?: 'E' | 'D' | 'C' | 'B' | 'A';
  readonly healBase?: number;
  readonly healMagDivisor?: number;
  readonly healAmount?: number;
  /** Item role declared in data/items.json (PLAN item 134): healing consumable, door key, or the lord's chest key. */
  readonly itemRole?: 'healing' | 'masterKey' | 'lordChestKey' | 'heldStatBonus' | 'statBooster';
  /** FE12 permanent stat booster (PLAN 243): stats added once when used. */
  readonly statBoost?: Partial<Record<'hp' | 'str' | 'mag' | 'skill' | 'spd' | 'lck' | 'def' | 'res' | 'mov', number>>;
  /** FE12 Star Shards / Starsphere: stat bonus while carried, not capped (PLAN 224). */
  /** FE12 Dragonstone: stats added while the stone is equipped, in battle only. */
  readonly stoneBonus?: Partial<Record<'str' | 'mag' | 'skill' | 'spd' | 'lck' | 'def' | 'res', number>>;
  readonly heldStatBonus?: Partial<Record<'str' | 'mag' | 'skill' | 'spd' | 'lck' | 'def' | 'res', number>>;
  /** Shop price in gold (PLAN item 91; FE11 values in data/items.json). */
  readonly price?: number;
  /** False = never sold in shops (personal weapons, Master Seal, Warp, Devil Axe). */
  readonly buyable?: boolean;
  readonly effectiveAgainst: readonly MoveType[];
  /** FE12 Divinestone: effective against Manaketes (dragon units), fireemblemwiki.org/wiki/Divinestone. */
  readonly effectiveAgainstDragons?: boolean;
  /** FE12 Magestone: the holder takes no damage from magic attacks, fireemblemwiki.org/wiki/Magestone. */
  readonly negatesMagic?: boolean;
  /** FE12 Falchion: never loses uses (PLAN 227). */
  readonly unbreakable?: boolean;
  /** FE11/FE12 personal weapons (Rapier, Falchion: Marth only, PLAN 242):
   * only units with one of these ids can wield it. */
  readonly wielders?: readonly string[];
  readonly isMagic?: boolean;
  /** Devil-weapon backfire base (PLAN item 153, FE11): each strike has a
   * (backfireBase − Luck)% chance (minimum 1%) to hit the user instead. */
  readonly backfireBase?: number;
  /** Warp staff (PLAN item 156, FE11/FE12): sends an adjacent ally to any
   * traversable visible tile. */
  readonly warp?: boolean;
  /** FE12 Hammerne (PLAN 244): fully repairs one weapon or staff of an adjacent ally. */
  readonly repair?: boolean;
}

export interface UnitCombatStats {
  hp: number;
  maxHp: number;
  str: number;
  mag: number;
  skill: number;
  spd: number;
  lck: number;
  def: number;
  res: number;
  bld?: number;
}

export interface CombatSideForecast {
  readonly unit: GridUnit;
  readonly stats: UnitCombatStats;
  readonly weapon?: ItemDefinition;
  readonly damage: number;
  readonly hitRate: number;
  readonly critRate: number;
  readonly attackSpeed: number;
  readonly attackCount: number;
  readonly canCounter: boolean;
  /** Sure Strike proc chance (PLAN item 152), rolled at execution. */
  readonly sureStrikeChance?: number;
  /** Pavise proc chance (PLAN item 152), rolled at execution. */
  readonly paviseChance?: number;
}

export interface CombatForecast {
  readonly attacker: CombatSideForecast;
  readonly defender: CombatSideForecast;
  readonly distance: number;
}

export interface SingleAttackEvent {
  readonly attackerId: string;
  readonly defenderId: string;
  readonly isHit: boolean;
  readonly isCrit: boolean;
  readonly damageDealt: number;
  readonly defenderHpAfter: number;
  /** Devil-weapon backfire (PLAN item 153): the strike hit its own user. */
  readonly isBackfire?: boolean;
  /** Pavise proc (PLAN item 152): damage was halved. */
  readonly isPavise?: boolean;
}

export interface CombatResult {
  readonly forecast: CombatForecast;
  readonly events: readonly SingleAttackEvent[];
  readonly unitDefeatedId?: string;
}
