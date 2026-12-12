// Sound files for each music track and sound effect (PLAN item 183). A content
// pack can point a track at another file; soundManager reads the files from here.

export const BGM_TRACK_IDS = ['preparation', 'player_phase', 'enemy_phase', 'battle', 'boss', 'victory', 'gameover'] as const;
export const SFX_TRACK_IDS = [
  'cursor', 'select', 'accept', 'cancel', 'invalid', 'sword', 'lance', 'axe', 'bow', 'crit', 'miss', 'damage',
  'nodamage', 'death', 'heal', 'levelup', 'step_foot', 'step_armor', 'step_horse', 'step_pegasus', 'player_phase',
  'enemy_phase', 'stage_clear', 'item_get',
] as const;

export type BgmTrackId = (typeof BGM_TRACK_IDS)[number];
export type SfxTrackId = (typeof SFX_TRACK_IDS)[number];

/** Path without extension of a shipped track: the game tries .ogg, then .mp3. */
export function shippedSoundBase(kind: 'bgm' | 'sfx', id: string): string {
  return `/audio/${kind}/${kind}_${id}`;
}

/**
 * File per track, keyed "bgm/battle" or "sfx/cursor". Starts as the shipped
 * .ogg file; the content pack may replace it with another path or a data URL.
 */
export const SOUND_FILES: Record<string, string> = Object.fromEntries([
  ...BGM_TRACK_IDS.map((id) => [`bgm/${id}`, `${shippedSoundBase('bgm', id)}.ogg`]),
  ...SFX_TRACK_IDS.map((id) => [`sfx/${id}`, `${shippedSoundBase('sfx', id)}.ogg`]),
]);

/** Files to hand to the player: the shipped .ogg and .mp3, or the one replacement file. */
export function soundSourceList(kind: 'bgm' | 'sfx', id: string): string[] {
  const base = shippedSoundBase(kind, id);
  const file = SOUND_FILES[`${kind}/${id}`];
  if (file === undefined || file === `${base}.ogg`) return [`${base}.ogg`, `${base}.mp3`];
  return [file];
}
