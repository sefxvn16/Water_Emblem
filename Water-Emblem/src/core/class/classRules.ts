import classesJson from '../../../data/classes.json' with { type: 'json' };
import balanceConfig from '../../../data/balance.json' with { type: 'json' };
import type { ItemDefinition } from '../combat/types';
import type { GridUnit, MoveType } from '../grid/types';
import type { ExtendedUnitState } from '../data/chapterData';

export interface ClassDefinition {
  readonly id: string;
  readonly name: string;
  readonly nameVi: string;
  readonly moveType: MoveType;
  readonly baseMov: number;
  readonly usableWeapons: readonly string[];
  readonly baseStats: Readonly<Record<string, number>>;
  readonly promotions: readonly string[];
  readonly tier: 'base' | 'promoted' | 'dismounted';
  readonly mountKind?: 'ground' | 'flying';
  /** Thief-line classes open chests and doors without a key (PLAN item 92). */
  readonly canOpenLocks?: boolean;
  /** Class this mounted class becomes when dismounted (PLAN item 134). */
  readonly dismountedClassId?: string;
  /** Per-weapon-type attack range override (PLAN item 134). */
  readonly weaponRangeOverrides?: Readonly<Record<string, { readonly min: number; readonly max: number }>>;
  /** Archer-line classes may man a ballista (PLAN items 122, 134). */
  readonly canUseBallista?: boolean;
  /** Extra kill EXP awarded for defeating this class (PLAN item 134). */
  readonly killExpBonus?: number;
  /** Manakete transformation (PLAN items 121, 134). */
  readonly canTransform?: boolean;
  /** Level cap for this class; FE12 Manakete is 30 (PLAN 227). Default from balance.json. */
  readonly maxLevel?: number;
  readonly maxStats?: Readonly<Record<string, number>>;
  readonly transformWeaponId?: string;
  /** Chameleon imitation (PLAN items 124, 134). */
  readonly canImitate?: boolean;
  readonly hitBonus?: number;
  /** FE12 class avoid bonus (Swordmaster +10). */
  readonly avoidBonus?: number;
  readonly critBonus?: number;
  /** Class skill id (PLAN item 113, N02). */
  readonly classSkill?: string;
  readonly sourceClass?: string;
  /** Where the class growth numbers come from (PLAN item 224). */
  readonly growthSource?: string;
  readonly growths?: Readonly<Record<string, number>>;
}

const classById = new Map<string, ClassDefinition>(
  (classesJson.classes as ClassDefinition[]).map((entry) => [entry.id, entry]),
);

// PLAN item 134 (R8): a mounted class must declare its dismounted form in
// data; fail loudly at load instead of silently falling back to a fixed class.
for (const definition of classById.values()) {
  if (definition.mountKind && !definition.dismountedClassId) {
    throw new Error(`Class ${definition.id} is mounted but declares no dismountedClassId in data/classes.json`);
  }
  if (definition.dismountedClassId && !classById.has(definition.dismountedClassId)) {
    throw new Error(`Class ${definition.id} declares unknown dismountedClassId ${definition.dismountedClassId}`);
  }
}

export function getClassDefinition(classId: string | undefined): ClassDefinition | undefined {
  return classId === undefined ? undefined : classById.get(classId);
}

/** The dismounted form declared for a mounted class (PLAN item 134). */
export function getDismountedClassId(mountedClassId: string | undefined): string | undefined {
  return getClassDefinition(mountedClassId)?.dismountedClassId;
}

/**
 * True when the class exists only as the dismounted form of a
 * ground-mounted class (tier 'dismounted' and declared by a ground class).
 * Lord does not qualify: it is also a normal base class.
 */
export function isGroundDismountedForm(classId: string | undefined): boolean {
  const form = getClassDefinition(classId);
  if (!form || form.tier !== 'dismounted') return false;
  for (const definition of classById.values()) {
    if (definition.mountKind === 'ground' && definition.dismountedClassId === classId) return true;
  }
  return false;
}

/** Skills on or off for the whole game (data/balance.json `skillsEnabled`, PLAN item 224). */
export const SKILLS_ENABLED: boolean = (balanceConfig as { skillsEnabled?: boolean }).skillsEnabled !== false;

/**
 * All skill ids of a unit: personal skill + current class skill (PLAN 112/113).
 * Owner decision 2026-12-13 (PLAN item 224): like FE12, no unit has skills;
 * the skill data stays in the repo and comes back when `skillsEnabled` is true.
 * Class-innate traits that FE12 does have (crit bonus, avoid bonus, opening
 * locks) are class fields, not skills, and stay on.
 */
export function skillIdsOf(entry: ExtendedUnitState): string[] {
  return SKILLS_ENABLED ? skillIdsWhenEnabled(entry) : [];
}

/** The skills a unit would have with skills switched on (kept for the data and its tests). */
export function skillIdsWhenEnabled(entry: ExtendedUnitState): string[] {
  const ids: string[] = [];
  if (entry.personalSkill) ids.push(entry.personalSkill);
  const classSkill = getClassDefinition(entry.unit.classId)?.classSkill;
  if (classSkill) ids.push(classSkill);
  return ids;
}

/**
 * Reclass (PLAN item 114, N04): change to another class of the same tier
 * whose weapon types overlap the current class. Level/EXP/stats are kept
 * [Giả định]; movement and class skill follow the new class.
 */
export function reclassUnit(entry: ExtendedUnitState, targetClassId: string): ExtendedUnitState | null {
  const currentClass = getClassDefinition(entry.unit.classId);
  const targetClass = getClassDefinition(targetClassId);
  if (!currentClass || !targetClass || targetClass.id === currentClass.id) return null;
  if (targetClass.tier !== currentClass.tier) return null;
  if (targetClass.id === 'lord' || targetClass.id === 'dancer') return null;
  const overlap = targetClass.usableWeapons.some((w) => currentClass.usableWeapons.includes(w));
  if (!overlap) return null;
  return {
    ...entry,
    unit: {
      ...entry.unit,
      classId: targetClass.id,
      mountedClassId: undefined,
      moveType: targetClass.moveType,
      mov: targetClass.baseMov + (entry.unit.movBonus ?? 0),
    },
  };
}

export function reclassOptions(entry: ExtendedUnitState): ClassDefinition[] {
  const currentClass = getClassDefinition(entry.unit.classId);
  if (!currentClass) return [];
  return Array.from(classById.values()).filter((candidate) => {
    if (candidate.id === currentClass.id || candidate.tier !== currentClass.tier) return false;
    if (candidate.id === 'lord' || candidate.id === 'dancer') return false;
    return candidate.usableWeapons.some((w) => currentClass.usableWeapons.includes(w));
  });
}

/** FE11/FE12 personal weapons (Rapier, Falchion) can be equipped only by
 * their owners (PLAN 242). Checked where a weapon is equipped or used, so a
 * forecast for a weapon already in hand is unchanged. */
export function isWielder(unit: GridUnit, weapon: ItemDefinition): boolean {
  return !weapon.wielders || weapon.wielders.includes(unit.id);
}

export function isWeaponUsable(unit: GridUnit, weapon: ItemDefinition): boolean {
  if (weapon.type === 'consumable') return false;
  const definition = getClassDefinition(unit.classId);
  if (definition && !definition.usableWeapons.includes(weapon.type)) return false;
  // FE12: only Manaketes use Dragonstones, and Manaketes use nothing else (PLAN 224).
  if (Boolean(weapon.stoneBonus) !== (definition?.canTransform === true)) return false;
  const ranks = ['E', 'D', 'C', 'B', 'A'];
  const held = unit.weaponRanks?.[weapon.type] ?? 'E';
  return ranks.indexOf(held) >= ranks.indexOf(weapon.requiredRank ?? 'E');
}

export function getAttackRange(unit: GridUnit, weapon: ItemDefinition | undefined, terrainId?: string): { min: number; max: number } {
  if (!weapon || weapon.type === 'staff' || !isWeaponUsable(unit, weapon)) return { min: 1, max: 0 };
  const definition = getClassDefinition(unit.classId);
  // PLAN item 122 (A14): an archer-line unit manning a ballista shoots 3-10.
  if (terrainId === 'ballista' && weapon.type === 'bow' && definition?.canUseBallista) {
    return { min: balanceConfig.ballista.minRange, max: balanceConfig.ballista.maxRange };
  }
  // PLAN item 134: per-class range overrides come from class data.
  const override = definition?.weaponRangeOverrides?.[weapon.type];
  if (override) return { min: override.min, max: override.max };
  return { min: weapon.minRange, max: weapon.maxRange };
}

export function changeMountedState(entry: ExtendedUnitState, mounted: boolean): ExtendedUnitState | null {
  const unit = entry.unit;
  const currentClass = getClassDefinition(unit.classId);
  if (!currentClass) return null;
  if (!mounted && currentClass.mountKind) {
    // PLAN item 129: every mounted class can dismount. PLAN item 134: the
    // destination class is declared per mounted class in classes.json
    // (ground mounts to lord/paladin, flying mounts to the dismounted
    // pegasus form).
    const destination = getClassDefinition(currentClass.dismountedClassId);
    if (!destination) return null;
    return {
      ...entry,
      unit: {
        ...unit,
        classId: destination.id,
        mountedClassId: unit.classId,
        moveType: destination.moveType,
        mov: destination.baseMov + (unit.movBonus ?? 0),
      },
    };
  }
  if (mounted && unit.mountedClassId) {
    const destination = getClassDefinition(unit.mountedClassId);
    if (!destination || !destination.mountKind) return null;
    return {
      ...entry,
      unit: {
        ...unit,
        classId: destination.id,
        mountedClassId: undefined,
        moveType: destination.moveType,
        mov: destination.baseMov + (unit.movBonus ?? 0),
      },
    };
  }
  return null;
}

export function promoteUnit(
  entry: ExtendedUnitState,
  targetClassId: string,
  hasPromotionItem: boolean,
): ExtendedUnitState | null {
  const { unit, stats } = entry;
  const currentClass = getClassDefinition(unit.classId);
  const targetClass = getClassDefinition(targetClassId);
  // FE11 item.cpp:182-215 requires a promotion item and level 10
  // (level threshold in data/balance.json, PLAN item 134).
  if (!hasPromotionItem || entry.level < balanceConfig.promotionLevel || !currentClass || !targetClass
    || !currentClass.promotions.includes(targetClassId)) return null;
  const nextStats = { ...stats };
  for (const key of ['str', 'mag', 'skill', 'spd', 'lck', 'def', 'res'] as const) {
    nextStats[key] = Math.min(balanceConfig.statCaps.stat, stats[key] + Math.max(0, (targetClass.baseStats[key] ?? 0) - (currentClass.baseStats[key] ?? 0)));
  }
  const hpGain = Math.max(0, (targetClass.baseStats.hp ?? 0) - (currentClass.baseStats.hp ?? 0));
  nextStats.maxHp = Math.min(balanceConfig.statCaps.hp, stats.maxHp + hpGain);
  nextStats.hp = Math.min(nextStats.maxHp, stats.hp + hpGain);
  return {
    ...entry,
    // FE11 unit.cpp:2049-2058 resets level and EXP on job change.
    level: 1,
    exp: 0,
    unit: {
      ...unit,
      classId: targetClass.id,
      mountedClassId: undefined,
      moveType: targetClass.moveType,
      mov: targetClass.baseMov + (unit.movBonus ?? 0),
    },
    stats: nextStats,
  };
}

function spendItem(entry: ExtendedUnitState, itemId: string): ExtendedUnitState | null {
  const index = entry.inventory.findIndex((item) => item.itemId === itemId && item.uses > 0);
  if (index < 0) return null;
  const inventory = entry.inventory.map((item, itemIndex) =>
    itemIndex === index ? { ...item, uses: item.uses - 1 } : { ...item });
  return { ...entry, inventory: inventory.filter((item) => item.uses > 0) };
}

/**
 * Items the unit can use to heal itself: healing consumables (PLAN item 134,
 * itemRole 'healing') and weapons that heal when used as an item, such as the
 * FE12 Falchion (10 HP, Marth only, PLAN 242). Only weapons the unit can
 * wield count. Empty when HP is full.
 */
export function canHealWith(entry: ExtendedUnitState, item: ItemDefinition): boolean {
  if (!item.healAmount || entry.unit.isDead || entry.stats.hp >= entry.stats.maxHp) return false;
  if (!entry.inventory.some((held) => held.itemId === item.id && held.uses > 0)) return false;
  if (item.type === 'consumable') return item.itemRole === 'healing';
  return item.type !== 'staff' && isWielder(entry.unit, item) && isWeaponUsable(entry.unit, item);
}

export function getSelfHealItems(entry: ExtendedUnitState, itemById: ReadonlyMap<string, ItemDefinition>): ItemDefinition[] {
  const seen = new Set<string>();
  const found: ItemDefinition[] = [];
  for (const held of entry.inventory) {
    const item = itemById.get(held.itemId);
    if (!item || seen.has(item.id) || !canHealWith(entry, item)) continue;
    seen.add(item.id);
    found.push(item);
  }
  return found;
}

export function useVulnerary(entry: ExtendedUnitState, item: ItemDefinition): ExtendedUnitState | null {
  if (!item.healAmount || !canHealWith(entry, item)) return null;
  // An unbreakable weapon (FE12 Falchion) heals without losing a use.
  const spent = item.unbreakable ? entry : spendItem(entry, item.id);
  if (!spent) return null;
  return { ...spent, stats: { ...entry.stats, hp: Math.min(entry.stats.maxHp, entry.stats.hp + item.healAmount) } };
}

/**
 * Itemless promotion (owner decision A10, PLAN item 95). Superseded in play
 * by promoteWithMasterSeal (PLAN item 224); kept for the core tests.
 */
export function promoteWithoutItem(entry: ExtendedUnitState, targetClassId: string): ExtendedUnitState | null {
  return promoteUnit(entry, targetClassId, true);
}

/** Item id of the Master Seal, the one promotion item (PLAN item 224). */
export const MASTER_SEAL_ID = 'master_seal';

export function hasMasterSeal(entry: ExtendedUnitState): boolean {
  return entry.inventory.some((item) => item.itemId === MASTER_SEAL_ID && item.uses > 0);
}

/**
 * FE12 rule (fireemblemwiki.org/wiki/Master_Seal, PLAN item 224): every base
 * class promotes with a Master Seal at level 10 or higher; the seal is used up.
 */
export function promoteWithMasterSeal(entry: ExtendedUnitState, targetClassId: string): ExtendedUnitState | null {
  const spent = spendItem(entry, MASTER_SEAL_ID);
  if (!spent) return null;
  return promoteUnit(spent, targetClassId, true);
}

/** Level needed to promote (data/balance.json promotionLevel). */
export const PROMOTION_LEVEL: number = balanceConfig.promotionLevel;
