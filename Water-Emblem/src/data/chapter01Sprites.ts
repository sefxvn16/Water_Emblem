import spriteUrlsByUnitId from '../../data/chapters/chapter_01_sprites.json' with { type: 'json' };

/** Chapter data maps each concrete unit ID to its FE3 display sprite. */
export function chapter01Sprite(unitId: string): string | undefined {
  return Object.entries(spriteUrlsByUnitId).find(([id]) => id === unitId)?.[1];
}
