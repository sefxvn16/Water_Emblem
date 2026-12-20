import { useEffect, useRef } from 'react';
import itemsJson from '../../data/items.json' with { type: 'json' };
import { defaultTerrainRegistry } from '../core/grid/terrain';
import { calculateMovementRange } from '../core/grid/pathfinding';
import { Position } from '../core/grid/types';
import { showTiles } from './battleCamera';
import { type ItemDefinition } from '../core/combat/types';
import { defaultRNG } from '../core/combat/rng';
import { isFastAnimation, isSkippingPlayback, runMovementAnimation, setSkipPlayback } from '../renderer/movementAnimation';
import { runEnemyPhase } from '../core/turn/enemyPhase';
import { eventLogLines } from '../ui/eventLog';
import { saveGameState, loadGameState, type GameSnapshot, type SaveGameData } from '../storage/saveLoad';
import { CLEAR_AUTO_SLOT, CLEAR_PICK_SLOT } from '../storage/saveSlots';
import { ExtendedUnitState } from '../core/data/chapterData';
import { soundManager } from '../audio/soundManager';
import { buildCombatPopup } from '../ui/combatPopupData';
import { canStartEnemyPhase } from './battleAnimationQueue';
import { ITEM_BY_ID } from './constants';
import type { GameStateApi, ChapterLoadingApi, BoardDerivedApi, ActionCoreApi, TileInputApi, UnitCommandsApi, ItemCommandsApi } from './types';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useBattleFlow(g: GameStateApi & ChapterLoadingApi & BoardDerivedApi & ActionCoreApi & TileInputApi & UnitCommandsApi & ItemCommandsApi) {
  const {
    activeMovingUnit, attackTargeting, chapterObjective, chapterOutcome, chestStates,
    combatForecast, combatLog, convoy, currentChapter, currentChapterId, currentDialogues,
    difficulty, casualMode, setCasualMode, doorStates, extendedUnits, gold, handleCancelMove, isProcessingAI, loadChapter,
    mapData, moveCommitted, openedDoorKeys, pendingMovePos, popupIdRef, popupQueue,
    queueOverflows, reserveUnits, setActiveMovingUnit, setActiveVillageDialogue, setChapterOutcome,
    setChestStates, setCombatForecast, setCombatLog, setConvoy, setCurrentChapterId, setDifficulty,
    setDoorStates, setExtendedUnits, setGold, setHoveredUnitSummary, setIsProcessingAI,
    setMoveCommitted, setMoveOrigin, setPendingMovePos, setPinnedUnitId, setPopupQueue,
    setReserveUnits, setSelectedTarget, setShowPreparation, setShowStoryIntro,
    setSpawnedReinforcements, setVillageStates, showNotice, showStoryIntro, spawnedReinforcements,
    staffTargeting, syncState, tradeTargeting, turnManager, turnState, villageStates,
    waitForBattleAnimation, weaponPickerOpen,
  } = g;

  // Right-click khi menu hành động đang mở sẽ huỷ di chuyển (Cancel Move) chuẩn FE
  useEffect(() => {
    if (!pendingMovePos || !moveCommitted || combatForecast || attackTargeting || weaponPickerOpen || staffTargeting || tradeTargeting || activeMovingUnit) return;
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      handleCancelMove();
    };
    window.addEventListener('contextmenu', onContextMenu);
    return () => {
      window.removeEventListener('contextmenu', onContextMenu);
    };
  }, [pendingMovePos, moveCommitted, combatForecast, attackTargeting, weaponPickerOpen, staffTargeting, tradeTargeting, activeMovingUnit]);
  // Chạy AI Turn
  // PLAN item 140 (owner 2026-11-19): the enemy phase plays back one
  // enemy at a time — walk along the path, then attack with its result
  // popup — instead of resolving instantly. Under Playwright/headless
  // (isFastAnimation) the waits collapse so tests stay fast; the RNG
  // order and decisions are unchanged.
  const runAITurn = async () => {
    setIsProcessingAI(true);
    setSkipPlayback(false);
    // PLAN 224: the Skip button can switch playback to instant mid-phase.
    const fast = () => isFastAnimation() || isSkippingPlayback();
    const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, fast() ? 0 : ms));
    // PLAN item 222: the camera goes to each acting enemy, follows its walk
    // and keeps the attacker and its target on screen.
    const showOnScreen = (positions: readonly Position[]) => showTiles(positions, { smooth: !fast() });
    // PLAN item 54: the whole enemy phase is resolved by the core first; this
    // function only plays it back (walk, popup, sounds, log) step by step.
    const phase = runEnemyPhase(extendedUnits, {
      mapData,
      terrains: defaultTerrainRegistry,
      chapter: currentChapter,
      chapterObjective,
      items: itemsJson.items as ItemDefinition[],
      itemById: ITEM_BY_ID,
      dialogues: currentDialogues,
      rng: defaultRNG,
      turnNumber: turnState.turnNumber,
      openedDoors: openedDoorKeys,
      gold,
      villageStates,
      chestStates,
      spawnedReinforcements,
    });
    const withPosition = (board: readonly ExtendedUnitState[], unitId: string, pos: Position): ExtendedUnitState[] =>
      board.map((entry) => (entry.unit.id === unitId ? { ...entry, unit: { ...entry.unit, position: { ...pos } } } : entry));
    const animateEnemyMove = async (board: readonly ExtendedUnitState[], enemy: ExtendedUnitState, dest: Position) => {
      if (enemy.unit.position.x === dest.x && enemy.unit.position.y === dest.y) return;
      const range = calculateMovementRange(enemy.unit, {
        map: mapData,
        terrains: defaultTerrainRegistry,
        units: board.map((u) => u.unit),
        openedDoors: openedDoorKeys,
      });
      const path = range.get(`${dest.x},${dest.y}`)?.path;
      if (path && path.length > 1) {
        await new Promise<void>((resolve) => {
          runMovementAnimation(path, enemy.unit.moveType, soundManager, (pos) => {
            setActiveMovingUnit({ unitId: enemy.unit.id, pos });
            void showTiles([pos], { smooth: !fast(), settleMs: 0 });
          }, () => {
            setExtendedUnits(withPosition(board, enemy.unit.id, dest));
            setActiveMovingUnit(null);
            resolve();
          });
        });
      } else {
        setExtendedUnits(withPosition(board, enemy.unit.id, dest));
      }
    };

    const logs: string[] = [...phase.logs.slice(0, 1)];
    setExtendedUnits([...phase.startUnits]);
    for (const step of phase.steps) {
      const enemy = step.unitsBefore.find((u) => u.unit.id === step.enemy.unit.id) ?? step.enemy;
      const { decision } = step;
      if (decision.type !== 'wait') {
        await showOnScreen([enemy.unit.position, step.movePosition]);
        await animateEnemyMove(step.unitsBefore, enemy, step.movePosition);
        await sleep(decision.type === 'move_only' ? 100 : 200);
      }
      if (decision.type === 'attack' && step.combatResult && step.rawCombatResult && step.hpBefore) {
        const targetEntry = step.unitsBefore.find((u) => u.unit.id === decision.targetUnit.id);
        if (targetEntry) {
          await showOnScreen([step.movePosition, targetEntry.unit.position]);
          const defTerrain = mapData.grid[targetEntry.unit.position.y]?.[targetEntry.unit.position.x];
          const popup = buildCombatPopup(++popupIdRef.current, { ...enemy, weapon: decision.weapon }, targetEntry, step.hpBefore, step.rawCombatResult, defTerrain);
          setPopupQueue((queue) => [...queue, popup]);
          // PLAN items 140/241: hold the whole phase on this combat's
          // battle animation until it is dismissed (Skip, click, or the
          // timeline ending), FE-style. No other enemy moves or attacks on
          // the map while the animation plays. The queue updates
          // synchronously, so this wait cannot slip past the entry just
          // queued; clearing the queue (enemy-phase Skip) releases it.
          if (!fast()) await waitForBattleAnimation(popup.id);
          await sleep(150);
        }
        for (const cue of step.soundCues) {
          if (cue.type === 'weapon') soundManager.playWeaponHit(cue.weaponType ?? 'axe');
          else soundManager.playSfx(cue.type);
        }
        if (step.combatResult.defeatEvents.length > 0) queueOverflows(step.combatResult.defeatEvents);
      } else if (decision.type === 'staff') {
        soundManager.playSfx('heal');
        await sleep(200);
      }
      logs.push(...step.logs);
      if (step.combatResult) logs.push(...eventLogLines(step.combatResult.defeatEvents, '  '));
      if (step.pillageEvents) logs.push(...eventLogLines(step.pillageEvents));
      if (step.lootedChestId) setChestStates({ ...step.chestStates });
      setExtendedUnits([...step.unitsAfter]);
    }

    setVillageStates(phase.villageStates);
    if (phase.spawnedReinforcements.length !== spawnedReinforcements.length) {
      setSpawnedReinforcements(phase.spawnedReinforcements);
    }
    const announcements = new Set(phase.announcements);
    logs.push(...phase.endLogs.filter((line) => !announcements.has(line)));
    setCombatLog((prev) => [...logs, ...prev].slice(0, 30));
    if (phase.chapterOutcome !== 'ongoing') setChapterOutcome(phase.chapterOutcome);

    if (phase.returnsToPlayer) {
      soundManager.playSfx('player_phase');
      turnManager.switchPhase('player_phase');
      for (const notice of phase.announcements) {
        showNotice(notice);
        setCombatLog((prev) => [notice, ...prev]);
      }
    }
    turnManager.replaceUnits(phase.units.map(({ unit }) => unit));
    setExtendedUnits(phase.units);
    setSkipPlayback(false);
    setIsProcessingAI(false);
    syncState();
  };
  const loadedWin = useRef(false);
  const applyLoadedSnapshot = (data: SaveGameData) => {
    setPopupQueue([]);
    loadedWin.current = data.chapterOutcome === 'victory' && chapterOutcome !== 'victory';
    if (data.chapterId !== currentChapterId) {
      setCurrentChapterId(data.chapterId);
    }
    setExtendedUnits(data.extendedUnits);
    setReserveUnits(data.reserveUnits ?? []);
    setConvoy(data.convoy ?? []);
    setShowPreparation(false);
    turnManager.restoreState(data.turnState, data.extendedUnits.map((item) => item.unit));
    defaultRNG.setSeed(data.rngSeed);
    setChapterOutcome(data.chapterOutcome);
    setShowStoryIntro(data.showStoryIntro);
    setCombatLog(data.combatLog);
    setGold(data.gold);
    setVillageStates(data.villageStates);
    setChestStates(data.chestStates ?? {});
    setDoorStates(data.doorStates ?? {});
    setSpawnedReinforcements(data.spawnedReinforcements ?? []);
    setDifficulty(data.difficulty ?? 'normal');
    setCasualMode(data.casualMode === true);
    setMoveCommitted(false);
    setMoveOrigin(null);
    setActiveVillageDialogue(null);
    setPendingMovePos(null);
    setSelectedTarget(null);
    setCombatForecast(null);
    setPinnedUnitId(null);
    setHoveredUnitSummary(null);
    syncState();
  };
  const currentSnapshot = (): GameSnapshot => ({
    chapterId: currentChapterId,
    turnState: { turnNumber: turnState.turnNumber, activePhase: turnState.activePhase },
    extendedUnits,
    reserveUnits,
    convoy,
    rngSeed: defaultRNG.getSeed(),
    chapterOutcome,
    showStoryIntro,
    combatLog,
    gold,
    villageStates,
    chestStates,
    doorStates,
    spawnedReinforcements,
    difficulty,
    casualMode,
  });
  const handleSave = async (slotId: string = 'slot1') => {
    if (pendingMovePos || combatForecast || isProcessingAI || turnState.activePhase !== 'player_phase') {
      showNotice('Please complete your current action before saving.');
      return;
    }
    const ok = await saveGameState(currentSnapshot(), slotId);
    if (ok) {
      showNotice(`✓ Game progress saved to ${slotId.toUpperCase()} successfully!`);
    } else {
      showNotice('Failed to save progress.');
    }
  };
  // PLAN item 218: the player keeps this stage clear in their own stage-clear save.
  const handleSaveStageClear = async () => {
    if (chapterOutcome !== 'victory') return;
    const ok = await saveGameState(currentSnapshot(), CLEAR_PICK_SLOT);
    showNotice(ok ? '✓ This stage clear is now your picked stage-clear save.' : 'Failed to save this stage clear.');
  };
  // PLAN item 218: every won stage is saved by itself, once, right after the win. Loading a
  // stage-clear save shows the win again, which is not a new win, so it saves nothing.
  useEffect(() => {
    if (chapterOutcome !== 'victory') return;
    if (loadedWin.current) {
      loadedWin.current = false;
      return;
    }
    void saveGameState(currentSnapshot(), CLEAR_AUTO_SLOT).then((ok) => {
      if (ok) showNotice('✓ Stage clear saved automatically.');
    });
  }, [chapterOutcome]);
  const handleLoad = async (slotId: string = 'slot1') => {
    const data = await loadGameState(slotId);
    if (data) {
      applyLoadedSnapshot(data);
      showNotice(`✓ Save file loaded from ${slotId.toUpperCase()}!`);
    } else {
      alert('No valid save data found.');
    }
  };
  const handleRestartChapter = () => {
    setPopupQueue([]);
    loadChapter(currentChapterId);
  };
  const handleEndTurn = () => {
    soundManager.playSfx('enemy_phase');
    turnManager.switchPhase('enemy_phase');
    syncState();
  };
  useEffect(() => {
    // PLAN item 241: the enemy phase does not start while a battle
    // animation is still queued (a player attack may still be playing when
    // the turn auto-ends); it starts once the queue drains.
    if (!canStartEnemyPhase({
      activePhase: turnState.activePhase,
      chapterOutcome,
      queuedAnimations: popupQueue.length,
      isProcessingAI,
    })) return;
    const timer = window.setTimeout(runAITurn, 400);
    return () => window.clearTimeout(timer);
  }, [turnState.activePhase, chapterOutcome, popupQueue.length, isProcessingAI]);

  return {
    runAITurn, applyLoadedSnapshot, handleSave, handleSaveStageClear, handleLoad, handleRestartChapter, handleEndTurn,
  };
}
