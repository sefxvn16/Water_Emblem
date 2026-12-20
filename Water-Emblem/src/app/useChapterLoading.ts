import { useEffect } from 'react';
import { carryUnitsToChapter, placeDeployedUnits } from '../core/chapter/transition';
import { chapters, ExtendedUnitState } from '../core/data/chapterData';
import { soundManager } from '../audio/soundManager';
import { announcedReinforcements } from '../core/chapter/reinforcements';
import { applyDifficulty } from '../core/chapter/difficulty';
import { takeStartChapterId } from '../core/data/customStage';
import type { GameStateApi } from './types';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useChapterLoading(g: GameStateApi) {
  const {
    activeScreen, chapterOutcome, currentChapter, currentChapterId, difficulty, casualMode, extendedUnits,
    reserveUnits, setActiveVillageDialogue, setChapterOutcome, setChestStates, setCombatForecast,
    setCombatLog, setConvoy, setCurrentChapterId, setDoorStates, setExtendedUnits, setGold,
    setHoveredUnitSummary, setMoveCommitted, setMoveOrigin, setPendingMovePos, setPinnedUnitId,
    setPopupQueue, setReserveUnits, setSelectedTarget, setShowPreparation, setShowStoryIntro,
    setSpawnedReinforcements, setTurnState, setVillageStates, showNotice, showPreparation,
    showStoryIntro, syncState, turnManager, turnState,
  } = g;

  useEffect(() => {
    if (activeScreen === 'title' || activeScreen === 'world_map' || activeScreen === 'book_select') {
      soundManager.playBgm('preparation');
      return;
    }
    if (showStoryIntro || showPreparation) {
      soundManager.playBgm('preparation');
      return;
    }
    if (chapterOutcome === 'victory') {
      soundManager.playBgm('victory', false);
      return;
    }
    if (chapterOutcome === 'defeat') {
      soundManager.playBgm('gameover', false);
      return;
    }
    if (turnState.activePhase === 'player_phase') {
      soundManager.playBgm('player_phase');
    } else if (turnState.activePhase === 'enemy_phase') {
      soundManager.playBgm('enemy_phase');
    }
  }, [activeScreen, showStoryIntro, showPreparation, chapterOutcome, turnState.activePhase]);
  useEffect(() => {
    // Read by the browser tests.
    Object.assign(window, { __WATER_EMBLEM_STATE__: { extendedUnits, turnState, currentChapterId } });
  }, [extendedUnits, turnState, currentChapterId]);
  const loadChapter = (chapterId: string, carryoverUnits?: readonly ExtendedUnitState[]) => {
    setPopupQueue([]);
    const targetChapter = chapters[chapterId];
    if (!targetChapter) return;
    setCurrentChapterId(chapterId);
    const participatingIds = new Set(extendedUnits
      .filter(({ unit }) => unit.faction === 'player' && !unit.isDead)
      .map(({ unit }) => unit.id));
    const newUnits = applyDifficulty(carryoverUnits
      ? carryUnitsToChapter(carryoverUnits, targetChapter, participatingIds, casualMode)
      : structuredClone(targetChapter.units), difficulty);
    setExtendedUnits(newUnits);
    setReserveUnits([]);
    // The convoy carries over between chapters; a fresh game starts empty.
    if (!carryoverUnits) setConvoy([]);
    turnManager.restoreState({ turnNumber: 1, activePhase: 'player_phase' }, newUnits.map((u) => u.unit));
    setTurnState(turnManager.getState());
    setChapterOutcome('ongoing');
    setShowStoryIntro(true);
    setShowPreparation(chapterId === 'chapter_02' || chapterId === 'chapter_03');
    if (!carryoverUnits) setGold(0);
    setVillageStates({});
    setChestStates({});
    setDoorStates({});
    setSpawnedReinforcements([]);
    setMoveCommitted(false);
    setMoveOrigin(null);
    // PLAN item 94: warn about reinforcements arriving at the end of turn 1.
    const arriving = announcedReinforcements(targetChapter, 1, []);
    if (arriving.length > 0) {
      setCombatLog((prev) => ['⚠️ Enemy reinforcements will arrive at the end of this turn!', ...prev]);
    }
    setActiveVillageDialogue(null);
    setPendingMovePos(null);
    setSelectedTarget(null);
    setCombatForecast(null);
    setPinnedUnitId(null);
    setHoveredUnitSummary(null);
    showNotice(`Switched to ${targetChapter.name}`);
    setCombatLog([`📜 Started ${targetChapter.name}`]);
  };
  // PLAN item 181: a stage opened from the editor's Play button starts at once, skipping the title screen.
  useEffect(() => {
    const stageId = takeStartChapterId();
    if (stageId === null) return;
    loadChapter(stageId);
    g.setActiveScreen('none');
    // Runs once on mount; loadChapter reads the state of that first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggleDeployment = (unitId: string) => {
    if (unitId === currentChapter.lordUnitId) return;
    const active = extendedUnits.find(({ unit }) => unit.id === unitId && unit.faction === 'player');
    if (active) {
      const nextActive = placeDeployedUnits(extendedUnits.filter(({ unit }) => unit.id !== unitId), currentChapter);
      setExtendedUnits(nextActive);
      setReserveUnits([...reserveUnits, active]);
      turnManager.replaceUnits(nextActive.map(({ unit }) => unit));
      syncState();
      return;
    }
    const reserve = reserveUnits.find(({ unit }) => unit.id === unitId);
    const deploymentLimit = currentChapter.units.filter(({ unit }) => unit.faction === 'player').length;
    if (!reserve || extendedUnits.filter(({ unit }) => unit.faction === 'player').length >= deploymentLimit) return;
    const nextActive = placeDeployedUnits([...extendedUnits, reserve], currentChapter);
    setExtendedUnits(nextActive);
    setReserveUnits(reserveUnits.filter(({ unit }) => unit.id !== unitId));
    turnManager.replaceUnits(nextActive.map(({ unit }) => unit));
    syncState();
  };

  return {
    loadChapter, toggleDeployment,
  };
}
