import { defaultRNG } from '../core/combat/rng';
import { saveGameState, buildNewGameSnapshot } from '../storage/saveLoad';
import { TitleScreen } from '../ui/TitleScreen';
import { BookSelectModal } from '../ui/BookSelectModal';
import { SaveSlotsModal } from '../ui/SaveSlotsModal';
import { WorldMapModal } from '../ui/WorldMapModal';
import { DialogueBox } from '../ui/DialogueBox';
import { BattlePreparationModal } from '../ui/BattlePreparationModal';
import type { Game } from './types';
import { UI_TEXTS } from '../content/uiTexts';

// PLAN item 57: part of the battle screen markup, moved out of App.tsx unchanged.
export function StoryScreens({ g }: { readonly g: Game }) {
  const {
    activeScreen, activeVillageDialogue, applyLoadedSnapshot, chapterObjective, chapterOutcome,
    currentChapter, currentChapterId, currentDialogues, difficulty, casualMode, setCasualMode, extendedUnits, handleLoad,
    handlePrepReclass, handleRestartChapter, handleSave, handleSaveStageClear, handleToggleMute, isMuted, loadChapter,
    lordName, reclassAvailable, reserveUnits, saveSlotsMode, setActiveScreen,
    setActiveVillageDialogue, setDifficulty, setPrepConvoyUnitId, setPrepTrade, setSaveSlotsMode,
    setShowPreparation, setShowStoryIntro, showNotice, showPreparation, showStoryIntro,
    toggleDeployment,
  } = g;

  return (
    <>
{showPreparation && (
        <BattlePreparationModal
          chapterName={currentChapter.name}
          lordName={lordName}
          lordUnitId={currentChapter.lordUnitId}
          units={[...extendedUnits, ...reserveUnits].filter(({ unit }) => unit.faction === 'player')}
          deployedIds={new Set(extendedUnits.map(({ unit }) => unit.id))}
          deployedCount={extendedUnits.filter(({ unit }) => unit.faction === 'player' && !unit.isDead).length}
          deploymentLimit={currentChapter.units.filter(({ unit }) => unit.faction === 'player').length}
          onToggle={toggleDeployment}
          onStart={() => setShowPreparation(false)}
          onOpenConvoy={(unitId) => setPrepConvoyUnitId(unitId)}
          onTrade={(unitId) => setPrepTrade({ unitId, partnerId: null })}
          reclassAvailable={reclassAvailable}
          onReclass={handlePrepReclass}
        />
      )}

      {/* Opening Story Dialogue Cutscene Modal (Fire Emblem Visual Novel Style) */}
      {showStoryIntro && !showPreparation && activeScreen === 'none' && (
        <DialogueBox
          dialogues={currentDialogues.opening}
          title={`📜 ${currentChapter.name}`}
          themeColor="blue"
          actionButtonText="⚔️ Start Battle"
          summaryBox={
            <div style={{ backgroundColor: '#1e293b', padding: '10px 14px', borderRadius: '8px', borderLeft: '4px solid #f59e0b', fontSize: '13px' }}>
              <strong style={{ color: '#fbbf24' }}>Victory Objective:</strong> {chapterObjective.description}.
              <br />
              <span style={{ color: '#ef4444' }}>Defeat if {lordName} falls in battle.</span>
            </div>
          }
          onConfirm={() => setShowStoryIntro(false)}
          onSkip={() => setShowStoryIntro(false)}
        />
      )}

      {/* Village Dialogue Modal (Fire Emblem Visual Novel Style) */}
      {activeVillageDialogue && (
        <DialogueBox
          dialogues={activeVillageDialogue.lines}
          title={`🏡 ${activeVillageDialogue.villageName.toUpperCase()}`}
          themeColor="amber"
          actionButtonText="Continue ➔"
          summaryBox={
            <div style={{ padding: '10px 14px', backgroundColor: '#451a03', border: '1px solid #d97706', borderRadius: '8px', color: '#fef08a', fontSize: '14px', fontWeight: 'bold', textAlign: 'center' }}>
              🎁 {activeVillageDialogue.rewardText}
            </div>
          }
          onConfirm={() => setActiveVillageDialogue(null)}
          onSkip={() => setActiveVillageDialogue(null)}
        />
      )}

      {/* Victory Modal with Ending Story Cutscene (Fire Emblem Visual Novel Style) */}
      {chapterOutcome === 'victory' && (
        <DialogueBox
          dialogues={currentDialogues.ending}
          title="🏆 STAGE CLEAR!"
          themeColor="green"
          summaryBox={
            // PLAN item 218: this win is already in the automatic stage-clear save; the player
            // may also keep it in their own stage-clear save, which later wins do not replace.
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => { void handleSaveStageClear(); }}
                style={{ padding: '8px 16px', backgroundColor: '#166534', border: '1px solid #22c55e', borderRadius: '6px', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}
              >
                💾 Keep this stage clear
              </button>
            </div>
          }
          actionButtonText={
            currentChapterId === 'chapter_01'
              ? '⚔️ Advance to Chapter 2: The Pirates of Galder ➔'
              : currentChapterId === 'chapter_02'
              ? '⚔️ Advance to Chapter 3: The Devil Mountain ➔'
              : '🔄 Continue / Restart Chapter ➔'
          }
          onConfirm={() => {
            if (currentChapterId === 'chapter_01') {
              loadChapter('chapter_02', [...extendedUnits, ...reserveUnits]);
            } else if (currentChapterId === 'chapter_02') {
              loadChapter('chapter_03', [...extendedUnits, ...reserveUnits]);
            } else {
              handleRestartChapter();
            }
          }}
        />
      )}

      {/* Defeat Modal */}
      {chapterOutcome === 'defeat' && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', display: 'flex', overflowY: 'auto', padding: '8px', boxSizing: 'border-box', zIndex: 1000 }}>
          <div style={{ margin: 'auto', backgroundColor: '#7f1d1d', border: '2px solid #ef4444', borderRadius: '12px', padding: '28px', maxWidth: '460px', textAlign: 'center', boxShadow: '0 8px 30px rgba(0,0,0,0.8)' }}>
            <h2 style={{ margin: '0 0 10px 0', color: '#fca5a5', fontSize: '24px' }}>💀 GAME OVER</h2>
            <p style={{ fontSize: '15px', lineHeight: '1.6', color: '#fee2e2', marginBottom: '20px' }}>
              {UI_TEXTS.game_over_line1}<br />{UI_TEXTS.game_over_line2}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button onClick={() => handleLoad()} style={{ padding: '10px 20px', backgroundColor: '#3b82f6', border: 'none', borderRadius: '6px', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>
                📂 Load Last Save
              </button>
              <button onClick={handleRestartChapter} style={{ padding: '10px 20px', backgroundColor: '#475569', border: 'none', borderRadius: '6px', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>
                🔄 Restart Chapter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {activeScreen === 'title' && (
        <TitleScreen
          onStartNewGame={() => setActiveScreen('book_select')}
          onOpenSaveSlots={() => {
            setSaveSlotsMode('load');
            setActiveScreen('save_slots');
          }}
          onOpenWorldMap={() => setActiveScreen('world_map')}
          onContinueGame={() => setActiveScreen('none')}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
          casualMode={casualMode}
          onCasualModeChange={setCasualMode}
        />
      )}

      {/* Book Select Modal */}
      {activeScreen === 'book_select' && (
        <BookSelectModal
          onSelectBook={(bookId) => {
            if (bookId === 'book1') {
              loadChapter('chapter_01');
              setActiveScreen('world_map');
            } else {
              alert('Book 2: The Mystery of the Emblem (Hardin Chronicles) is currently in development!');
            }
          }}
          onClose={() => setActiveScreen('none')}
        />
      )}

      {/* Save Slots Modal */}
      {activeScreen === 'save_slots' && (
        <SaveSlotsModal
          mode={saveSlotsMode}
          onSelectLoad={(data) => {
            applyLoadedSnapshot(data);
            setActiveScreen('none');
          }}
          onConfirmSave={async (slotId) => {
            await handleSave(slotId);
            setActiveScreen('none');
          }}
          onNewGameAtSlot={async (slotId) => {
            loadChapter('chapter_01');
            const snapshot = buildNewGameSnapshot('chapter_01', defaultRNG.getSeed());
            if (!snapshot) {
              showNotice('Failed to start a new game.');
            } else {
              const ok = await saveGameState(snapshot, slotId);
              if (ok) {
                showNotice(`✓ New game started and saved to ${slotId.toUpperCase()}!`);
              } else {
                showNotice('Failed to save the new game.');
              }
            }
            setActiveScreen('world_map');
          }}
          onClose={() => setActiveScreen('none')}
        />
      )}

      {/* World Map Modal */}
      {activeScreen === 'world_map' && (
        <WorldMapModal
          currentChapterId={currentChapterId}
          onSelectChapter={(chapterId) => {
            loadChapter(chapterId);
            setActiveScreen('none');
          }}
          onDeployBattle={() => setActiveScreen('none')}
          onClose={() => setActiveScreen('none')}
        />
      )}
    </>
  );
}
