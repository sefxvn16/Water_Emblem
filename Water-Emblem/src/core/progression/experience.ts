import type { ExtendedUnitState } from '../data/chapterData';
import type { SeededRNG } from '../combat/rng';
import type { CombatResult } from '../combat/types';
import { getClassDefinition } from '../class/classRules';
import charactersJson from '../../../data/characters.json' with { type: 'json' };
import balanceConfig from '../../../data/balance.json' with { type: 'json' };

const STAT_KEYS = ['str', 'mag', 'skill', 'spd', 'lck', 'def', 'res'] as const;
const GROWTH_KEYS = ['hp', ...STAT_KEYS] as const;
const personalGrowthById = new Map(
  (charactersJson.characters as readonly { id: string; personalGrowths?: Readonly<Record<string, number>> }[])
    .filter((character) => character.personalGrowths !== undefined)
    .map((character) => [character.id, character.personalGrowths!] as const),
);

export function getEffectiveGrowthRates(entry: ExtendedUnitState): Readonly<Record<string, number>> {
  const personal = personalGrowthById.get(entry.unit.id);
  const classId = entry.unit.mountedClassId ?? entry.unit.classId;
  const classGrowths = getClassDefinition(classId)?.growths;
  if (!personal || !classGrowths) return entry.growths ?? {};
  return Object.fromEntries(GROWTH_KEYS.map((key) => [key, Math.max(0, (personal[key] ?? 0) + (classGrowths[key] ?? 0))]));
}

function isPromoted(entry: ExtendedUnitState): boolean {
  const classId = entry.unit.mountedClassId ?? entry.unit.classId;
  return getClassDefinition(classId)?.tier === 'promoted';
}

/** Level cap: the class's own maxLevel (FE12 Manakete 30), else balance.json (PLAN 227). */
export function getMaxLevel(entry: ExtendedUnitState): number {
  const classId = entry.unit.mountedClassId ?? entry.unit.classId;
  return getClassDefinition(classId)?.maxLevel ?? balanceConfig.experience.maxLevel;
}

function isDragonClass(entry: ExtendedUnitState): boolean {
  return getClassDefinition(entry.unit.mountedClassId ?? entry.unit.classId)?.canTransform === true;
}

export function calculateCombatExp(
  actor: ExtendedUnitState,
  target: ExtendedUnitState,
  dealtDamage: boolean,
  defeatedTarget: boolean,
): number {
  const expConfig = balanceConfig.experience;
  if (actor.unit.faction !== 'player' || actor.unit.isDead || actor.stats.hp === 0 || actor.level >= getMaxLevel(actor)) return 0;
  if (!dealtDamage) return expConfig.noDamageExp;

  // FE12/FE11 rules (PLAN item 224), https://fireemblemwiki.org/wiki/Experience:
  // level difference = (enemy level + enemy promotion bonus) - (unit level + unit promotion bonus),
  // promotion bonus 15. Both use FE12 (Serenes Forest calculations page, PLAN 227).
  // Constants live in data/balance.json.
  const promo = (entry: ExtendedUnitState) => (isPromoted(entry) ? expConfig.promotedLevelOffset : 0);
  const diff = (target.level + promo(target)) - (actor.level + promo(actor));
  if (defeatedTarget) {
    // Thief/boss bonus: 20 when the enemy is a thief-line class or a boss (counted once).
    const bonus = target.isBoss || (getClassDefinition(target.unit.classId)?.killExpBonus ?? 0) > 0 ? expConfig.bossKillBonus : 0;
    const allyDragon = isDragonClass(actor);
    const enemyDragon = isDragonClass(target);
    if (allyDragon || enemyDragon) {
      // FE12 Manakete kill EXP, https://serenesforest.net/light-and-shadow/miscellaneous/calculations/
      // [Giả định] LD < -1 uses the LD > -1 line (the page gives none); floor minExp.
      const level = target.level;
      let dragonExp: number;
      if (allyDragon && enemyDragon) dragonExp = diff === -1 ? 46 : 46 + (diff * 31) / 6;
      else if (allyDragon) dragonExp = diff === -1 ? 24 - 2 * level : 26 + (diff * 31) / 6 - 2 * level;
      else dragonExp = diff === -1 ? 52 + 2 * level : 50 + (diff * 10) / 3 + 2 * level;
      return Math.max(expConfig.minExp, Math.min(expConfig.maxExp, Math.floor(dragonExp + bonus)));
    }
    // FE12 (same page): LD -1 -> 30; LD > -1 -> 30 + LD*10/3; LD < -1 -> 37 + LD*10/3; under 15 -> (54+LD)/3.
    let exp = diff > 0
      ? expConfig.killExpBase + diff * expConfig.killExpLevelMultiplier + bonus
      : diff >= -2
        ? expConfig.killExpBase + bonus
        : expConfig.killExpLowBase + diff * expConfig.killExpLevelMultiplier + bonus;
    if (exp < expConfig.killExpFloorTrigger) exp = (expConfig.killExpFloorBase + diff) / expConfig.killExpFloorDivisor;
    return Math.max(expConfig.killExpMin, Math.min(expConfig.maxExp, Math.floor(exp)));
  }
  const dragon = (actor.unit.mountedClassId ?? actor.unit.classId) === 'manakete'; // FE12: divisor 5 for manaketes
  const divisor = dragon ? expConfig.dragonRoundDivisor : expConfig.roundExpDivisor;
  const roundExp = Math.floor(((diff >= 0 ? expConfig.roundExpBase : expConfig.roundExpBaseBelow) + diff) / divisor);
  // [Giả định] at least 1 EXP when damage was dealt; the source gives no floor here.
  return Math.max(expConfig.minExp, Math.min(expConfig.maxExp, roundExp));
}

function rollGrowth(rate: number, rng: SeededRNG): number {
  // FE8 bmbattle.c GetStatIncrease: guaranteed point for each full 100%, then 1RN.
  const guaranteed = Math.floor(rate / 100);
  const remainder = rate % 100;
  return guaranteed + (rng.roll1RN(remainder) ? 1 : 0);
}

export function awardExperience(
  entry: ExtendedUnitState,
  amount: number,
  rng: SeededRNG,
): { entry: ExtendedUnitState; gainedLevel: boolean } {
  const expConfig = balanceConfig.experience;
  if (entry.unit.faction !== 'player' || entry.stats.hp === 0 || entry.level >= getMaxLevel(entry) || amount <= 0) {
    return { entry, gainedLevel: false };
  }
  const next = structuredClone(entry);
  next.exp += amount;
  if (next.exp < expConfig.expPerLevel) return { entry: next, gainedLevel: false };
  next.exp -= expConfig.expPerLevel;
  next.level += 1;
  const growths = getEffectiveGrowthRates(next);
  // FE12 class caps (classes.json maxStats), never above the global caps (PLAN 227).
  const caps = getClassDefinition(next.unit.mountedClassId ?? next.unit.classId)?.maxStats;
  for (const key of STAT_KEYS) {
    const cap = Math.min(balanceConfig.statCaps.stat, caps?.[key] ?? balanceConfig.statCaps.stat);
    next.stats[key] = Math.min(Math.max(cap, next.stats[key]), next.stats[key] + rollGrowth(growths[key] ?? 0, rng));
  }
  const hpGain = rollGrowth(growths.hp ?? 0, rng);
  const hpCap = Math.min(balanceConfig.statCaps.hp, caps?.hp ?? balanceConfig.statCaps.hp);
  next.stats.maxHp = Math.min(Math.max(hpCap, next.stats.maxHp), next.stats.maxHp + hpGain);
  next.stats.hp = Math.min(next.stats.maxHp, next.stats.hp + hpGain);
  if (next.level >= getMaxLevel(next)) next.exp = 0;
  return { entry: next, gainedLevel: true };
}

export function applyCombatExperience(
  entries: readonly ExtendedUnitState[],
  combat: CombatResult,
  rng: SeededRNG,
): { entries: ExtendedUnitState[]; messages: string[] } {
  const next = [...entries];
  const messages: string[] = [];
  const attackerId = combat.forecast.attacker.unit.id;
  const defenderId = combat.forecast.defender.unit.id;
  for (const actorId of [attackerId, defenderId]) {
    const actorIndex = next.findIndex(({ unit }) => unit.id === actorId);
    const target = next.find(({ unit }) => unit.id === (actorId === attackerId ? defenderId : attackerId));
    const actor = next[actorIndex];
    if (!actor || !target || !combat.events.some((event) => event.attackerId === actorId)) continue;
    const dealtDamage = combat.events.some((event) => event.attackerId === actorId && event.damageDealt > 0);
    const amount = calculateCombatExp(actor, target, dealtDamage, combat.unitDefeatedId === target.unit.id);
    if (amount === 0) continue;
    const awarded = awardExperience(actor, amount, rng);
    next[actorIndex] = awarded.entry;
    messages.push(`${actor.unit.name} +${amount} EXP${awarded.gainedLevel ? ` — Level Up! Lv.${awarded.entry.level}` : ''}`);
  }
  return { entries: next, messages };
}
