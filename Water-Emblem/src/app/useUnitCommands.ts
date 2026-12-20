import itemsJson from '../../data/items.json' with { type: 'json' };
import { defaultTerrainRegistry } from '../core/grid/terrain';
import { calculateMovementRange } from '../core/grid/pathfinding';
import { type ItemDefinition } from '../core/combat/types';
import { equipWeapon } from '../core/combat/equip';
import { applyRepairUse } from '../core/combat/staff';
import { defaultRNG } from '../core/combat/rng';
import { openChest, openDoor, recruit, seize, visitVillage } from '../core/chapter/events';
import { eventLogLines, villageRewardText } from '../ui/eventLog';
import { evaluateChapterOutcome } from '../core/chapter/types';
import { soundManager } from '../audio/soundManager';
import { imitateUnit, transformUnit } from '../core/combat/transform';
import { buildCombatPopup } from '../ui/combatPopupData';
import { getSelfUseItems, promotePlayerUnit, resolvePlayerAttack, toggleMounted, useHealingItem } from '../core/turn/playerActions';
import { ITEM_BY_ID } from './constants';
import type { GameStateApi, ChapterLoadingApi, BoardDerivedApi, ActionCoreApi, TileInputApi } from './types';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useUnitCommands(g: GameStateApi & ChapterLoadingApi & BoardDerivedApi & ActionCoreApi & TileInputApi) {
  const {
    attackableTargets, chapterObjective, chapterState, combatForecast, commitChapterState,
    currentChapter, currentChestAtPendingPos, currentDialogues, currentVillageAtPendingPos,
    danceTarget, doorAtPendingPos, endUnitTurn, executeWithMove, extendedUnits, gold, imitateTarget,
    mapData, openAttackForecast, openedDoorKeys, pendingMovePos, popupIdRef, queueOverflows,
    selectAttackTarget, selectedExtUnit, selectedTarget, setActiveVillageDialogue,
    setAttackTargeting, setChapterOutcome, setCombatForecast, setCombatLog, setExtendedUnits,
    setGold, setPopupQueue, setSelectedTarget, setStaffTargeting, setVillageStates,
    setWeaponPickerOpen, syncState, talkTarget, turnManager, turnState, villageStates,
    repairTargeting, setRepairTargeting,
  } = g;

  // Xác nhận Tấn công
  const handleConfirmAttack = () => {
    if (!combatForecast || !selectedExtUnit || !selectedTarget) return;
    const forecast = combatForecast;
    const defenderId = selectedTarget.unit.id;
    setCombatForecast(null);
    setSelectedTarget(null);

    executeWithMove((units, attacker) => {
      // PLAN item 55: the attack and all its consequences are resolved in core.
      const outcome = resolvePlayerAttack({
        units,
        forecast,
        attackerId: attacker.unit.id,
        defenderId,
        rng: defaultRNG,
        itemById: ITEM_BY_ID,
        items: itemsJson.items as ItemDefinition[],
        chapter: currentChapter,
        dialogues: currentDialogues,
        gold,
        villageStates,
        objective: chapterObjective,
        lordUnitId: currentChapter.lordUnitId,
        turnNumber: turnState.turnNumber,
      });
      if (!outcome) return;
      const defender = units.find((entry) => entry.unit.id === defenderId);
      if (defender) {
        const defTerrain = mapData.grid[defender.unit.position.y]?.[defender.unit.position.x];
        setPopupQueue([buildCombatPopup(++popupIdRef.current, attacker, defender, outcome.hpBefore, outcome.combatResult, defTerrain)]);
      }

      for (const cue of outcome.soundCues) {
        if (cue.type === 'weapon') soundManager.playWeaponHit(cue.weaponType ?? 'sword');
        else soundManager.playSfx(cue.type);
      }

      const logs: string[] = [];
      if (outcome.bossStart) logs.push(...eventLogLines([outcome.bossStart]));
      logs.push(...outcome.logs);
      if (outcome.defeatEvents.length > 0) {
        logs.push(...eventLogLines(outcome.defeatEvents));
        queueOverflows(outcome.defeatEvents);
      }
      setGold(outcome.gold);
      setVillageStates(outcome.villageStates);
      setCombatLog((prev) => [...logs, ...prev].slice(0, 20));
      turnManager.replaceUnits(outcome.units.map((item) => item.unit));
      setExtendedUnits(outcome.units);
      if (outcome.chapterOutcome !== 'ongoing') setChapterOutcome(outcome.chapterOutcome);

      endUnitTurn();
      syncState();
    });
  };
  // Xác nhận Chờ
  const handleConfirmWait = () => {
    executeWithMove(() => {
      soundManager.playSfx('accept');
      turnManager.waitSelectedUnit();
      setSelectedTarget(null);
      setCombatForecast(null);
      syncState();
    });
  };
  // PLAN item 92: opening a chest or door ends the unit's action.
  const handleOpenChest = () => {
    if (!currentChestAtPendingPos || !selectedExtUnit || !pendingMovePos) return;
    const chest = currentChestAtPendingPos;
    executeWithMove((units, actor) => {
      const result = openChest(chapterState(units), actor.unit.id, chest, currentChapter, itemsJson.items);
      if (result.events.length === 0) return;
      soundManager.playSfx('item_get');
      setCombatLog((prev) => [...eventLogLines(result.events), ...prev]);
      commitChapterState(result.state);
      queueOverflows(result.events);
      endUnitTurn();
      setSelectedTarget(null);
      setCombatForecast(null);
      syncState();
    });
  };
  const handleOpenDoor = () => {
    if (!doorAtPendingPos || !selectedExtUnit || !pendingMovePos) return;
    const door = doorAtPendingPos;
    executeWithMove((units, actor) => {
      const result = openDoor(chapterState(units), actor.unit.id, door);
      if (result.events.length === 0) return;
      soundManager.playSfx('item_get');
      setCombatLog((prev) => [...eventLogLines(result.events), ...prev]);
      commitChapterState(result.state);
      endUnitTurn();
      setSelectedTarget(null);
      setCombatForecast(null);
      syncState();
    });
  };
  const handleUseVulnerary = (itemId?: string) => {
    if (!selectedExtUnit || !pendingMovePos) return;
    executeWithMove((units, actor) => {
      // PLAN 242: the item comes from the unit's inventory, not a fixed id.
      const options = getSelfUseItems(actor, ITEM_BY_ID);
      const item = options.find(({ id }) => id === itemId) ?? options[0];
      if (!item) return;
      const used = useHealingItem(units, actor.unit.id, item);
      if (!used) return;
      soundManager.playSfx('heal');
      turnManager.replaceUnits(used.units.map(({ unit }) => unit));
      endUnitTurn();
      setExtendedUnits(used.units);
      setCombatLog((prev) => [used.log, ...prev].slice(0, 20));
      syncState();
    });
  };
  const handleRepairPick = (pickId: string) => {
    const pick = repairTargeting;
    if (!pick || !selectedExtUnit || !pendingMovePos) return;
    setRepairTargeting(null);
    executeWithMove((units, actor) => {
      const result = applyRepairUse(units, actor.unit.id, pick.targetId, pick.staffId, Number(pickId), ITEM_BY_ID, defaultRNG);
      if (!result) return;
      soundManager.playSfx('heal');
      turnManager.replaceUnits(result.units.map(({ unit }) => unit));
      endUnitTurn();
      setExtendedUnits(result.units);
      setCombatLog((prev) => [...result.messages, ...prev].slice(0, 20));
      syncState();
    });
  };
  const handlePromote = (targetClassId: string) => {
    if (!selectedExtUnit || !pendingMovePos) return;
    executeWithMove((units, actor) => {
      const promoted = promotePlayerUnit(units, actor.unit.id, targetClassId);
      if (!promoted) return;
      soundManager.playSfx('levelup');
      turnManager.replaceUnits(promoted.units.map(({ unit }) => unit));
      endUnitTurn();
      setExtendedUnits(promoted.units);
      setCombatLog((prev) => [promoted.log, ...prev].slice(0, 20));
      syncState();
    });
  };
  const handleToggleMounted = () => {
    if (!selectedExtUnit || pendingMovePos) return;
    const toggled = toggleMounted(extendedUnits, selectedExtUnit.unit.id);
    if (!toggled) return;
    soundManager.playSfx('cursor');
    setExtendedUnits(toggled.units);
    turnManager.replaceUnits(toggled.units.map(({ unit }) => unit));
    const range = calculateMovementRange(toggled.changed.unit, {
      map: mapData,
      terrains: defaultTerrainRegistry,
      units: toggled.units.map(({ unit }) => unit),
      openedDoors: openedDoorKeys,
    });
    turnManager.selectUnit(toggled.changed.unit.id, range);
    syncState();
  };
  const handleSeize = () => {
    if (!selectedExtUnit || !pendingMovePos) return;
    executeWithMove((units, actor) => {
      const result = seize(chapterState(units), actor.unit.id, currentChapter, itemsJson.items);
      if (!result.events.some(({ type }) => type === 'chapter_seized')) return;
      soundManager.playSfx('stage_clear');
      commitChapterState(result.state);
      queueOverflows(result.events);
      setCombatLog((prev) => [...eventLogLines(result.events), ...prev]);
      endUnitTurn();
      setChapterOutcome('victory');
      syncState();
    });
  };
  // PLAN item 109: escape from an escape tile; the unit leaves the map.
  const handleEscape = () => {
    if (!selectedExtUnit || !pendingMovePos) return;
    executeWithMove((units, actor) => {
      const updatedUnits = units.map((entry) => entry.unit.id === actor.unit.id
        ? { ...entry, unit: { ...entry.unit, hasEscaped: true, hasActed: true } }
        : entry);
      turnManager.replaceUnits(updatedUnits.map(({ unit }) => unit));
      setExtendedUnits(updatedUnits);
      soundManager.playSfx('accept');
      setCombatLog((prev) => [`🏃 ${actor.unit.name} escapes the map!`, ...prev]);
      const outcome = evaluateChapterOutcome(updatedUnits.map((u) => u.unit), chapterObjective, false, currentChapter.lordUnitId, { turnNumber: turnState.turnNumber });
      if (outcome !== 'ongoing') setChapterOutcome(outcome);
      turnManager.waitSelectedUnit();
      syncState();
    });
  };
  // PLAN item 121: manakete transformation (ends the unit's action).
  const handleTransform = () => {
    if (!selectedExtUnit || !pendingMovePos) return;
    executeWithMove((units, actor) => {
      const transformed = transformUnit(actor, ITEM_BY_ID);
      if (!transformed) return;
      const next = units.map((entry) => entry.unit.id === transformed.unit.id ? transformed : entry);
      turnManager.replaceUnits(next.map(({ unit }) => unit));
      setExtendedUnits(next);
      soundManager.playSfx('accept');
      setCombatLog((prev) => [`🐉 ${transformed.unit.name} transforms into a dragon!`, ...prev]);
      turnManager.waitSelectedUnit();
      syncState();
    });
  };
  const handleDance = () => {
    if (!selectedExtUnit || !danceTarget) return;
    executeWithMove((units, actor) => {
      const next = units.map((entry) => entry.unit.id === danceTarget.unit.id
        ? { ...entry, unit: { ...entry.unit, hasActed: false } }
        : entry);
      turnManager.replaceUnits(next.map(({ unit }) => unit));
      setExtendedUnits(next);
      soundManager.playSfx('accept');
      setCombatLog((prev) => [`💃 ${actor.unit.name} dances for ${danceTarget.unit.name}!`, ...prev]);
      turnManager.waitSelectedUnit();
      syncState();
    });
  };
  const handleImitate = () => {
    if (!selectedExtUnit || !imitateTarget) return;
    executeWithMove((units, actor) => {
      const imitated = imitateUnit(actor, imitateTarget);
      if (!imitated) return;
      const next = units.map((entry) => entry.unit.id === imitated.unit.id ? imitated : entry);
      turnManager.replaceUnits(next.map(({ unit }) => unit));
      setExtendedUnits(next);
      soundManager.playSfx('accept');
      setCombatLog((prev) => [`🎭 ${imitated.unit.name} imitates ${imitateTarget.unit.name}!`, ...prev]);
      turnManager.waitSelectedUnit();
      syncState();
    });
  };
  const handleTalk = () => {
    if (!talkTarget || !selectedExtUnit) return;
    executeWithMove((units, actor) => {
      const result = recruit(chapterState(units), actor.unit.id, talkTarget.unit.id, currentChapter, currentDialogues);
      if (result.events.length === 0) return;
      soundManager.playSfx('item_get');
      commitChapterState(result.state);
      queueOverflows(result.events);
      endUnitTurn();
      setCombatLog((prev) => [...eventLogLines(result.events), ...prev]);
      syncState();
    });
  };
  const handleVisitVillage = () => {
    if (!currentVillageAtPendingPos || !selectedExtUnit || !pendingMovePos) return;
    const village = currentVillageAtPendingPos;
    executeWithMove((units, actor) => {
      const result = visitVillage(chapterState(units), actor.unit.id, village, itemsJson.items, currentDialogues);
      if (result.events.length === 0) return;
      soundManager.playSfx('item_get');
      const dialogue = result.events.find((event) => event.type === 'dialogue');
      setActiveVillageDialogue({
        villageName: village.name,
        lines: dialogue?.type === 'dialogue' ? dialogue.lines : [],
        rewardText: villageRewardText(result.events),
      });
      setCombatLog((prev) => [...eventLogLines(result.events), ...prev]);
      commitChapterState(result.state);
      queueOverflows(result.events);
      endUnitTurn();
      setSelectedTarget(null);
      setCombatForecast(null);
      syncState();
    });
  };
  // Nút Attack trong menu hành động (PLAN items 80/158): chọn mục tiêu
  // trước — đúng 1 mục tiêu thì chọn luôn, từ 2 mục tiêu thì khóa chọn
  // mục tiêu trong tầm đánh. Vũ khí chọn sau khi đã có mục tiêu
  // (selectAttackTarget), rồi mới hiện dự báo.
  const handleAttack = () => {
    if (attackableTargets.length === 1) {
      const target = attackableTargets[0];
      if (target) selectAttackTarget(target);
    } else if (attackableTargets.length > 0) {
      setAttackTargeting(true);
    }
  };
  const handlePickWeapon = (itemId: string) => {
    if (!selectedExtUnit) return;
    setExtendedUnits((prev) => equipWeapon(prev, selectedExtUnit.unit.id, itemId, ITEM_BY_ID));
    setWeaponPickerOpen(false);
    // PLAN item 158: the target is already chosen; open the forecast with
    // the picked weapon so weapons can be compared through the forecast.
    if (selectedTarget) {
      openAttackForecast(selectedTarget, ITEM_BY_ID.get(itemId));
    }
  };
  const handleEquip = (itemId: string) => {
    if (!selectedExtUnit) return;
    setExtendedUnits((prev) => equipWeapon(prev, selectedExtUnit.unit.id, itemId, ITEM_BY_ID));
  };
  const handleStaff = (staffId: string) => {
    setStaffTargeting({ staffId });
  };

  return {
    handleConfirmAttack, handleConfirmWait, handleOpenChest, handleOpenDoor, handleUseVulnerary, handleRepairPick,
    handlePromote, handleToggleMounted, handleSeize, handleEscape, handleTransform, handleDance,
    handleImitate, handleTalk, handleVisitVillage, handleAttack, handlePickWeapon, handleEquip,
    handleStaff,
  };
}
