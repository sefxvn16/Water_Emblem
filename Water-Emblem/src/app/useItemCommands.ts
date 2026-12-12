import { defaultRNG } from '../core/combat/rng';
import { ExtendedUnitState } from '../core/data/chapterData';
import { reclassUnit } from '../core/class/classRules';
import { soundManager } from '../audio/soundManager';
import { tradeMove, tradeSwap } from '../core/data/trade';
import { depositToConvoy, withdrawFromConvoy } from '../core/data/convoy';
import { generateArenaOpponent, runArenaFight, type ArenaTier } from '../core/combat/arena';
import { buyItem, sellItem } from '../core/data/shop';
import { ITEM_BY_ID } from './constants';
import type { GameStateApi, ChapterLoadingApi, BoardDerivedApi, ActionCoreApi, TileInputApi, UnitCommandsApi } from './types';

// PLAN item 57: part of the battle screen state and handlers, moved out of App.tsx unchanged.
export function useItemCommands(g: GameStateApi & ChapterLoadingApi & BoardDerivedApi & ActionCoreApi & TileInputApi & UnitCommandsApi) {
  const {
    arenaOpponent, arenaOutcome, arenaTier, convoy, endUnitTurn, executeWithMove, extendedUnits,
    gold, prepConvoyUnitId, reserveUnits, selectedExtUnit, setArenaOpen, setArenaOpponent,
    setArenaOutcome, setArenaTier, setCombatLog, setConvoy, setExtendedUnits, setGold,
    setReserveUnits, setShopOpen, setStorageOpen, setTradeState, setTradeTargeting, shopChangedRef,
    showNotice, storageChangedRef, syncState, tradeChangedRef, tradePartners, tradeState,
    turnManager,
  } = g;

  const handleDeposit = (index: number) => {
    if (!selectedExtUnit) return;
    const result = depositToConvoy(extendedUnits, convoy, selectedExtUnit.unit.id, index, ITEM_BY_ID);
    if (result) {
      storageChangedRef.current = true;
      setExtendedUnits(result.units);
      setConvoy(result.convoy);
    }
  };
  const handleWithdraw = (index: number) => {
    if (!selectedExtUnit) return;
    const result = withdrawFromConvoy(extendedUnits, convoy, selectedExtUnit.unit.id, index, ITEM_BY_ID);
    if (result) {
      storageChangedRef.current = true;
      setExtendedUnits(result.units);
      setConvoy(result.convoy);
    }
  };
  // PLAN item 165: only commit Storage action (locking destination) if an item actually changed hands.
  const handleStorageClose = () => {
    if (selectedExtUnit && storageChangedRef.current) {
      const next = extendedUnits.map((entry) =>
        entry.unit.id === selectedExtUnit.unit.id
          ? { ...entry, unit: { ...entry.unit, hasStored: true } }
          : entry);
      setExtendedUnits(next);
      turnManager.replaceUnits(next.map((entry) => entry.unit));
    }
    setStorageOpen(false);
    syncState();
  };
  const handleBuy = (itemId: string) => {
    if (!selectedExtUnit) return;
    const result = buyItem(extendedUnits, convoy, gold, selectedExtUnit.unit.id, itemId, ITEM_BY_ID);
    if (result) {
      shopChangedRef.current = true;
      soundManager.playSfx('item_get');
      setExtendedUnits(result.units);
      setConvoy(result.convoy);
      setGold(result.gold);
    }
  };
  const handleSell = (index: number) => {
    if (!selectedExtUnit) return;
    const result = sellItem(extendedUnits, gold, selectedExtUnit.unit.id, index, ITEM_BY_ID);
    if (result) {
      shopChangedRef.current = true;
      soundManager.playSfx('item_get');
      setExtendedUnits(result.units);
      setGold(result.gold);
    }
  };
  // PLAN item 165: closing the shop without buying/selling returns to action menu; only ends turn if transaction occurred.
  const handleShopClose = () => {
    setShopOpen(false);
    if (shopChangedRef.current) {
      executeWithMove(() => {
        endUnitTurn();
        syncState();
      });
    }
  };
  // PLAN item 93/165: arena — wager, fight gladiator; leaving without fighting does NOT consume turn.
  const handleArenaTier = (tier: ArenaTier) => {
    if (!selectedExtUnit || gold < tier.wager) return;
    const opponent = generateArenaOpponent(selectedExtUnit, tier, ITEM_BY_ID, defaultRNG);
    if (!opponent) return;
    setArenaTier(tier);
    setArenaOpponent(opponent);
    setArenaOutcome(null);
  };
  const handleArenaFight = () => {
    if (!selectedExtUnit || !arenaTier || !arenaOpponent) return;
    const tier = arenaTier;
    const opponent = arenaOpponent;
    const unitId = selectedExtUnit.unit.id;
    executeWithMove((units) => {
      const entry = units.find((u) => u.unit.id === unitId);
      if (!entry) return;
      const outcome = runArenaFight(entry, opponent, defaultRNG, ITEM_BY_ID);
      setGold((prev) => prev - tier.wager + (outcome.won ? tier.wager * 2 : 0));
      const nextUnits = units.map((u) => (u.unit.id === unitId ? outcome.playerAfter : u));
      setExtendedUnits(nextUnits);
      turnManager.replaceUnits(nextUnits.map(({ unit }) => unit));
      setArenaOutcome(outcome);
      soundManager.playSfx(outcome.won ? 'item_get' : 'nodamage');
      setCombatLog((prev) => [
        outcome.won
          ? `🏟️ ${entry.unit.name} won the arena bout! +${tier.wager.toLocaleString()} G profit, +${outcome.expGained} EXP.`
          : `🏟️ ${entry.unit.name} lost the arena bout and the ${tier.wager.toLocaleString()} G wager (+${outcome.expGained} EXP).`,
        ...prev,
      ]);
      syncState();
    });
  };
  const handleArenaAgain = () => {
    setArenaTier(null);
    setArenaOpponent(null);
    setArenaOutcome(null);
  };
  const handleArenaLeave = () => {
    setArenaOpen(false);
    const didFight = arenaOutcome !== null;
    handleArenaAgain();
    if (didFight) {
      executeWithMove(() => {
        endUnitTurn();
        syncState();
      });
    }
  };
  const handlePrepDeposit = (index: number) => {
    if (!prepConvoyUnitId) return;
    const inDeployed = extendedUnits.some((u) => u.unit.id === prepConvoyUnitId);
    const source = inDeployed ? extendedUnits : reserveUnits;
    const result = depositToConvoy(source, convoy, prepConvoyUnitId, index, ITEM_BY_ID);
    if (result) {
      if (inDeployed) setExtendedUnits(result.units);
      else setReserveUnits(result.units);
      setConvoy(result.convoy);
    }
  };
  const handlePrepWithdraw = (index: number) => {
    if (!prepConvoyUnitId) return;
    const inDeployed = extendedUnits.some((u) => u.unit.id === prepConvoyUnitId);
    const source = inDeployed ? extendedUnits : reserveUnits;
    const result = withdrawFromConvoy(source, convoy, prepConvoyUnitId, index, ITEM_BY_ID);
    if (result) {
      if (inDeployed) setExtendedUnits(result.units);
      else setReserveUnits(result.units);
      setConvoy(result.convoy);
    }
  };
  const handleTrade = () => {
    if (tradePartners.length === 0) return;
    // PLAN item 132: one partner opens the trade screen directly; with
    // several, the player picks the partner on the map (FE style).
    if (tradePartners.length === 1) {
      tradeChangedRef.current = false;
      setTradeState({ partnerId: tradePartners[0]!.unit.id });
    } else {
      setTradeTargeting(true);
      showNotice('🔁 Trade: choose a partner on the map.');
    }
  };
  // PLAN item 116: trade between any two units in battle preparation.
  const applyPrepTrade = (fn: (units: ExtendedUnitState[]) => ExtendedUnitState[]) => {
    const deployedIds = new Set(extendedUnits.map((u) => u.unit.id));
    const next = fn([...extendedUnits, ...reserveUnits]);
    setExtendedUnits(next.filter((u) => deployedIds.has(u.unit.id)));
    setReserveUnits(next.filter((u) => !deployedIds.has(u.unit.id)));
  };
  const handlePrepReclass = (unitId: string, classId: string) => {
    const applyTo = (list: ExtendedUnitState[]) => list.map((entry) => {
      if (entry.unit.id !== unitId) return entry;
      return reclassUnit(entry, classId) ?? entry;
    });
    if (extendedUnits.some((u) => u.unit.id === unitId)) {
      const next = applyTo(extendedUnits);
      setExtendedUnits(next);
      turnManager.replaceUnits(next.map((u) => u.unit));
    } else {
      setReserveUnits(applyTo(reserveUnits));
    }
    soundManager.playSfx('accept');
  };
  const handleTradeSwap = (leftIndex: number, rightIndex: number) => {
    if (!selectedExtUnit || !tradeState?.partnerId) return;
    setExtendedUnits((prev) => {
      const next = tradeSwap(prev, selectedExtUnit.unit.id, tradeState.partnerId!, leftIndex, rightIndex, ITEM_BY_ID);
      if (next !== prev) tradeChangedRef.current = true;
      return next;
    });
  };
  const handleTradeMove = (fromSide: 'left' | 'right', index: number) => {
    if (!selectedExtUnit || !tradeState?.partnerId) return;
    const fromId = fromSide === 'left' ? selectedExtUnit.unit.id : tradeState.partnerId;
    const toId = fromSide === 'left' ? tradeState.partnerId : selectedExtUnit.unit.id;
    setExtendedUnits((prev) => {
      const next = tradeMove(prev, fromId, toId, index, ITEM_BY_ID);
      if (next !== prev) tradeChangedRef.current = true;
      return next;
    });
  };
  const handleTradeClose = () => {
    // PLAN item 160 (owner playtest 2026-11-20): closing Trade without
    // transferring anything is not an action — the unit may still cancel
    // its move, as in FE. Only a real transfer marks hasTraded.
    if (selectedExtUnit && tradeState?.partnerId && tradeChangedRef.current) {
      // PLAN item 87: one initiation per turn; movement ends on exit.
      const next = extendedUnits.map((entry) =>
        entry.unit.id === selectedExtUnit.unit.id
          ? { ...entry, unit: { ...entry.unit, hasTraded: true } }
          : entry);
      setExtendedUnits(next);
      turnManager.replaceUnits(next.map((entry) => entry.unit));
    }
    setTradeState(null);
    syncState();
  };

  return {
    handleDeposit, handleWithdraw, handleStorageClose, handleBuy, handleSell, handleShopClose,
    handleArenaTier, handleArenaFight, handleArenaAgain, handleArenaLeave, handlePrepDeposit,
    handlePrepWithdraw, handleTrade, applyPrepTrade, handlePrepReclass, handleTradeSwap,
    handleTradeMove, handleTradeClose,
  };
}
