import { useState, useEffect, useRef } from 'react';
import { Position } from '../core/grid/types';
import { TurnManager } from '../core/turn/turnManager';
import { CombatForecast } from '../core/combat/types';
import { type ActiveMovingUnit } from '../renderer/movementAnimation';
import { type ChestState, type DialogueLine, type DoorState, type VillageState } from '../core/chapter/events';
import { chapters, chapter01Data, chapterMaps, defaultMap, ExtendedUnitState } from '../core/data/chapterData';
import { chapterDialogues, defaultDialogues } from '../core/data/dialogues';
import { soundManager } from '../audio/soundManager';
import { type RewardPopupData } from '../ui/RewardPopup';
import { type ArenaFightOutcome, type ArenaTier } from '../core/combat/arena';
import { type Difficulty } from '../core/chapter/difficulty';
import type { InventoryEntry } from '../core/data/chapterData';
import { type CombatPopupData } from '../ui/combatPopupData';
import { adoptTurnUnits } from '../core/turn/playerActions';
import { createBattleAnimationQueue, type BattleAnimationQueue } from './battleAnimationQueue';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useGameState() {
  const [currentChapterId, setCurrentChapterId] = useState<string>('chapter_01');
  const currentChapter = chapters[currentChapterId] ?? chapter01Data;
  const mapData = chapterMaps[currentChapterId] ?? defaultMap;
  const currentDialogues = chapterDialogues[currentChapterId] ?? defaultDialogues;
  const chapterObjective = currentChapter.objective;
  const lordName = currentChapter.units.find(({ unit }) => unit.id === currentChapter.lordUnitId)?.unit.name ?? 'The lord';
  const [extendedUnits, setExtendedUnits] = useState<ExtendedUnitState[]>(() => structuredClone(currentChapter.units));
  const [reserveUnits, setReserveUnits] = useState<ExtendedUnitState[]>([]);
  const [turnManager] = useState<TurnManager>(() => new TurnManager(extendedUnits.map((u) => u.unit)));
  const [turnState, setTurnState] = useState(turnManager.getState());
  // Giao tranh & Hành động
  const [showStoryIntro, setShowStoryIntro] = useState<boolean>(true);
  const [showPreparation, setShowPreparation] = useState<boolean>(false);
  const [chapterOutcome, setChapterOutcome] = useState<'ongoing' | 'victory' | 'defeat'>('ongoing');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const showNotice = (msg: string, duration = 3000) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setStatusNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice(null);
      noticeTimerRef.current = null;
    }, duration);
  };
  const [pendingMovePos, setPendingMovePos] = useState<Position | null>(null);
  const [plannedPath, setPlannedPath] = useState<readonly Position[] | null>(null);
  // PLAN item 98: clicking a destination moves the unit there at once; the
  // action bar appears only after arrival. moveOrigin is where Cancel Move
  // sends the unit back to.
  const [moveCommitted, setMoveCommitted] = useState(false);
  const [moveOrigin, setMoveOrigin] = useState<Position | null>(null);
  const [activeMovingUnit, setActiveMovingUnit] = useState<ActiveMovingUnit | null>(null);
  const animCleanupRef = useRef<(() => void) | null>(null);
  const [hoveredTile, setHoveredTile] = useState<Position | null>(null);
  const [pinnedUnitId, setPinnedUnitId] = useState<string | null>(null);
  const [hoveredUnitSummary, setHoveredUnitSummary] = useState<{ unitId: string; tile: Position } | null>(null);
  const isHoveringSummaryRef = useRef(false);
  const summaryGraceTimerRef = useRef<number | null>(null);
  const [inspectedTile, setInspectedTile] = useState<Position | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<ExtendedUnitState | null>(null);
  const [combatForecast, setCombatForecast] = useState<CombatForecast | null>(null);
  // Attack target-lock (PLAN item 80): after pressing Attack with several
  // targets in range, only target tiles respond until one is picked.
  const [attackTargeting, setAttackTargeting] = useState(false);
  const [tradeTargeting, setTradeTargeting] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [pendingOverflows, setPendingOverflows] = useState<
    { unitId: string; itemId: string; itemName: string }[]
  >([]);
  const [rewardPopups, setRewardPopups] = useState<RewardPopupData[]>([]);
  const [tradeState, setTradeState] = useState<{ partnerId: string | null } | null>(null);
  // PLAN item 160: a trade session only counts as an action when at
  // least one item actually changed hands.
  const tradeChangedRef = useRef(false);
  const storageChangedRef = useRef(false);
  const shopChangedRef = useRef(false);
  const [selectedEnemyPos, setSelectedEnemyPos] = useState<Position | null>(null);
  const [convoy, setConvoy] = useState<InventoryEntry[]>([]);
  const [storageOpen, setStorageOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [arenaOpen, setArenaOpen] = useState(false);
  const [arenaTier, setArenaTier] = useState<ArenaTier | null>(null);
  const [arenaOpponent, setArenaOpponent] = useState<ExtendedUnitState | null>(null);
  const [arenaOutcome, setArenaOutcome] = useState<ArenaFightOutcome | null>(null);
  // PLAN item 98: a committed move belongs to the current selection only.
  useEffect(() => {
    if (!turnState.selectedUnitId) {
      setMoveCommitted(false);
      setMoveOrigin(null);
    }
  }, [turnState.selectedUnitId]);
  const [prepConvoyUnitId, setPrepConvoyUnitId] = useState<string | null>(null);
  const [prepTrade, setPrepTrade] = useState<{ unitId: string; partnerId: string | null } | null>(null);
  const [staffTargeting, setStaffTargeting] = useState<{ staffId: string } | null>(null);
  // PLAN item 156: Warp picks the ally first, then the destination tile.
  const [warpTargeting, setWarpTargeting] = useState<{ staffId: string; targetId: string } | null>(null);
  // PLAN 244: Hammerne picks the ally, then which of its items to repair.
  const [repairTargeting, setRepairTargeting] = useState<{ staffId: string; targetId: string } | null>(null);
  // PLAN item 159: Canto offer removed (owner playtest 2026-11-20) — after
  // an action the unit's turn ends immediately, FE3-style.
  // PLAN item 115: playthrough difficulty (enemy stat bonuses).
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  // PLAN 245: FE12 Casual mode (fallen units return next chapter); false = Classic.
  const [casualMode, setCasualMode] = useState(false);
  // PLAN item 138: Auto End Turn toggle, persisted locally; default off
  // (the player presses End Turn manually). PLAN item 162: the
  // Normal/Fast/Off animation-speed buttons were removed from Settings
  // (self-added, never requested); animation runs at the fixed default.
  // PLAN 224 (FE12 QoL): the combined enemy Danger Area can be hidden; an
  // inspected enemy still shows its own range. Persisted locally, default on.
  const [showDangerArea, setShowDangerArea] = useState<boolean>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('water-emblem-danger-area') : null;
    return saved !== 'off';
  });
  useEffect(() => {
    try { localStorage.setItem('water-emblem-danger-area', showDangerArea ? 'on' : 'off'); } catch { /* storage unavailable */ }
  }, [showDangerArea]);
  const [autoEndTurn, setAutoEndTurnState] = useState<boolean>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('water-emblem-auto-end-turn') : null;
    return saved === 'on';
  });
  useEffect(() => {
    turnManager.setAutoEndTurn(autoEndTurn);
    try { localStorage.setItem('water-emblem-auto-end-turn', autoEndTurn ? 'on' : 'off'); } catch { /* storage unavailable */ }
  }, [autoEndTurn]);
  // Esc leaves the Attack target-lock / weapon picker / staff lock and
  // returns to the action menu.
  useEffect(() => {
    if (!attackTargeting && !weaponPickerOpen && !staffTargeting && !warpTargeting && !repairTargeting && !tradeTargeting) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAttackTargeting(false); setWeaponPickerOpen(false); setStaffTargeting(null); setWarpTargeting(null); setRepairTargeting(null); setTradeTargeting(false); setSelectedTarget(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [attackTargeting, weaponPickerOpen, staffTargeting, warpTargeting, repairTargeting, tradeTargeting]);
  const [combatLog, setCombatLog] = useState<string[]>([]);
  const [popupQueue, setPopupQueueState] = useState<readonly CombatPopupData[]>([]);
  // PLAN item 241: the queue controller updates synchronously and mirrors
  // into state, so the enemy phase can hold on a battle animation it has
  // just queued instead of reading a ref that only syncs after render.
  const battleAnimationQueueRef = useRef<BattleAnimationQueue<CombatPopupData> | null>(null);
  if (battleAnimationQueueRef.current === null) {
    battleAnimationQueueRef.current = createBattleAnimationQueue<CombatPopupData>(setPopupQueueState);
  }
  const setPopupQueue = battleAnimationQueueRef.current.set;
  const waitForBattleAnimation = battleAnimationQueueRef.current.waitForDismissal;
  const popupIdRef = useRef(0);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [gold, setGold] = useState<number>(0);
  const [villageStates, setVillageStates] = useState<Record<string, VillageState>>({});
  const [chestStates, setChestStates] = useState<Record<string, ChestState>>({});
  const [doorStates, setDoorStates] = useState<Record<string, DoorState>>({});
  const [spawnedReinforcements, setSpawnedReinforcements] = useState<string[]>([]);
  const [activeVillageDialogue, setActiveVillageDialogue] = useState<{
    villageName: string;
    lines: readonly DialogueLine[];
    rewardText: string;
  } | null>(null);
  // Màn hình tổng thể & Bản lưu
  const [activeScreen, setActiveScreen] = useState<'none' | 'title' | 'book_select' | 'save_slots' | 'world_map'>('title');
  const [saveSlotsMode, setSaveSlotsMode] = useState<'load' | 'save'>('load');
  const syncState = () => {
    const state = turnManager.getState();
    setTurnState({ ...state });
    // PLAN item 133: TurnManager never mutates unit objects (clone-on-write);
    // adopt its current unit objects so extendedUnits shows moved/acted state.
    setExtendedUnits((prev) => adoptTurnUnits(prev, state.units));
  };
  const [isMuted, setIsMuted] = useState(soundManager.isMuted);
  const handleToggleMute = () => {
    const next = soundManager.toggleMute();
    setIsMuted(next);
  };
  // PLAN item 128: master volume slider (0 = muted).
  const [volume, setVolume] = useState(soundManager.isMuted ? 0 : soundManager.sfxVolume);
  const handleVolume = (next: number) => {
    setVolume(next);
    soundManager.sfxVolume = next;
    soundManager.bgmVolume = next * 0.6;
    soundManager.isMuted = next <= 0;
    setIsMuted(next <= 0);
  };

  return {
    currentChapterId, setCurrentChapterId, currentChapter, mapData, currentDialogues,
    chapterObjective, lordName, extendedUnits, setExtendedUnits, reserveUnits, setReserveUnits,
    turnManager, turnState, setTurnState, showStoryIntro, setShowStoryIntro,
    showPreparation, setShowPreparation, chapterOutcome, setChapterOutcome, statusNotice,
    setStatusNotice, noticeTimerRef, showNotice, pendingMovePos, setPendingMovePos, plannedPath,
    setPlannedPath, moveCommitted, setMoveCommitted, moveOrigin, setMoveOrigin, activeMovingUnit,
    setActiveMovingUnit, animCleanupRef, hoveredTile, setHoveredTile, pinnedUnitId, setPinnedUnitId,
    hoveredUnitSummary, setHoveredUnitSummary, isHoveringSummaryRef, summaryGraceTimerRef,
    inspectedTile, setInspectedTile, selectedTarget, setSelectedTarget, combatForecast,
    setCombatForecast, attackTargeting, setAttackTargeting, tradeTargeting, setTradeTargeting,
    weaponPickerOpen, setWeaponPickerOpen, pendingOverflows, setPendingOverflows, rewardPopups,
    setRewardPopups, tradeState, setTradeState, tradeChangedRef, storageChangedRef, shopChangedRef,
    selectedEnemyPos, setSelectedEnemyPos, convoy, setConvoy, storageOpen, setStorageOpen, shopOpen,
    setShopOpen, arenaOpen, setArenaOpen, arenaTier, setArenaTier, arenaOpponent, setArenaOpponent,
    arenaOutcome, setArenaOutcome, prepConvoyUnitId, setPrepConvoyUnitId, prepTrade, setPrepTrade,
    staffTargeting, setStaffTargeting, warpTargeting, setWarpTargeting, repairTargeting, setRepairTargeting, difficulty, setDifficulty, casualMode, setCasualMode,
    autoEndTurn, setAutoEndTurnState, showDangerArea, setShowDangerArea, combatLog, setCombatLog, popupQueue, setPopupQueue,
    waitForBattleAnimation, popupIdRef, isProcessingAI, setIsProcessingAI, gold, setGold, villageStates,
    setVillageStates, chestStates, setChestStates, doorStates, setDoorStates, spawnedReinforcements,
    setSpawnedReinforcements, activeVillageDialogue, setActiveVillageDialogue, activeScreen,
    setActiveScreen, saveSlotsMode, setSaveSlotsMode, syncState, isMuted, setIsMuted,
    handleToggleMute, volume, setVolume, handleVolume,
  };
}
