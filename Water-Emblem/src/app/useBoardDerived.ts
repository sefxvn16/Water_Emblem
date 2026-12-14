import { useMemo } from 'react';
import { defaultTerrainRegistry } from '../core/grid/terrain';
import { calculateMovementRange } from '../core/grid/pathfinding';
import { getManhattanDistance } from '../core/combat/calculator';
import { canAttackAtDistance, getAttackWeapons } from '../core/combat/equip';
import { getAttackRange } from '../core/class/classRules';
import { computeAttackRangeKeys, computeMoveAttackFringeKeys } from '../core/grid/threatRange';
import { type UnitDisplay } from '../renderer/Grid2D';
import { buildBoardView } from '../core/grid/boardView';
import { computeDangerZone, computeInspectedEnemyThreatKeys } from '../core/simulation/enemyTurnSimulation';
import { getTradePartners } from '../core/data/trade';
import { ARENA_TIERS, canEnterArena } from '../core/combat/arena';
import { getStaffTargets, getWarpDestinations } from '../core/combat/staff';
import { ITEM_BY_ID } from './constants';
import { chapter01Sprite } from '../data/chapter01Sprites';
import type { GameStateApi, ChapterLoadingApi } from './types';

const NO_KEYS: ReadonlySet<string> = new Set<string>();

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useBoardDerived(g: GameStateApi & ChapterLoadingApi) {
  const {
    chestStates, combatForecast, convoy, currentChapter, currentChapterId, doorStates,
    extendedUnits, gold, hoveredTile, hoveredUnitSummary, inspectedTile, mapData, pendingMovePos,
    pinnedUnitId, selectedEnemyPos, staffTargeting, tradeTargeting, turnManager, turnState,
    villageStates, warpTargeting, showDangerArea, attackTargeting, selectedTarget,
  } = g;

  const selectedUnit = turnManager.getSelectedUnit();
  const selectedExtUnit = extendedUnits.find((u) => u.unit.id === selectedUnit?.id);
  // Vùng di chuyển
  const reachableKeys = useMemo(() => {
    if (!turnState.reachableTiles) return new Set<string>();
    return new Set(Array.from(turnState.reachableTiles.keys()));
  }, [turnState.reachableTiles]);
  // PLAN item 92: opened door tiles are passable for movement.
  const openedDoorKeys = useMemo(() => new Set(
    (currentChapter.doors ?? [])
      .filter((door) => doorStates[door.id] === 'opened')
      .map((door) => `${door.position.x},${door.position.y}`),
  ), [currentChapter.doors, doorStates]);
  // Vùng nguy hiểm của quân địch (PLAN item 145): tập ô gộp của mọi địch,
  // tính bằng helper core dùng chung với vùng của từng địch.
  const threatContext = {
    map: mapData,
    terrains: defaultTerrainRegistry,
    units: extendedUnits.map((u) => u.unit),
    openedDoors: openedDoorKeys,
  };
  const combinedDangerZoneKeys = useMemo(
    () => computeDangerZone(extendedUnits, mapData, defaultTerrainRegistry, openedDoorKeys),
    [extendedUnits, openedDoorKeys, mapData],
  );
  // Địch đang được xem (bấm vào địch): hiện vùng của riêng địch đó thay vùng
  // gộp, kiểu Fire Emblem (PLAN items 145/167).
  const inspectedTargetTile = selectedEnemyPos ?? inspectedTile;
  const inspectedEnemy = inspectedTargetTile
    ? extendedUnits.find((u) => !u.unit.isDead && u.unit.faction === 'enemy' && u.unit.position.x === inspectedTargetTile.x && u.unit.position.y === inspectedTargetTile.y)
    : undefined;
  const inspectedThreatKeys = useMemo(
    () => (inspectedEnemy ? computeInspectedEnemyThreatKeys(inspectedEnemy, extendedUnits, mapData, defaultTerrainRegistry, openedDoorKeys) : null),
    [inspectedEnemy, extendedUnits, openedDoorKeys, mapData],
  );
  // PLAN item 167: When an enemy is selected, its reachable movement tiles are computed
  // so the player can see both its movement range (blue) and its attack threat range (red).
  const enemyReachableKeys = useMemo(() => {
    if (!inspectedEnemy || selectedExtUnit) return null;
    const range = calculateMovementRange(inspectedEnemy.unit, threatContext);
    return new Set(Array.from(range.keys()));
  }, [inspectedEnemy, selectedExtUnit, threatContext]);
  // PLAN item 234 (owner 2026-12-14): a picked enemy shows its whole reach
  // (move + attack) in one red; the acting unit's weapon range is the same red.
  const pickingTarget = Boolean(selectedExtUnit && (attackTargeting || (combatForecast && selectedTarget)));
  const attackRangeKeys = useMemo(() => {
    if (!pickingTarget || !selectedExtUnit) return NO_KEYS;
    const pos = pendingMovePos ?? selectedExtUnit.unit.position;
    const terrainId = mapData.grid[pos.y]?.[pos.x];
    const ranges = getAttackWeapons(selectedExtUnit, ITEM_BY_ID).map((w) => getAttackRange(selectedExtUnit.unit, w.definition, terrainId));
    return computeAttackRangeKeys(pos, ranges, mapData);
  }, [pickingTarget, selectedExtUnit, pendingMovePos, mapData]);
  // PLAN item 236 (owner 2026-12-14): a selected ally that has not moved yet
  // shows its blue move area with a red edge of the tiles it could strike.
  const moveFringeKeys = useMemo(() => {
    if (pickingTarget || !selectedExtUnit || pendingMovePos || selectedExtUnit.unit.faction !== 'player' || !turnState.reachableTiles) return NO_KEYS;
    const weapons = getAttackWeapons(selectedExtUnit, ITEM_BY_ID);
    if (weapons.length === 0) return NO_KEYS;
    const moveTiles = Array.from(turnState.reachableTiles.values(), ({ position }) => position);
    return computeMoveAttackFringeKeys(
      moveTiles,
      (tile) => weapons.map((w) => getAttackRange(selectedExtUnit.unit, w.definition, mapData.grid[tile.y]?.[tile.x])),
      mapData,
    );
  }, [pickingTarget, selectedExtUnit, pendingMovePos, turnState.reachableTiles, mapData]);
  const displayReachableKeys = pickingTarget ? NO_KEYS : (selectedExtUnit ? reachableKeys : null) ?? NO_KEYS;
  const enemyReachKeys = useMemo(
    () => (inspectedThreatKeys ? new Set([...inspectedThreatKeys, ...(enemyReachableKeys ?? [])]) : null),
    [inspectedThreatKeys, enemyReachableKeys],
  );
  const displayDangerZoneKeys = pickingTarget ? NO_KEYS : enemyReachKeys ?? (showDangerArea ? combinedDangerZoneKeys : NO_KEYS);
  // Danh sách các mục tiêu có thể tấn công từ vị trí hiện tại
  // PLAN items 141 & 142: bao gồm cả trường hợp quân chưa di chuyển (đứng tại chỗ).
  const attackableTargets = useMemo(() => {
    if (!selectedExtUnit) return [];
    const pos = pendingMovePos ?? selectedExtUnit.unit.position;

    const enemies = extendedUnits.filter((u) => u.unit.faction === 'enemy' && !u.unit.isDead);
    return enemies.filter((enemy) => {
      const dist = getManhattanDistance(pos, enemy.unit.position);
      // Any usable weapon in the inventory counts (PLAN item 85): the
      // Attack command opens a weapon picker when several can reach.
      return canAttackAtDistance(selectedExtUnit, ITEM_BY_ID, dist);
    });
  }, [selectedExtUnit, pendingMovePos, extendedUnits]);
  const attackTargetKeys = useMemo(() => {
    return new Set(attackableTargets.map((t) => `${t.unit.position.x},${t.unit.position.y}`));
  }, [attackableTargets]);
  // PLAN item 89: heal-staff targets from the destination tile.
  const tradePartners = selectedExtUnit && pendingMovePos && !selectedExtUnit.unit.hasTraded
    ? getTradePartners(extendedUnits, selectedExtUnit, pendingMovePos)
    : [];
  const staffTargets = useMemo(() => {
    if (!staffTargeting || !selectedExtUnit || !pendingMovePos) return [];
    const staff = ITEM_BY_ID.get(staffTargeting.staffId);
    if (!staff) return [];
    return getStaffTargets(extendedUnits, selectedExtUnit, staff, pendingMovePos);
  }, [staffTargeting, selectedExtUnit, pendingMovePos, extendedUnits]);
  const staffTargetKeys = useMemo(() => {
    return new Set(staffTargets.map((t) => `${t.unit.position.x},${t.unit.position.y}`));
  }, [staffTargets]);
  // PLAN item 156: valid Warp destinations for the chosen ally.
  const warpDestinationKeys = useMemo(() => {
    if (!warpTargeting) return new Set<string>();
    const target = extendedUnits.find((u) => u.unit.id === warpTargeting.targetId);
    if (!target) return new Set<string>();
    return new Set(getWarpDestinations(extendedUnits, target, mapData, defaultTerrainRegistry)
      .map((pos) => `${pos.x},${pos.y}`));
  }, [warpTargeting, extendedUnits, mapData]);
  // PLAN item 132: trade partners are picked on the map (Fire Emblem
  // style), highlighted like attack/staff targets.
  const tradeTargetKeys = useMemo(() => {
    if (!tradeTargeting) return new Set<string>();
    return new Set(tradePartners.map((t) => `${t.unit.position.x},${t.unit.position.y}`));
  }, [tradeTargeting, tradePartners]);
  const boardView = buildBoardView({
    map: mapData,
    units: extendedUnits.map(({ unit }) => unit),
    reachableKeys: displayReachableKeys,
    dangerZoneKeys: displayDangerZoneKeys,
    attackTargetKeys: warpTargeting ? warpDestinationKeys : staffTargeting ? staffTargetKeys : tradeTargeting ? tradeTargetKeys : attackTargetKeys,
    selected: selectedUnit?.position ?? null,
    inspected: inspectedEnemy?.unit.position ?? null,
    attackRangeKeys: moveFringeKeys.size > 0 ? moveFringeKeys : attackRangeKeys,
    targeted: combatForecast && selectedTarget ? selectedTarget.unit.position : null,
  });
  // PLAN item 234: with a mouse, the arrow follows the hovered reachable tile
  // before the move is chosen (touch keeps tap-to-move, PLAN item 98).
  const hoverPath = selectedExtUnit && !pendingMovePos && hoveredTile
    ? turnState.reachableTiles?.get(`${hoveredTile.x},${hoveredTile.y}`)?.path ?? null
    : null;
  const getUnitDisplay = (unitId: string): UnitDisplay | undefined => {
    const entry = extendedUnits.find(({ unit }) => unit.id === unitId);
    return entry && {
      name: entry.unit.name,
      hp: entry.stats.hp,
      maxHp: entry.stats.maxHp,
      faction: entry.unit.faction,
      hasActed: Boolean(entry.unit.hasActed),
      avatarUrl: entry.avatarUrl,
      battleSpriteUrl: currentChapterId === 'chapter_01' ? chapter01Sprite(entry.unit.id) : undefined,
      isReinforcement: entry.unit.isReinforcement,
    };
  };
  const talkTarget = selectedExtUnit && pendingMovePos
    ? extendedUnits.find(({ unit }) => currentChapter.recruitments.some((rule) =>
      rule.speakerUnitId === selectedExtUnit.unit.id
      && rule.targetUnitId === unit.id
      && unit.faction === 'enemy' && !unit.isDead
      && getManhattanDistance(pendingMovePos, unit.position) <= rule.maxDistance))
    : undefined;
  const currentVillageAtPendingPos = useMemo(() => {
    if (!pendingMovePos || !selectedExtUnit) return null;
    if (selectedExtUnit.unit.id !== currentChapter.lordUnitId) return null;
    const village = currentChapter.villages?.find(
      (v) => v.position.x === pendingMovePos.x && v.position.y === pendingMovePos.y
    );
    if (!village) return null;
    const state = villageStates[village.id] ?? 'intact';
    return state === 'intact' ? village : null;
  }, [pendingMovePos, selectedExtUnit, currentChapter.villages, villageStates]);
  // PLAN item 92: closed chest under the destination tile, closed door beside it.
  const currentChestAtPendingPos = useMemo(() => {
    if (!pendingMovePos || !selectedExtUnit) return null;
    const chest = currentChapter.chests?.find(
      (c) => c.position.x === pendingMovePos.x && c.position.y === pendingMovePos.y,
    );
    if (!chest || chestStates[chest.id] === 'opened') return null;
    return chest;
  }, [pendingMovePos, selectedExtUnit, currentChapter.chests, chestStates]);
  const doorAtPendingPos = useMemo(() => {
    if (!pendingMovePos || !selectedExtUnit) return null;
    const door = currentChapter.doors?.find(
      (d) => Math.abs(d.position.x - pendingMovePos.x) + Math.abs(d.position.y - pendingMovePos.y) === 1,
    );
    if (!door || doorStates[door.id] === 'opened') return null;
    return door;
  }, [pendingMovePos, selectedExtUnit, currentChapter.doors, doorStates]);
  // PLAN item 124: dancer refreshes an adjacent acted ally.
  const danceTarget = selectedExtUnit?.unit.classId === 'dancer' && pendingMovePos
    ? extendedUnits.find((entry) => entry.unit.faction === 'player' && !entry.unit.isDead
      && entry.unit.id !== selectedExtUnit.unit.id && entry.unit.hasActed
      && getManhattanDistance(entry.unit.position, pendingMovePos) === 1)
    : undefined;
  // PLAN item 124: Xane imitates an adjacent ally for 5 turns.
  const imitateTarget = selectedExtUnit?.unit.classId === 'chameleon' && pendingMovePos
    && (selectedExtUnit.unit.imitateTurns ?? 0) <= 0
    ? extendedUnits.find((entry) => entry.unit.faction === 'player' && !entry.unit.isDead
      && entry.unit.id !== selectedExtUnit.unit.id
      && getManhattanDistance(entry.unit.position, pendingMovePos) === 1)
    : undefined;
  // PLAN item 88: Storage is available to Marth himself and to units
  // standing adjacent to Marth at their destination tile.
  const lordEntry = extendedUnits.find((u) => u.unit.id === currentChapter.lordUnitId && !u.unit.isDead);
  const canStorage = Boolean(selectedExtUnit && pendingMovePos && lordEntry && (
    selectedExtUnit.unit.id === lordEntry.unit.id
    || Math.abs(lordEntry.unit.position.x - pendingMovePos.x)
      + Math.abs(lordEntry.unit.position.y - pendingMovePos.y) === 1
  ));
  // PLAN item 91: Shop is available on shop terrain at the destination tile.
  const canShop = Boolean(selectedExtUnit && pendingMovePos
    && (mapData.grid[pendingMovePos.y]?.[pendingMovePos.x] ?? 'plains') === 'shop');
  // PLAN item 93: Arena is available on arena terrain for an armed unit with gold.
  const canArena = Boolean(selectedExtUnit && pendingMovePos
    && (mapData.grid[pendingMovePos.y]?.[pendingMovePos.x] ?? 'plains') === 'arena'
    && canEnterArena(selectedExtUnit) && gold >= ARENA_TIERS[0]!.wager);
  const convoyRows = convoy.flatMap((item) => {
    const def = ITEM_BY_ID.get(item.itemId);
    return def
      ? [{ itemId: item.itemId, name: def.name, uses: item.uses, maxUses: def.maxUses, type: def.type, equipped: false }]
      : [];
  });
  // PLAN item 114: reclass in battle preparation (chapter 4+; test chapter
  // allows it for testing [Giả định]).
  const reclassAvailable = (() => {
    if (currentChapterId === 'test_chapter_01') return true;
    const match = /chapter_0?(\d+)/.exec(currentChapterId);
    return match ? Number(match[1]) >= 4 : false;
  })();
  const hoveredTerrainId = hoveredTile ? mapData.grid[hoveredTile.y]?.[hoveredTile.x] : null;
  const activeSummaryUnit = useMemo(() => {
    const id = pinnedUnitId ?? hoveredUnitSummary?.unitId ?? (selectedExtUnit && !combatForecast ? selectedExtUnit.unit.id : null);
    if (!id) return null;
    return extendedUnits.find((u) => !u.unit.isDead && u.unit.id === id) ?? null;
  }, [pinnedUnitId, hoveredUnitSummary, selectedExtUnit, combatForecast, extendedUnits]);
  const activeSummaryTile = pinnedUnitId
    ? activeSummaryUnit?.unit.position ?? null
    : hoveredUnitSummary?.tile ?? activeSummaryUnit?.unit.position ?? null;
  const inspectedUnit = inspectedTile
    ? extendedUnits.find((u) => !u.unit.isDead && u.unit.position.x === inspectedTile.x && u.unit.position.y === inspectedTile.y)
    : undefined;

  return {
    selectedUnit, selectedExtUnit, reachableKeys, openedDoorKeys, threatContext, hoverPath,
    combinedDangerZoneKeys, inspectedTargetTile, inspectedEnemy, inspectedThreatKeys,
    enemyReachableKeys, displayReachableKeys, displayDangerZoneKeys, attackableTargets,
    attackTargetKeys, tradePartners, staffTargets, staffTargetKeys, warpDestinationKeys,
    tradeTargetKeys, boardView, getUnitDisplay, talkTarget, currentVillageAtPendingPos,
    currentChestAtPendingPos, doorAtPendingPos, danceTarget, imitateTarget, lordEntry, canStorage,
    canShop, canArena, convoyRows, reclassAvailable, hoveredTerrainId, activeSummaryUnit,
    activeSummaryTile, inspectedUnit,
  };
}
