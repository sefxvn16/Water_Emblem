import { defaultTerrainRegistry } from '../core/grid/terrain';
import { calculateMovementRange } from '../core/grid/pathfinding';
import { defaultRNG } from '../core/combat/rng';
import { runMovementAnimation } from '../renderer/movementAnimation';
import { soundManager } from '../audio/soundManager';
import { applyStaffUse, applyWarpUse, isRepairStaff, isWarpStaff } from '../core/combat/staff';
import { adoptTurnUnits } from '../core/turn/playerActions';
import { ITEM_BY_ID } from './constants';
import type { GameStateApi, ChapterLoadingApi, BoardDerivedApi, ActionCoreApi } from './types';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useTileInput(g: GameStateApi & ChapterLoadingApi & BoardDerivedApi & ActionCoreApi) {
  const {
    activeMovingUnit, animCleanupRef, arenaOpen, attackTargeting, attackableTargets, endUnitTurn,
    executeWithMove, extendedUnits, isHoveringSummaryRef, isProcessingAI, mapData, moveCommitted,
    moveOrigin, openedDoorKeys, pendingMovePos, pendingOverflows, plannedPath, reachableKeys,
    selectAttackTarget, selectedExtUnit, setActiveMovingUnit, setAttackTargeting, setCombatForecast,
    setCombatLog, setExtendedUnits, setHoveredTile, setHoveredUnitSummary, setMoveCommitted,
    setMoveOrigin, setPendingMovePos, setPinnedUnitId, setPlannedPath, setSelectedEnemyPos,
    setRepairTargeting, setSelectedTarget, setStaffTargeting, setTradeState, setTradeTargeting, setWarpTargeting,
    setWeaponPickerOpen, shopOpen, staffTargeting, staffTargets, storageOpen, summaryGraceTimerRef,
    syncState, tradeChangedRef, tradePartners, tradeState, tradeTargeting, turnManager, turnState,
    warpDestinationKeys, warpTargeting,
  } = g;

  const handleTileClick = (x: number, y: number) => {
    if (animCleanupRef.current) {
      animCleanupRef.current();
      animCleanupRef.current = null;
    }
    if (turnState.activePhase !== 'player_phase' || isProcessingAI) {
      return;
    }
    // PLAN item 86: a full-inventory choice must be resolved first.
    if (pendingOverflows.length > 0) {
      return;
    }
    // PLAN item 87: the trade window is modal.
    if (tradeState) {
      return;
    }
    // PLAN item 88: the storage window is modal.
    if (storageOpen) {
      return;
    }
    // PLAN item 91: the shop window is modal.
    if (shopOpen) {
      return;
    }
    // PLAN item 93: the arena window is modal.
    if (arenaOpen) {
      return;
    }

    const clickedExt = extendedUnits.find(
      (u) => !u.unit.isDead && u.unit.position.x === x && u.unit.position.y === y
    );

    // PLAN item 132: trade target lock — click a highlighted ally on the
    // map to open the trade screen; click the unit's tile to go back.
    if (tradeTargeting) {
      if (clickedExt && tradePartners.some((t) => t.unit.id === clickedExt.unit.id)) {
        setTradeTargeting(false);
        tradeChangedRef.current = false;
        setTradeState({ partnerId: clickedExt.unit.id });
      } else if (pendingMovePos && x === pendingMovePos.x && y === pendingMovePos.y) {
        setTradeTargeting(false);
      }
      return;
    }

    // PLAN item 156: Warp destination lock — click a highlighted tile to
    // send the ally there, click the unit's destination tile to cancel.
    if (warpTargeting) {
      if (warpDestinationKeys.has(`${x},${y}`)) {
        const { staffId, targetId } = warpTargeting;
        const destination = { x, y };
        setWarpTargeting(null);
        executeWithMove((units, actor) => {
          const result = applyWarpUse(units, actor.unit.id, targetId, staffId, destination, ITEM_BY_ID, defaultRNG, mapData, defaultTerrainRegistry);
          if (!result) return;
          turnManager.replaceUnits(result.units.map(({ unit }) => unit));
          endUnitTurn();
          setExtendedUnits(result.units);
          setCombatLog((prev) => [...result.messages, ...prev].slice(0, 20));
          syncState();
        });
      } else if (pendingMovePos && x === pendingMovePos.x && y === pendingMovePos.y) {
        setWarpTargeting(null);
      }
      return;
    }

    // PLAN item 89: staff target lock — click a highlighted ally to heal,
    // click the unit's destination tile to go back to the menu.
    if (staffTargeting) {
      if (clickedExt && staffTargets.some((t) => t.unit.id === clickedExt.unit.id)) {
        const staffId = staffTargeting.staffId;
        const targetId = clickedExt.unit.id;
        setStaffTargeting(null);
        // PLAN item 156: Warp needs a second pick — the destination tile.
        const staff = ITEM_BY_ID.get(staffId);
        if (staff && isWarpStaff(staff)) {
          setWarpTargeting({ staffId, targetId });
          return;
        }
        // PLAN 244: Hammerne asks which of the ally's items to repair.
        if (staff && isRepairStaff(staff)) {
          setRepairTargeting({ staffId, targetId });
          return;
        }
        executeWithMove((units, actor) => {
          const result = applyStaffUse(units, actor.unit.id, targetId, staffId, ITEM_BY_ID, defaultRNG);
          if (!result) return;
          soundManager.playSfx('heal');
          turnManager.replaceUnits(result.units.map(({ unit }) => unit));
          endUnitTurn();
          setExtendedUnits(result.units);
          setCombatLog((prev) => [...result.messages, ...prev].slice(0, 20));
          syncState();
        });
      } else if (pendingMovePos && x === pendingMovePos.x && y === pendingMovePos.y) {
        setStaffTargeting(null);
      }
      return;
    }

    // Đang khóa chọn mục tiêu Attack (PLAN item 80): chỉ ô địch trong tầm
    // mới đáp ứng; bấm ô đích của quân để quay lại menu, ô khác bỏ qua.
    if (attackTargeting) {
      if (clickedExt && clickedExt.unit.faction === 'enemy'
        && attackableTargets.some((t) => t.unit.id === clickedExt.unit.id)) {
        setAttackTargeting(false);
        selectAttackTarget(clickedExt);
      } else if (pendingMovePos && x === pendingMovePos.x && y === pendingMovePos.y) {
        setAttackTargeting(false);
      }
      return;
    }

    // PLAN items 141 & 142: Bấm vào quân địch trong tầm để tấn công trực tiếp.
    // Nếu quân chưa di chuyển (đứng tại chỗ), tự động xác nhận đứng yên tại chỗ
    // rồi mở chọn vũ khí / dự báo giao tranh với địch.
    if (selectedExtUnit && attackableTargets.length > 0 && clickedExt && clickedExt.unit.faction === 'enemy'
      && attackableTargets.some((t) => t.unit.id === clickedExt.unit.id)) {
      const pos = pendingMovePos ?? selectedExtUnit.unit.position;
      if (!pendingMovePos) {
        setMoveOrigin(pos);
        setPendingMovePos(pos);
        setPlannedPath([pos]);
        setMoveCommitted(true);
        turnManager.moveSelectedUnit(pos);
      }
      setAttackTargeting(false);
      selectAttackTarget(clickedExt, pos);
      return;
    }

    // Nếu đã chọn 1 quân ta và click vào ô di chuyển trong phạm vi
    // (PLAN items 87/88: after trading or using Storage, the destination is locked).
    // PLAN item 98: the click moves the unit to the tile right away; the
    // action bar appears after arrival. Clicking another reachable tile
    // sends the unit back to its origin first, then to the new tile.
    if (selectedExtUnit && reachableKeys.has(`${x},${y}`) && !activeMovingUnit
      && !(pendingMovePos && (selectedExtUnit.unit.hasTraded || selectedExtUnit.unit.hasStored))) {
      const moveData = turnState.reachableTiles?.get(`${x},${y}`);
      const path = moveData?.path ?? [selectedExtUnit.unit.position, { x, y }];
      const dest = { x, y };
      const unitId = selectedExtUnit.unit.id;
      const moveType = selectedExtUnit.unit.moveType;
      const origin = moveOrigin ?? { ...selectedExtUnit.unit.position };
      setPendingMovePos(dest);
      setPlannedPath(path);
      setWeaponPickerOpen(false);
      // Đổi ô đích thì hủy lựa chọn tấn công đang chờ: dự báo cũ tính theo
      // vị trí cũ, giữ lại sẽ đánh địch cũ trong khi quân đi ô khác (PLAN 80).
      setCombatForecast(null);
      setSelectedTarget(null);
      setAttackTargeting(false);
      setStaffTargeting(null);
      soundManager.playSfx('cursor');

      const arriveAtDest = () => {
        turnManager.moveSelectedUnit(dest);
        setExtendedUnits([...extendedUnits]);
        setActiveMovingUnit(null);
        setMoveCommitted(true);
        syncState();
      };
      const walkToDest = () => {
        if (path.length <= 1 || (path[0]!.x === dest.x && path[0]!.y === dest.y)) {
          arriveAtDest();
          return;
        }
        animCleanupRef.current = runMovementAnimation(path, moveType, soundManager, (pos) => setActiveMovingUnit({ unitId, pos }), () => {
          animCleanupRef.current = null;
          arriveAtDest();
        });
      };
      if (moveCommitted && plannedPath && plannedPath.length > 1) {
        const backPath = [...plannedPath].reverse();
        animCleanupRef.current = runMovementAnimation(backPath, moveType, soundManager, (pos) => setActiveMovingUnit({ unitId, pos }), () => {
          animCleanupRef.current = null;
          turnManager.moveSelectedUnit(origin);
          setExtendedUnits(adoptTurnUnits(extendedUnits, turnManager.getState().units));
          setActiveMovingUnit(null);
          walkToDest();
        });
      } else {
        setMoveOrigin(origin);
        walkToDest();
      }
      return;
    }

    // Chọn đơn vị quân ta chưa đi
    if (clickedExt && clickedExt.unit.faction === 'player' && !clickedExt.unit.hasActed && !pendingMovePos && !activeMovingUnit) {
      soundManager.playSfx('select');
      setSelectedEnemyPos(null);
      const range = calculateMovementRange(clickedExt.unit, {
        map: mapData,
        terrains: defaultTerrainRegistry,
        units: extendedUnits.map((u) => u.unit),
        openedDoors: openedDoorKeys,
      });
      turnManager.selectUnit(clickedExt.unit.id, range);
      setPinnedUnitId(clickedExt.unit.id);
      setHoveredUnitSummary({ unitId: clickedExt.unit.id, tile: { x, y } });
      setPendingMovePos(null);
      setPlannedPath(null);
      setSelectedTarget(null);
      setCombatForecast(null);
      setAttackTargeting(false);
      syncState();
      return;
    }

    // Bỏ chọn hoặc chạm vào quân khác (địch hoặc đã đi) (PLAN items 145/167)
    if (!pendingMovePos && !activeMovingUnit) {
      turnManager.cancelSelect();
      setPlannedPath(null);
      setSelectedTarget(null);
      setCombatForecast(null);
      setAttackTargeting(false);
      if (clickedExt) {
        if (clickedExt.unit.faction === 'enemy') {
          soundManager.playSfx('select');
          setSelectedEnemyPos((prev) => (prev && prev.x === x && prev.y === y ? null : { x, y }));
        } else {
          soundManager.playSfx('cancel');
          setSelectedEnemyPos(null);
        }
        setPinnedUnitId(clickedExt.unit.id);
        setHoveredUnitSummary({ unitId: clickedExt.unit.id, tile: { x, y } });
      } else {
        soundManager.playSfx('cancel');
        setSelectedEnemyPos(null);
        setPinnedUnitId(null);
        setHoveredUnitSummary(null);
      }
      setHoveredTile({ x, y });
      syncState();
    }
  };
  // Hủy bước di chuyển
  const handleCancelMove = () => {
    soundManager.playSfx('cancel');
    setWeaponPickerOpen(false);
    setStaffTargeting(null);
    setSelectedTarget(null);
    setCombatForecast(null);
    setAttackTargeting(false);
    // PLAN item 98: the unit already moved — walk it back to its origin
    // and keep it selected so another destination can be chosen.
    if (moveCommitted && moveOrigin && selectedExtUnit) {
      const origin = moveOrigin;
      const unitId = selectedExtUnit.unit.id;
      const moveType = selectedExtUnit.unit.moveType;
      const backPath = plannedPath && plannedPath.length > 1 ? [...plannedPath].reverse() : null;
      const arriveBack = () => {
        turnManager.moveSelectedUnit(origin);
        setExtendedUnits([...extendedUnits]);
        setActiveMovingUnit(null);
        setMoveCommitted(false);
        setMoveOrigin(null);
        setPendingMovePos(null);
        setPlannedPath(null);
        syncState();
      };
      if (backPath) {
        animCleanupRef.current = runMovementAnimation(backPath, moveType, soundManager, (pos) => setActiveMovingUnit({ unitId, pos }), () => {
          animCleanupRef.current = null;
          arriveBack();
        });
      } else {
        arriveBack();
      }
      return;
    }
    setPendingMovePos(null);
    setPlannedPath(null);
    setPinnedUnitId(null);
    setHoveredUnitSummary(null);
    turnManager.cancelSelect();
    syncState();
  };
  const handleTileHover = (x: number, y: number) => {
    setHoveredTile({ x, y });
    const unitAtTile = extendedUnits.find((u) => !u.unit.isDead && u.unit.position.x === x && u.unit.position.y === y);
    if (unitAtTile) {
      if (summaryGraceTimerRef.current) {
        clearTimeout(summaryGraceTimerRef.current);
        summaryGraceTimerRef.current = null;
      }
      setHoveredUnitSummary({ unitId: unitAtTile.unit.id, tile: { x, y } });
    } else {
      if (!isHoveringSummaryRef.current && !summaryGraceTimerRef.current) {
        summaryGraceTimerRef.current = window.setTimeout(() => {
          summaryGraceTimerRef.current = null;
          if (!isHoveringSummaryRef.current) setHoveredUnitSummary(null);
        }, 600);
      }
    }
  };

  return {
    handleTileClick, handleCancelMove, handleTileHover,
  };
}
