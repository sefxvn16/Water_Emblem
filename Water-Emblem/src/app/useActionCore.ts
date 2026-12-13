import { defaultTerrainRegistry } from '../core/grid/terrain';
import { Position } from '../core/grid/types';
import { type ItemDefinition } from '../core/combat/types';
import { calculateCombatForecast, getManhattanDistance } from '../core/combat/calculator';
import { equipWeapon, findWeaponForDistance, getAttackWeapons } from '../core/combat/equip';
import { runMovementAnimation } from '../renderer/movementAnimation';
import { type ChapterState, type GameEvent } from '../core/chapter/events';
import { ExtendedUnitState } from '../core/data/chapterData';
import { getAttackRange, skillIdsOf } from '../core/class/classRules';
import { soundManager } from '../audio/soundManager';
import { type RewardPopupData } from '../ui/RewardPopup';
import { getItemIcon } from '../ui/itemIcon';
import { resolveOverflow } from '../core/data/inventory';
import { type TradeSide } from '../ui/TradeWindow';
import { sendToConvoy } from '../core/data/convoy';
import { getSkillModifiers } from '../core/combat/skills';
import { adoptTurnUnits } from '../core/turn/playerActions';
import { ITEM_BY_ID } from './constants';
import type { GameStateApi, ChapterLoadingApi, BoardDerivedApi } from './types';
import { statsWithHeld } from '../core/combat/heldBonus';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useActionCore(g: GameStateApi & ChapterLoadingApi & BoardDerivedApi) {
  const {
    animCleanupRef, chestStates, convoy, doorStates, extendedUnits, gold, mapData, moveCommitted,
    pendingMovePos, pendingOverflows, plannedPath, selectedExtUnit, setActiveMovingUnit,
    setChestStates, setCombatForecast, setConvoy, setDoorStates, setExtendedUnits, setGold,
    setMoveCommitted, setMoveOrigin, setPendingMovePos, setPendingOverflows, setPlannedPath,
    setRewardPopups, setSelectedTarget, setVillageStates, setWeaponPickerOpen, syncState,
    turnManager, villageStates,
  } = g;

  // Click vào ô trên bản đồ
  // PLAN item 159 (owner playtest 2026-11-20): after an action the unit's
  // turn ends immediately. The Canto offer (PLAN item 102) left mounted /
  // flying units un-acted until clicked again, which the owner reported as
  // a bug; FE3 (this game's base) has no Canto, so the offer is removed.
  const endUnitTurn = () => {
    turnManager.waitSelectedUnit();
  };
  // PLAN item 158 (owner playtest 2026-11-20): Attack flow is target
  // first, then weapon, then forecast — so the player compares weapons
  // through the forecast. Weapons usable against a chosen target:
  const usableWeaponsForTarget = (target: ExtendedUnitState, fromPos?: Position) => {
    if (!selectedExtUnit) return [];
    const pos = fromPos ?? pendingMovePos ?? selectedExtUnit.unit.position;
    const dist = getManhattanDistance(pos, target.unit.position);
    return getAttackWeapons(selectedExtUnit, ITEM_BY_ID).filter((weapon) => {
      const range = getAttackRange(selectedExtUnit.unit, weapon.definition);
      return range.max > 0 && dist >= range.min && dist <= range.max;
    });
  };
  const openAttackForecast = (target: ExtendedUnitState, weaponDef?: ItemDefinition, fromPos?: Position) => {
    if (!selectedExtUnit) return;
    const pos = fromPos ?? pendingMovePos ?? selectedExtUnit.unit.position;
    soundManager.playSfx('cursor');
    setWeaponPickerOpen(false);
    setSelectedTarget(target);
    const dist = getManhattanDistance(pos, target.unit.position);
    // PLAN item 85: when the equipped weapon cannot reach this target
    // but another usable weapon can, equip that weapon for the attack.
    const attackWeapon = weaponDef ?? findWeaponForDistance(selectedExtUnit, ITEM_BY_ID, dist);
    if (attackWeapon && attackWeapon.id !== selectedExtUnit.weapon?.id) {
      setExtendedUnits((prev) => equipWeapon(prev, selectedExtUnit.unit.id, attackWeapon.id, ITEM_BY_ID));
    }
    const attackerTerrain = mapData.grid[pos.y]?.[pos.x] ?? 'plains';
    const defenderTerrain = mapData.grid[target.unit.position.y]?.[target.unit.position.x] ?? 'plains';
    // PLAN items 112/113: skill modifiers for both sides.
    const allySkillIds = new Map(extendedUnits.map((u) => [u.unit.id, skillIdsOf(u)]));
    const allGridUnits = extendedUnits.map((u) => u.unit);
    const attackerMods = getSkillModifiers(skillIdsOf(selectedExtUnit), selectedExtUnit.unit, selectedExtUnit.stats, attackWeapon ?? selectedExtUnit.weapon, target.weapon, true, allGridUnits, allySkillIds, selectedExtUnit.level);
    const defenderMods = getSkillModifiers(skillIdsOf(target), target.unit, target.stats, target.weapon, attackWeapon ?? selectedExtUnit.weapon, false, allGridUnits, allySkillIds, target.level);
    const holds = (entry: ExtendedUnitState, itemId: string) => entry.inventory.some((i) => i.itemId === itemId);
    setCombatForecast(calculateCombatForecast(
      selectedExtUnit.unit,
      statsWithHeld(selectedExtUnit.stats, selectedExtUnit.inventory, selectedExtUnit.weapon),
      attackWeapon ?? selectedExtUnit.weapon,
      target.unit,
      statsWithHeld(target.stats, target.inventory, target.weapon),
      target.weapon,
      dist,
      defaultTerrainRegistry,
      attackerTerrain,
      defenderTerrain,
      allGridUnits,
      undefined, // height advantage (V07) dropped by the owner 2026-12-12 (PLAN item 70)
      { attacker: attackerMods, defender: defenderMods },
      {
        attackerHasLight: holds(selectedExtUnit, 'lightsphere'),
        attackerHasDark: holds(selectedExtUnit, 'darksphere'),
        defenderHasLight: holds(target, 'lightsphere'),
        defenderHasDark: holds(target, 'darksphere'),
      }
    ));
  };
  // PLAN item 219 (owner 2026-12-13, replaces the picker step of item 158):
  // choosing a target opens the forecast at once with the equipped weapon
  // when it can hit, otherwise the first usable one; the other usable
  // weapons sit in the weapon row under the forecast.
  const selectAttackTarget = (target: ExtendedUnitState, fromPos?: Position) => {
    const pos = fromPos ?? pendingMovePos ?? selectedExtUnit?.unit.position;
    const weapons = usableWeaponsForTarget(target, pos);
    const pick = weapons.find((weapon) => weapon.equipped) ?? weapons[0];
    openAttackForecast(target, pick?.definition, pos);
  };
  // Chạy di chuyển có hoạt cảnh trước khi hoàn tất hành động
  // PLAN item 55: the action gets the board after the move (new objects
  // adopted from TurnManager) and the acting unit read from it; nothing is
  // written into this render's entries.
  const executeWithMove = (actionFn: (units: ExtendedUnitState[], actor: ExtendedUnitState) => void) => {
    // Decision 5: Guard against null, dead, or already acted units before movement
    if (!selectedExtUnit || selectedExtUnit.unit.isDead || selectedExtUnit.unit.hasActed) {
      return;
    }
    const actorId = selectedExtUnit.unit.id;
    const runAction = () => {
      const units = adoptTurnUnits(extendedUnits, turnManager.getState().units);
      const actor = units.find((entry) => entry.unit.id === actorId);
      if (actor) actionFn(units, actor);
    };
    // PLAN item 98: the unit already walked to the destination on click.
    if (moveCommitted) {
      runAction();
      setMoveCommitted(false);
      setMoveOrigin(null);
      setPendingMovePos(null);
      setPlannedPath(null);
      return;
    }
    if (!pendingMovePos) { runAction(); return; }
    const dest = { ...pendingMovePos };
    const path = plannedPath && plannedPath.length > 1 ? [...plannedPath] : null;
    const moveType = selectedExtUnit.unit.moveType;
    setPendingMovePos(null);
    setPlannedPath(null);
    const origin = path?.[0];
    if (!path || !origin || (origin.x === dest.x && origin.y === dest.y)) {
      turnManager.moveSelectedUnit(dest);
      setExtendedUnits(adoptTurnUnits(extendedUnits, turnManager.getState().units));
      runAction();
      return;
    }
    animCleanupRef.current = runMovementAnimation(path, moveType, soundManager, (pos) => setActiveMovingUnit({ unitId: actorId, pos }), () => {
      animCleanupRef.current = null;
      turnManager.moveSelectedUnit(dest);
      setExtendedUnits(adoptTurnUnits(extendedUnits, turnManager.getState().units));
      setActiveMovingUnit(null);
      runAction();
    });
  };
  const chapterState = (units: readonly ExtendedUnitState[] = extendedUnits): ChapterState => ({ units, gold, villageStates, chestStates, doorStates });
  const commitChapterState = (next: ChapterState) => {
    setExtendedUnits([...next.units]);
    setGold(next.gold);
    setVillageStates({ ...next.villageStates });
    setChestStates({ ...next.chestStates });
    setDoorStates({ ...next.doorStates });
    turnManager.replaceUnits(next.units.map(({ unit }) => unit));
  };
  // PLAN item 86: full-inventory gains wait for a discard choice.
  // PLAN item 131: item/gold gains and recruitments also pop a centered
  // reward popup with the item icon or the character's avatar.
  const queueOverflows = (events: readonly GameEvent[]) => {
    const overflows = events
      .filter((event) => event.type === 'item_overflow')
      .map((event) => ({ unitId: event.unitId, itemId: event.itemId, itemName: event.itemName }));
    if (overflows.length > 0) setPendingOverflows((prev) => [...prev, ...overflows]);

    const popups: RewardPopupData[] = [];
    for (const event of events) {
      if (event.type === 'item_gained') {
        const item = ITEM_BY_ID.get(event.itemId);
        popups.push({
          kind: 'item',
          title: '🎁 Item received!',
          name: event.itemName,
          imageUrl: item ? getItemIcon(item.id, item.type) : undefined,
          detail: `${event.unitName} got ${event.itemName}.`,
        });
      } else if (event.type === 'gold_gained') {
        popups.push({
          kind: 'gold',
          title: '💰 Gold received!',
          name: `${event.amount.toLocaleString()} Gold`,
        });
      } else if (event.type === 'unit_recruited') {
        const recruited = extendedUnits.find((entry) => entry.unit.id === event.unitId);
        popups.push({
          kind: 'recruit',
          title: '🤝 Joined your army!',
          name: recruited?.unit.name ?? event.unitId,
          imageUrl: recruited?.avatarUrl,
          detail: `${recruited?.unit.name ?? event.unitId} has become one of your allies!`,
        });
      }
    }
    if (popups.length > 0) setRewardPopups((prev) => [...prev, ...popups]);
  };
  const resolvePendingOverflow = (discardItemId: string | null | 'convoy') => {
    const pending = pendingOverflows[0];
    if (!pending) return;
    const newUses = ITEM_BY_ID.get(pending.itemId)?.maxUses ?? 1;
    if (discardItemId === 'convoy') {
      const nextConvoy = sendToConvoy(convoy, pending.itemId, newUses);
      if (nextConvoy) setConvoy(nextConvoy);
    } else {
      setExtendedUnits((prev) =>
        resolveOverflow(prev, pending.unitId, pending.itemId, newUses, discardItemId, ITEM_BY_ID));
    }
    setPendingOverflows((prev) => prev.slice(1));
    syncState();
  };
  const tradeSide = (entry: ExtendedUnitState): TradeSide => ({
    unitId: entry.unit.id,
    unitName: entry.unit.name,
    avatarUrl: entry.avatarUrl,
    items: entry.inventory.flatMap((item) => {
      const def = ITEM_BY_ID.get(item.itemId);
      return def
        ? [{
            itemId: item.itemId,
            name: def.name,
            uses: item.uses,
            maxUses: def.maxUses,
            type: def.type,
            equipped: entry.weapon?.id === item.itemId,
          }]
        : [];
    }),
  });

  return {
    endUnitTurn, usableWeaponsForTarget, openAttackForecast, selectAttackTarget, executeWithMove,
    chapterState, commitChapterState, queueOverflows, resolvePendingOverflow, tradeSide,
  };
}
