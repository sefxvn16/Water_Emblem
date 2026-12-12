import { describe, expect, it } from 'vitest';
import { TERRAIN_COLORS } from '../../src/renderer/terrainStyle2d';
import { TEXTURED_TERRAINS, terrainTexture } from '../../src/renderer/terrainTexture';

// PLAN item 212: tiles are drawn with code-made textures, not symbols.
describe('terrain textures', () => {
  it('every 2D terrain has its own code-drawn texture', () => {
    for (const id of Object.keys(TERRAIN_COLORS)) expect(TEXTURED_TERRAINS).toContain(id);
  });

  it('a texture uses gradients only, one size and position per layer', () => {
    for (const id of [...TEXTURED_TERRAINS, 'unknown_terrain']) {
      const t = terrainTexture(id);
      expect(t.backgroundImage).not.toMatch(/url\(/);
      const layers = t.backgroundImage.split(/,\s*(?=(?:repeating-)?(?:linear|radial)-gradient\()/).length;
      expect(t.backgroundSize.split(',').length).toBe(layers);
      expect(t.backgroundPosition.split(',').length).toBe(layers);
    }
  });

  it('textures are translucent so the terrain colour shows through', () => {
    for (const id of TEXTURED_TERRAINS) expect(terrainTexture(id).backgroundImage).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});
