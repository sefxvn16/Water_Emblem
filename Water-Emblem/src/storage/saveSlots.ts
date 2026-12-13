// The five save records of a player (PLAN item 218):
// - three battle files (slot1–3), saved by the player during any battle they have played;
// - two stage-clear saves written between stages: one written by the game right after a
//   stage is won, and one the player writes themselves from the stage-clear screen, so they
//   choose which stage clear to keep. Loading either opens that stage-clear screen.
export const BATTLE_SAVE_SLOTS = ['slot1', 'slot2', 'slot3'] as const;
export const CLEAR_AUTO_SLOT = 'clear_auto';
export const CLEAR_PICK_SLOT = 'clear_pick';
export const CLEAR_SAVE_SLOTS = [CLEAR_AUTO_SLOT, CLEAR_PICK_SLOT] as const;
export const ALL_SAVE_SLOTS = [...BATTLE_SAVE_SLOTS, ...CLEAR_SAVE_SLOTS] as const;

const LABELS: Record<string, string> = {
  slot1: 'File 1',
  slot2: 'File 2',
  slot3: 'File 3',
  [CLEAR_AUTO_SLOT]: 'Stage clear (auto)',
  [CLEAR_PICK_SLOT]: 'Stage clear (your pick)',
};

export const isClearSaveSlot = (slot: string): boolean => (CLEAR_SAVE_SLOTS as readonly string[]).includes(slot);
export const saveSlotLabel = (slot: string): string => LABELS[slot] ?? slot;
