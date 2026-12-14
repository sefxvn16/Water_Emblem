import { OverflowWindow } from '../ui/OverflowWindow';
import { RewardPopup } from '../ui/RewardPopup';
import { slotKind, hasRoomFor } from '../core/data/inventory';
import { TradeWindow } from '../ui/TradeWindow';
import { tradeMove, tradeSwap } from '../core/data/trade';
import { ConvoyWindow } from '../ui/ConvoyWindow';
import { CONVOY_SLOTS } from '../core/data/convoy';
import { ShopWindow } from '../ui/ShopWindow';
import { ArenaWindow } from '../ui/ArenaWindow';
import { getShopStock, sellValue } from '../core/data/shop';
import { UnitInspectorWindow } from '../ui/UnitInspectorWindow';
import { UnitHoverWindow } from '../ui/UnitHoverWindow';
import { TerrainInfoWindow } from '../ui/TerrainInfoWindow';
import { CombatResultPopup } from '../ui/CombatResultPopup';
import { BattleAnimationScreen } from '../ui/BattleAnimationScreen';
import { ITEM_BY_ID } from './constants';
import type { Game } from './types';

// PLAN item 57: part of the battle screen markup, moved out of App.tsx unchanged.
export function BattleWindows({ g }: { readonly g: Game }) {
  const {
    currentChapterId,
    activeSummaryTile, activeSummaryUnit, activeVillageDialogue, applyPrepTrade, arenaOpen, arenaOpponent, arenaOutcome,
    arenaTier, combatForecast, convoy, convoyRows, extendedUnits, gold, handleArenaAgain,
    handleArenaFight, handleArenaLeave, handleArenaTier, handleBuy, handleDeposit,
    handlePrepDeposit, handlePrepWithdraw, handleSell, handleShopClose, handleStorageClose,
    handleTradeClose, handleTradeMove, handleTradeSwap, handleWithdraw, hoveredTerrainId,
    hoveredTile, inspectedTile, inspectedUnit, isHoveringSummaryRef, mapData, moveCommitted,
    pendingMovePos, pendingOverflows, popupQueue, prepConvoyUnitId, prepTrade, reserveUnits,
    resolvePendingOverflow, rewardPopups, selectedExtUnit, setHoveredUnitSummary, setInspectedTile,
    setPopupQueue, setPrepConvoyUnitId, setPrepTrade, setRewardPopups, setTradeState, shopOpen,
    statusNotice, storageOpen, summaryGraceTimerRef, tradeChangedRef, tradePartners, tradeSide,
    tradeState,
  } = g;

  return (
    <>
{pendingOverflows[0] && (() => {
        const pending = pendingOverflows[0];
        const entry = extendedUnits.find((u) => u.unit.id === pending.unitId);
        const newDef = ITEM_BY_ID.get(pending.itemId);
        if (!entry || !newDef) return null;
        const kind = slotKind(newDef);
        const choices = entry.inventory.flatMap((item) => {
          const def = ITEM_BY_ID.get(item.itemId);
          return def && slotKind(def) === kind
            ? [{ itemId: item.itemId, name: def.name, uses: item.uses, maxUses: def.maxUses, type: def.type }]
            : [];
        });
        return (
          <OverflowWindow
            unitName={entry.unit.name}
            newItemName={pending.itemName}
            choices={choices}
            onDiscard={(itemId) => resolvePendingOverflow(itemId)}
            onDiscardNew={() => resolvePendingOverflow(null)}
            onSendToConvoy={convoy.length < CONVOY_SLOTS ? () => resolvePendingOverflow('convoy') : undefined}
          />
        );
      })()}

      {/* PLAN item 131: centered reward popup (item icon / recruit avatar).
          PLAN item 236: waits until the village text has run out or been skipped. */}
      {rewardPopups.length > 0 && !activeVillageDialogue && (
        <RewardPopup
          data={rewardPopups[0]!}
          onClose={() => setRewardPopups((prev) => prev.slice(1))}
        />
      )}

      {tradeState && selectedExtUnit && pendingMovePos && (() => {
        const partner = tradeState.partnerId
          ? extendedUnits.find((u) => u.unit.id === tradeState.partnerId)
          : undefined;
        return (
          <TradeWindow
            left={tradeSide(selectedExtUnit)}
            right={partner ? tradeSide(partner) : null}
            partnerChoices={tradePartners.map((p) => ({ unitId: p.unit.id, unitName: p.unit.name, avatarUrl: p.avatarUrl }))}
            onPickPartner={(unitId) => { tradeChangedRef.current = false; setTradeState({ partnerId: unitId }); }}
            onSwap={handleTradeSwap}
            onMove={handleTradeMove}
            onClose={handleTradeClose}
          />
        );
      })()}

      {storageOpen && selectedExtUnit && (
        <ConvoyWindow
          unitName={selectedExtUnit.unit.name}
          unitAvatarUrl={selectedExtUnit.avatarUrl}
          unitItems={tradeSide(selectedExtUnit).items}
          convoyItems={convoyRows}
          convoyCount={convoy.length}
          convoyCapacity={CONVOY_SLOTS}
          onDeposit={handleDeposit}
          onWithdraw={handleWithdraw}
          onClose={handleStorageClose}
        />
      )}

      {shopOpen && selectedExtUnit && (
        <ShopWindow
          unitName={selectedExtUnit.unit.name}
          gold={gold}
          stock={getShopStock(ITEM_BY_ID).map((def) => ({
            itemId: def.id,
            name: def.name,
            type: def.type,
            price: def.price ?? 0,
            maxUses: def.maxUses,
            canBuy: gold >= (def.price ?? 0)
              && (hasRoomFor(selectedExtUnit, def.id, ITEM_BY_ID) || convoy.length < CONVOY_SLOTS),
          }))}
          sellItems={selectedExtUnit.inventory.flatMap((item) => {
            const def = ITEM_BY_ID.get(item.itemId);
            return def ? [{
              itemId: item.itemId,
              name: def.name,
              type: def.type,
              uses: item.uses,
              maxUses: def.maxUses,
              equipped: selectedExtUnit.weapon?.id === item.itemId,
              sellValue: sellValue(def, item.uses),
            }] : [];
          })}
          onBuy={handleBuy}
          onSell={handleSell}
          onClose={handleShopClose}
        />
      )}

      {arenaOpen && selectedExtUnit && (
        <ArenaWindow
          unitName={selectedExtUnit.unit.name}
          gold={gold}
          tier={arenaTier}
          opponent={arenaOpponent}
          outcome={arenaOutcome}
          onSelectTier={handleArenaTier}
          onFight={handleArenaFight}
          onFightAgain={handleArenaAgain}
          onLeave={handleArenaLeave}
        />
      )}

      {prepConvoyUnitId && (() => {
        const entry = [...extendedUnits, ...reserveUnits].find((u) => u.unit.id === prepConvoyUnitId);
        if (!entry) return null;
        return (
          <ConvoyWindow
            unitName={entry.unit.name}
            unitAvatarUrl={entry.avatarUrl}
            unitItems={tradeSide(entry).items}
            convoyItems={convoyRows}
            convoyCount={convoy.length}
            convoyCapacity={CONVOY_SLOTS}
            onDeposit={handlePrepDeposit}
            onWithdraw={handlePrepWithdraw}
            onClose={() => setPrepConvoyUnitId(null)}
          />
        );
      })()}

      {prepTrade && (() => {
        const all = [...extendedUnits, ...reserveUnits];
        const left = all.find((u) => u.unit.id === prepTrade.unitId);
        if (!left) return null;
        const partner = prepTrade.partnerId ? all.find((u) => u.unit.id === prepTrade.partnerId) : undefined;
        const partners = all.filter((u) => u.unit.faction === 'player' && !u.unit.isDead && u.unit.id !== left.unit.id);
        return (
          <TradeWindow
            left={tradeSide(left)}
            right={partner ? tradeSide(partner) : null}
            partnerChoices={partners.map((p) => ({ unitId: p.unit.id, unitName: p.unit.name, avatarUrl: p.avatarUrl }))}
            onPickPartner={(unitId) => setPrepTrade({ unitId: left.unit.id, partnerId: unitId })}
            onSwap={(leftIndex, rightIndex) => {
              if (prepTrade.partnerId) applyPrepTrade((units) => tradeSwap(units, left.unit.id, prepTrade.partnerId!, leftIndex, rightIndex, ITEM_BY_ID));
            }}
            onMove={(fromSide, index) => {
              if (!prepTrade.partnerId) return;
              const fromId = fromSide === 'left' ? left.unit.id : prepTrade.partnerId;
              const toId = fromSide === 'left' ? prepTrade.partnerId : left.unit.id;
              applyPrepTrade((units) => tradeMove(units, fromId, toId, index, ITEM_BY_ID));
            }}
            onClose={() => setPrepTrade(null)}
          />
        );
      })()}

      {currentChapterId === 'chapter_01' ? (
        <BattleAnimationScreen entry={popupQueue[0] ?? null} onSkip={() => setPopupQueue((queue) => queue.slice(1))} />
      ) : (
        <CombatResultPopup entry={popupQueue[0] ?? null} onDismiss={() => setPopupQueue((queue) => queue.slice(1))} />
      )}
      {activeSummaryUnit && activeSummaryTile && !combatForecast && !inspectedUnit && (
        <UnitHoverWindow
          unit={activeSummaryUnit}
          tile={activeSummaryTile}
          hasActionBar={Boolean(pendingMovePos && moveCommitted)}
          terrainId={mapData.grid[activeSummaryTile.y]?.[activeSummaryTile.x]}
          cursorTile={hoveredTile}
          onMouseEnter={() => {
            isHoveringSummaryRef.current = true;
            if (summaryGraceTimerRef.current) {
              clearTimeout(summaryGraceTimerRef.current);
              summaryGraceTimerRef.current = null;
            }
          }}
          onMouseLeave={() => {
            isHoveringSummaryRef.current = false;
            summaryGraceTimerRef.current = window.setTimeout(() => {
              summaryGraceTimerRef.current = null;
              if (!isHoveringSummaryRef.current) setHoveredUnitSummary(null);
            }, 300);
          }}
        />
      )}
      {!activeSummaryUnit && hoveredTile && hoveredTerrainId && !combatForecast && !inspectedUnit && (
        <TerrainInfoWindow terrainId={hoveredTerrainId} tile={hoveredTile} />
      )}
      {inspectedUnit && inspectedTile && (
        <UnitInspectorWindow
          unit={inspectedUnit}
          allUnits={extendedUnits}
          terrainId={mapData.grid[inspectedTile.y]?.[inspectedTile.x] ?? 'plains'}
          tile={inspectedTile}
          onClose={() => setInspectedTile(null)}
        />
      )}

      {/* Status Notification Toast */}
      {statusNotice && (
        <div style={{ position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: '#2e7d32', color: '#fff', padding: '12px 20px', borderRadius: '6px', fontWeight: 'bold', boxShadow: '0 4px 12px rgba(0,0,0,0.4)', zIndex: 9999 }}>
          {statusNotice}
        </div>
      )}
    </>
  );
}
