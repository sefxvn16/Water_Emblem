import type React from 'react';
import { getAttackWeapons, getUsableWeapons } from '../core/combat/equip';
import { Grid2D } from '../renderer/Grid2D';
import { canOpenChest, canOpenDoor } from '../core/chapter/events';
import { getClassDefinition, hasMasterSeal, PROMOTION_LEVEL } from '../core/class/classRules';
import { getSelfUseItems } from '../core/turn/playerActions';
import { BattleSettingsMenu, HUD_RADIUS, HUD_SIZE } from '../ui/BattleSettingsMenu';
import { CompactForecastWindow } from '../ui/CompactForecastWindow';
import { PhaseBanner } from '../ui/PhaseBanner';
import { ActionMenuWindow } from '../ui/ActionMenuWindow';
import { WeaponPickerWindow } from '../ui/WeaponPickerWindow';
import { ForecastWeaponRow } from '../ui/ForecastWeaponRow';
import { canTransform, TRANSFORM_MODE } from '../core/combat/transform';
import { setSkipPlayback } from '../renderer/movementAnimation';
import { getRepairableItems, getStaffTargets, getUsableStaves, isHealStaff, isRepairStaff, isWarpStaff } from '../core/combat/staff';
import { ITEM_BY_ID, HUD_CLEAR } from './constants';
import type { Game } from './types';

const hudIconButton: React.CSSProperties = {
  width: `${HUD_SIZE}px`, height: `${HUD_SIZE}px`, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: `${HUD_RADIUS}px`, backgroundColor: 'rgba(15,23,42,0.92)', border: '1px solid #60a5fa', color: '#fff',
  fontSize: '22px', lineHeight: 1, cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.5)', touchAction: 'manipulation',
};

// PLAN item 57: part of the battle screen markup, moved out of App.tsx unchanged.
export function BattleScreen({ g }: { readonly g: Game }) {
  const {
    activeMovingUnit, activeScreen, activeVillageDialogue, arenaOpen,
    attackTargeting, attackableTargets, autoEndTurn, showDangerArea, setShowDangerArea, setPopupQueue, boardView, canArena, canShop, canStorage,
    chapterObjective, chapterOutcome, combatForecast, currentChapter,
    currentChapterId, currentChestAtPendingPos, currentVillageAtPendingPos, danceTarget,
    doorAtPendingPos, extendedUnits, getUnitDisplay, gold, handleAttack, handleCancelMove,
    handleConfirmAttack, handleConfirmWait, handleDance, handleEndTurn, handleEquip, handleEscape,
    handleImitate, handleLoad, handleOpenChest, handleOpenDoor, handlePickWeapon, handlePromote,
    handleSave, handleSeize, handleStaff, handleTalk, handleTileClick, handleTileHover,
    handleToggleMounted, handleToggleMute, handleTrade, handleTransform, handleUseVulnerary,
    handleVisitVillage, handleVolume, imitateTarget, isMuted, isProcessingAI, loadChapter,
    moveCommitted, pendingMovePos, plannedPath, hoverPath, selectedExtUnit, selectedTarget,
    setActiveScreen, setArenaOpen, setAutoEndTurnState, setCombatForecast, setInspectedTile,
    setSaveSlotsMode, setSelectedTarget, setShopOpen, setStorageOpen,
    setWeaponPickerOpen, shopChangedRef, shopOpen, showPreparation, showStoryIntro, staffTargeting,
    storageChangedRef, storageOpen, talkTarget, tradePartners, tradeState, tradeTargeting,
    turnState, usableWeaponsForTarget, volume, warpTargeting, weaponPickerOpen,
    repairTargeting, setRepairTargeting, handleRepairPick,
  } = g;
  const repairTarget = repairTargeting
    ? extendedUnits.find((entry) => entry.unit.id === repairTargeting.targetId) ?? null : null;

  const mountLabel = selectedExtUnit && !pendingMovePos && !combatForecast && !activeMovingUnit
    && (selectedExtUnit.unit.mountedClassId || getClassDefinition(selectedExtUnit.unit.classId)?.mountKind)
    ? (selectedExtUnit.unit.mountedClassId ? 'Mount' : 'Dismount')
    : null;

  return (
    <>
{/* Map fills the whole viewport; this is the only scroll container */}
      <div style={{ position: 'fixed', inset: 0, overflow: 'auto', backgroundColor: '#111' }}>
          <div style={{ display: 'flex', width: 'max-content', minWidth: '100%', minHeight: '100%', boxSizing: 'border-box', padding: `${HUD_CLEAR}px ${HUD_CLEAR}px ${HUD_CLEAR}px 8px` }}>
            <Grid2D
              board={boardView}
              movementPath={moveCommitted ? null : plannedPath ?? hoverPath}
              pendingDestination={pendingMovePos}
              activeMovingUnit={activeMovingUnit}
              getUnitDisplay={getUnitDisplay}
              onTileClick={handleTileClick}
              onTileHover={handleTileHover}
              onTileInspect={(x, y) => setInspectedTile({ x, y })}
            />
          </div>
      </div>

      <BattleSettingsMenu
        forceCloseKey={[currentChapterId, showPreparation, showStoryIntro, activeVillageDialogue !== null, chapterOutcome, activeScreen].join('|')}
        chapterId={currentChapterId}
        chapterName={currentChapter.name}
        objectiveText={chapterObjective.description ?? ''}
        gold={gold}
        turnNumber={turnState.turnNumber}
        activePhase={turnState.activePhase}
        isMuted={isMuted}
        volume={volume}
        onVolume={handleVolume}
        onChapterChange={loadChapter}
        onTitle={() => setActiveScreen('title')}
        onWorldMap={() => setActiveScreen('world_map')}
        onSaveFiles={() => {
          setSaveSlotsMode('load');
          setActiveScreen('save_slots');
        }}
        onSave={() => handleSave()}
        onLoad={() => handleLoad()}
        autoEndTurn={autoEndTurn}
        onAutoEndTurn={setAutoEndTurnState}
        showDangerArea={showDangerArea}
        onShowDangerArea={setShowDangerArea}
        onToggleMute={handleToggleMute}
        leading={(
          <>
            {isProcessingAI && (
              // PLAN 224 (FE12 QoL): Skip plays the rest of the enemy phase instantly.
              <button
                data-testid="skip-enemy-phase"
                aria-label="Skip"
                title="Skip"
                onClick={() => {
                  setSkipPlayback(true);
                  setPopupQueue([]);
                }}
                style={hudIconButton}
              >
                ⏩
              </button>
            )}
            {mountLabel !== null && (
              // Owner 2026-12-14: Mount/Dismount is an icon left of the Settings gear.
              <button
                data-testid="action-mount"
                aria-label={mountLabel}
                title={mountLabel}
                onClick={handleToggleMounted}
                style={{ ...hudIconButton, backgroundColor: mountLabel === 'Dismount' ? '#eab308' : 'rgba(15,23,42,0.92)', borderColor: mountLabel === 'Dismount' ? '#fde047' : '#60a5fa' }}
              >
                🐴
              </button>
            )}
            {turnState.activePhase === 'player_phase' && combatForecast === null && (
              <button
                onClick={handleEndTurn}
                disabled={isProcessingAI || pendingMovePos !== null || combatForecast !== null || activeMovingUnit !== null}
                style={{
                  height: `${HUD_SIZE}px`, padding: '0 20px', backgroundColor: '#1d4ed8', border: '1px solid #60a5fa',
                  borderRadius: `${HUD_RADIUS}px`, color: '#fff', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                  opacity: (isProcessingAI || pendingMovePos !== null || combatForecast !== null || activeMovingUnit !== null) ? 0.5 : 1,
                }}
              >
                End Turn
              </button>
            )}
          </>
        )}
      />

      <PhaseBanner phase={turnState.activePhase} turnNumber={turnState.turnNumber} />

      {combatForecast && selectedExtUnit && selectedTarget && !activeMovingUnit && (
        <CompactForecastWindow
          forecast={combatForecast}
          attacker={selectedExtUnit}
          defender={selectedTarget}
          onConfirm={handleConfirmAttack}
          onCancel={() => {
            // PLAN item 219: weapons are switched in the row under the
            // forecast, so Cancel goes straight back to the command popup.
            setCombatForecast(null);
            setSelectedTarget(null);
          }}
        />
      )}

      {combatForecast && selectedExtUnit && selectedTarget && !activeMovingUnit && (
        <ForecastWeaponRow
          unit={selectedExtUnit.unit}
          weapons={usableWeaponsForTarget(selectedTarget)}
          selectedItemId={selectedExtUnit.weapon?.id ?? null}
          onPick={handlePickWeapon}
        />
      )}

      <ActionMenuWindow
        anchorTile={pendingMovePos ?? selectedExtUnit?.unit.position ?? null}
        mountLabel={null}
        actions={pendingMovePos && moveCommitted && !combatForecast && !attackTargeting && !tradeTargeting && !activeMovingUnit && !weaponPickerOpen && !tradeState && !storageOpen && !shopOpen && !arenaOpen && !staffTargeting && !warpTargeting && !repairTargeting ? {
          unitName: selectedExtUnit?.unit.name,
          canSeize: chapterObjective.type === 'seize' && selectedExtUnit?.unit.id === currentChapter.lordUnitId
            && pendingMovePos.x === chapterObjective.seizeTargetTile?.x
            && pendingMovePos.y === chapterObjective.seizeTargetTile?.y,
          talkTargetName: talkTarget?.unit.name ?? null,
          canUseVulnerary: Boolean(selectedExtUnit && getSelfUseItems(selectedExtUnit, ITEM_BY_ID).length > 0),
          healItems: selectedExtUnit
            ? getSelfUseItems(selectedExtUnit, ITEM_BY_ID).map((item) => ({ itemId: item.id, name: item.name })) : [],
          promotions: selectedExtUnit && selectedExtUnit.level >= PROMOTION_LEVEL && hasMasterSeal(selectedExtUnit)
            ? (getClassDefinition(selectedExtUnit.unit.classId)?.promotions ?? []).map((id) => ({ id, name: getClassDefinition(id)?.name ?? id })) : [],
          villageName: currentVillageAtPendingPos?.name ?? null,
          hasAttackTargets: attackableTargets.length > 0,
          targetPositions: attackableTargets.map((t) => t.unit.position),
          equipOptions: selectedExtUnit
            ? getUsableWeapons(selectedExtUnit, ITEM_BY_ID)
              .filter((weapon) => !weapon.equipped)
              .map((weapon) => ({ itemId: weapon.itemId, name: weapon.definition.name }))
            : [],
          canTrade: tradePartners.length > 0,
          canCancelMove: !selectedExtUnit?.unit.hasTraded && !selectedExtUnit?.unit.hasStored,
          canStorage,
          canShop,
          canOpenChest: Boolean(selectedExtUnit && currentChestAtPendingPos && canOpenChest(selectedExtUnit, currentChapter)),
          canOpenDoor: Boolean(selectedExtUnit && doorAtPendingPos && canOpenDoor(selectedExtUnit)),
          canArena,
          canEscape: chapterObjective.type === 'escape' && Boolean(pendingMovePos
            && (chapterObjective.escapeTiles ?? []).some((t) => t.x === pendingMovePos.x && t.y === pendingMovePos.y)),
          canTransform: TRANSFORM_MODE !== 'stone' && Boolean(selectedExtUnit && canTransform(selectedExtUnit)),
          danceTargetName: danceTarget?.unit.name ?? null,
          imitateTargetName: imitateTarget?.unit.name ?? null,
          staffOptions: selectedExtUnit
            ? getUsableStaves(selectedExtUnit, ITEM_BY_ID)
              .filter((staff) => (isHealStaff(staff) || isWarpStaff(staff) || isRepairStaff(staff))
                && getStaffTargets(extendedUnits, selectedExtUnit, staff, pendingMovePos).length > 0)
              .map((staff) => ({ itemId: staff.id, name: staff.name }))
            : [],
        } : null}
        onToggleMount={handleToggleMounted}
        onAttack={handleAttack}
        onEquip={handleEquip}
        onTrade={handleTrade}
        onStorage={() => {
          storageChangedRef.current = false;
          setStorageOpen(true);
        }}
        onShop={() => {
          shopChangedRef.current = false;
          setShopOpen(true);
        }}
        onOpenChest={handleOpenChest}
        onOpenDoor={handleOpenDoor}
        onArena={() => setArenaOpen(true)}
        onStaff={handleStaff}
        onSeize={handleSeize}
        onEscape={handleEscape}
        onTransform={handleTransform}
        onDance={handleDance}
        onImitate={handleImitate}
        onTalk={handleTalk}
        onUseVulnerary={handleUseVulnerary}
        onPromote={handlePromote}
        onVisitVillage={handleVisitVillage}
        onWait={handleConfirmWait}
        onCancelMove={handleCancelMove}
      />

      {repairTarget && pendingMovePos && (
        <WeaponPickerWindow
          anchorTile={repairTarget.unit.position}
          unit={repairTarget.unit}
          weapons={getRepairableItems(repairTarget, ITEM_BY_ID).map(({ index, definition, uses }) => ({
            itemId: definition.id, definition, uses, equipped: false, pickId: String(index),
          }))}
          onPick={handleRepairPick}
          onCancel={() => setRepairTargeting(null)}
        />
      )}
      {weaponPickerOpen && selectedExtUnit && pendingMovePos && (
        <WeaponPickerWindow
          anchorTile={pendingMovePos}
          unit={selectedExtUnit.unit}
          weapons={selectedTarget ? usableWeaponsForTarget(selectedTarget) : getAttackWeapons(selectedExtUnit, ITEM_BY_ID)}
          onPick={handlePickWeapon}
          onCancel={() => { setWeaponPickerOpen(false); setSelectedTarget(null); }}
        />
      )}
    </>
  );
}
