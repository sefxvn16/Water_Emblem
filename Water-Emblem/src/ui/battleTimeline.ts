import type { SingleAttackEvent, WeaponType } from '../core/combat/types';
import { resolveBattleSprite, type BattleAnimAction } from '../data/fe3Sprites';
import type { CombatPopupData, CombatPopupSide } from './combatPopupData';

export type BattleStepPhase =
  | 'intro'
  | 'approach'
  | 'windup'
  | 'projectile'
  | 'strike'
  | 'retreat'
  | 'defeat'
  | 'outro';

export type BattleUnitAnim = BattleAnimAction | 'hit' | 'defeated';
export type BattleSideKey = 'left' | 'right';

export interface BattleStepEffect {
  readonly kind: 'hit' | 'crit' | 'miss' | 'nodamage';
  readonly targetSide: BattleSideKey;
  readonly damage: number;
}

export interface BattleProjectile {
  readonly fromSide: BattleSideKey;
  readonly weaponType?: WeaponType;
}

export interface BattleStep {
  readonly phase: BattleStepPhase;
  readonly durationMs: number;
  readonly activeSide: BattleSideKey | null;
  readonly leftAnim: BattleUnitAnim;
  readonly rightAnim: BattleUnitAnim;
  readonly leftX: number;
  readonly rightX: number;
  readonly leftHp: number;
  readonly rightHp: number;
  readonly effect: BattleStepEffect | null;
  readonly projectile: BattleProjectile | null;
  readonly sfx: 'weapon' | 'crit' | 'damage' | 'miss' | 'death' | null;
}

export const BATTLE_FRAME_MS = 115;

const LEFT_HOME_X = 22;
const RIGHT_HOME_X = 78;
const LEFT_MELEE_X = 56;
const RIGHT_MELEE_X = 44;

function strikerSideFor(
  event: SingleAttackEvent,
  left: CombatPopupSide,
  right: CombatPopupSide,
  fallbackSide: BattleSideKey,
): BattleSideKey {
  if (left.unitId && event.attackerId === left.unitId) return 'left';
  if (right.unitId && event.attackerId === right.unitId) return 'right';
  return fallbackSide;
}

function effectFor(event: SingleAttackEvent, targetSide: BattleSideKey): BattleStepEffect {
  if (!event.isHit) return { kind: 'miss', targetSide, damage: 0 };
  if (event.damageDealt <= 0) return { kind: 'nodamage', targetSide, damage: 0 };
  return {
    kind: event.isCrit ? 'crit' : 'hit',
    targetSide,
    damage: event.damageDealt,
  };
}

/** Builds a pure, deterministic animation timeline from resolved combat events. */
export function buildBattleTimeline(entry: CombatPopupData): readonly BattleStep[] {
  const [left, right] = entry.sides;
  let leftHp = left.hpBefore;
  let rightHp = right.hpBefore;

  const steps: BattleStep[] = [{
    phase: 'intro',
    durationMs: 500,
    activeSide: null,
    leftAnim: 'idle',
    rightAnim: 'idle',
    leftX: LEFT_HOME_X,
    rightX: RIGHT_HOME_X,
    leftHp,
    rightHp,
    effect: null,
    projectile: null,
    sfx: null,
  }];

  const events = entry.events ?? [];
  const defaultStriker: BattleSideKey = entry.attackerFaction === left.faction ? 'left' : 'right';
  const distance = entry.distance ?? 1;

  for (const event of events) {
    const striker = strikerSideFor(event, left, right, defaultStriker);
    const defender: BattleSideKey = event.isBackfire ? striker : (striker === 'left' ? 'right' : 'left');
    const strikerData = striker === 'left' ? left : right;
    const sheet = resolveBattleSprite(strikerData.classId, strikerData.unitId);
    const isMelee = distance <= 1 && (sheet?.style ?? 'melee') === 'melee';
    const strikeAnim: BattleUnitAnim = event.isCrit ? 'crit' : 'attack';
    const defAnim: BattleUnitAnim = !event.isHit ? 'dodge' : (event.damageDealt > 0 ? 'hit' : 'idle');

    const contactLeftX = striker === 'left' ? LEFT_MELEE_X : LEFT_HOME_X;
    const contactRightX = striker === 'right' ? RIGHT_MELEE_X : RIGHT_HOME_X;

    if (isMelee) {
      steps.push({
        phase: 'approach',
        durationMs: 560,
        activeSide: striker,
        leftAnim: striker === 'left' ? 'move' : 'idle',
        rightAnim: striker === 'right' ? 'move' : 'idle',
        leftX: contactLeftX,
        rightX: contactRightX,
        leftHp,
        rightHp,
        effect: null,
        projectile: null,
        sfx: null,
      });
    } else {
      steps.push({
        phase: 'windup',
        durationMs: 460,
        activeSide: striker,
        leftAnim: striker === 'left' ? strikeAnim : 'idle',
        rightAnim: striker === 'right' ? strikeAnim : 'idle',
        leftX: LEFT_HOME_X,
        rightX: RIGHT_HOME_X,
        leftHp,
        rightHp,
        effect: null,
        projectile: null,
        sfx: null,
      });
      steps.push({
        phase: 'projectile',
        durationMs: 400,
        activeSide: striker,
        leftAnim: striker === 'left' ? strikeAnim : 'idle',
        rightAnim: striker === 'right' ? strikeAnim : 'idle',
        leftX: LEFT_HOME_X,
        rightX: RIGHT_HOME_X,
        leftHp,
        rightHp,
        effect: null,
        projectile: { fromSide: striker, weaponType: strikerData.weaponType },
        sfx: 'weapon',
      });
    }

    if (event.isHit) {
      if (defender === 'left') leftHp = Math.max(0, event.defenderHpAfter);
      else rightHp = Math.max(0, event.defenderHpAfter);
    }

    const eff = effectFor(event, defender);
    const strikeSeqLen = event.isCrit
      ? (sheet?.sequences.crit.length ?? 6)
      : (sheet?.sequences.attack.length ?? 5);
    const strikeDurationMs = event.isCrit
      ? Math.max(1050, strikeSeqLen * BATTLE_FRAME_MS + 220)
      : Math.max(760, strikeSeqLen * BATTLE_FRAME_MS + 140);
    steps.push({
      phase: 'strike',
      durationMs: strikeDurationMs,
      activeSide: striker,
      leftAnim: striker === 'left' ? strikeAnim : defAnim,
      rightAnim: striker === 'right' ? strikeAnim : defAnim,
      leftX: isMelee ? contactLeftX : LEFT_HOME_X,
      rightX: isMelee ? contactRightX : RIGHT_HOME_X,
      leftHp,
      rightHp,
      effect: eff,
      projectile: null,
      sfx: !event.isHit ? 'miss' : (event.isCrit ? 'crit' : 'damage'),
    });

    if (isMelee) {
      steps.push({
        phase: 'retreat',
        durationMs: 500,
        activeSide: striker,
        leftAnim: striker === 'left' ? 'move' : 'idle',
        rightAnim: striker === 'right' ? 'move' : 'idle',
        leftX: LEFT_HOME_X,
        rightX: RIGHT_HOME_X,
        leftHp,
        rightHp,
        effect: null,
        projectile: null,
        sfx: null,
      });
    }

    if (event.defenderHpAfter <= 0) {
      steps.push({
        phase: 'defeat',
        durationMs: 780,
        activeSide: null,
        leftAnim: defender === 'left' ? 'defeated' : 'idle',
        rightAnim: defender === 'right' ? 'defeated' : 'idle',
        leftX: LEFT_HOME_X,
        rightX: RIGHT_HOME_X,
        leftHp,
        rightHp,
        effect: null,
        projectile: null,
        sfx: 'death',
      });
    }
  }

  steps.push({
    phase: 'outro',
    durationMs: 650,
    activeSide: null,
    leftAnim: leftHp <= 0 ? 'defeated' : 'idle',
    rightAnim: rightHp <= 0 ? 'defeated' : 'idle',
    leftX: LEFT_HOME_X,
    rightX: RIGHT_HOME_X,
    leftHp,
    rightHp,
    effect: null,
    projectile: null,
    sfx: null,
  });

  return steps;
}
