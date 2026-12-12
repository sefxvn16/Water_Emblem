import charactersJson from '../../../data/characters.json' with { type: 'json' };
import itemsJson from '../../../data/items.json' with { type: 'json' };
import terrainsJson from '../../../data/terrains.json' with { type: 'json' };
import type { StageDraft } from '../../core/data/stageEditing';

/** Lists the editor offers, read from the game's own data files (PLAN item 180). */
export interface CharacterOption { readonly id: string; readonly name: string; readonly classId: string; readonly startingWeapons: readonly string[]; readonly own: boolean }

export const TERRAIN_OPTIONS: readonly { readonly id: string; readonly label: string }[] =
  (terrainsJson.terrains as { id: string; name: string; nameVi?: string }[]).map((t) => ({ id: t.id, label: t.nameVi ?? t.name }));

export const WEAPON_OPTIONS: readonly { readonly id: string; readonly label: string }[] =
  (itemsJson.items as { id: string; name: string; nameVi?: string }[]).map((i) => ({ id: i.id, label: i.nameVi ?? i.name }));

export const AI_ROLE_OPTIONS = ['stationary', 'pursue', 'patrol', 'retreat', 'thief', 'flee', 'pillage'] as const;

/** Stage-only characters first (marked), then the shared catalog. */
export function characterOptions(draft: StageDraft): CharacterOption[] {
  const toOption = (row: Record<string, unknown>, own: boolean): CharacterOption => ({
    id: String(row.id),
    name: String(row.nameVi ?? row.name ?? row.id),
    classId: String(row.classId ?? ''),
    startingWeapons: Array.isArray(row.startingWeapons) ? row.startingWeapons.map(String) : [],
    own,
  });
  return [
    ...(draft.characters ?? []).map((row) => toOption(row, true)),
    ...(charactersJson.characters as Record<string, unknown>[]).map((row) => toOption(row, false)),
  ];
}

/** Flat colour per terrain for the editor grid; unknown terrain shows grey. */
export const TERRAIN_COLORS: Readonly<Record<string, string>> = {
  plains: '#86c56b', road: '#d6c08d', bridge: '#a0743f', rubble: '#9c9486', forest: '#2f7d32', mountain: '#8d6e63',
  sand: '#e6d39a', river: '#4a90d9', sea: '#1f5fa8', peak: '#5d4037', cliff: '#4e4038', wall: '#555555',
  gate: '#b8860b', castle: '#c9a227', fort: '#a1887f', village: '#e57373', house: '#d98880', shop: '#f0b27a',
  chest: '#f4d03f', door: '#6d4c41', arena: '#bb8fce', ballista: '#7f8c8d',
};

/** Saves text as a file download in the browser. */
export function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
