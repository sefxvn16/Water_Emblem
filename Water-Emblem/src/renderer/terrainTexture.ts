// Code-drawn tile textures for the 2D board (PLAN item 212). Each pattern is
// a stack of CSS gradients in translucent black and white, laid over the
// terrain's own colour, so a colour changed on the admin page changes the
// texture with it. No picture files are used.

const DARK = (alpha: number) => `rgba(0,0,0,${alpha})`;
const LIGHT = (alpha: number) => `rgba(255,255,255,${alpha})`;

interface Layer {
  readonly image: string;
  readonly size: string;
  readonly position?: string;
}

const speckles: Layer[] = [
  { image: `radial-gradient(${LIGHT(0.14)} 1px, transparent 1.6px)`, size: '16px 16px' },
  { image: `radial-gradient(${DARK(0.16)} 1px, transparent 1.6px)`, size: '16px 16px', position: '8px 8px' },
];

const grass: Layer[] = [
  { image: `linear-gradient(75deg, transparent 46%, ${LIGHT(0.16)} 46% 54%, transparent 54%)`, size: '12px 12px' },
  { image: `linear-gradient(105deg, transparent 46%, ${DARK(0.14)} 46% 54%, transparent 54%)`, size: '12px 12px', position: '6px 6px' },
];

const trees: Layer[] = [
  { image: `radial-gradient(circle at 40% 35%, ${LIGHT(0.18)} 2px, transparent 3px)`, size: '21px 21px' },
  { image: `radial-gradient(circle, ${DARK(0.32)} 6px, transparent 7.5px)`, size: '21px 21px' },
  { image: `radial-gradient(circle, ${DARK(0.22)} 5px, transparent 6.5px)`, size: '21px 21px', position: '10px 10px' },
];

const ridges = (alpha: number): Layer[] => [
  { image: `linear-gradient(135deg, ${DARK(alpha)} 25%, transparent 25%)`, size: '32px 32px', position: '-16px 0' },
  { image: `linear-gradient(225deg, ${DARK(alpha)} 25%, transparent 25%)`, size: '32px 32px', position: '-16px 0' },
  { image: `linear-gradient(45deg, ${LIGHT(alpha * 0.6)} 25%, transparent 25%)`, size: '32px 32px' },
  { image: `linear-gradient(315deg, ${LIGHT(alpha * 0.6)} 25%, transparent 25%)`, size: '32px 32px' },
];

const snowCaps: Layer[] = [
  { image: `linear-gradient(135deg, transparent 60%, ${LIGHT(0.4)} 60% 66%, transparent 66%)`, size: '32px 32px', position: '-16px 0' },
  { image: `linear-gradient(225deg, transparent 60%, ${LIGHT(0.4)} 60% 66%, transparent 66%)`, size: '32px 32px', position: '-16px 0' },
];

const waves = (alpha: number): Layer[] => [
  { image: `radial-gradient(circle at 50% 0, transparent 5px, ${LIGHT(alpha)} 6px, transparent 7.5px)`, size: '16px 12px' },
  { image: `radial-gradient(circle at 50% 0, transparent 5px, ${LIGHT(alpha * 0.6)} 6px, transparent 7.5px)`, size: '16px 12px', position: '8px 6px' },
];

const planks: Layer[] = [
  { image: `repeating-linear-gradient(0deg, ${DARK(0.3)} 0 2px, transparent 2px 11px)`, size: '64px 64px' },
  { image: `linear-gradient(90deg, ${DARK(0.35)} 0 4px, transparent 4px 60px, ${DARK(0.35)} 60px)`, size: '64px 64px' },
];

const ruts: Layer[] = [
  { image: `linear-gradient(90deg, transparent 28%, ${DARK(0.16)} 28% 34%, transparent 34% 66%, ${DARK(0.16)} 66% 72%, transparent 72%)`, size: '64px 64px' },
  { image: `radial-gradient(${DARK(0.18)} 1px, transparent 1.6px)`, size: '10px 10px' },
];

const bricks = (alpha: number): Layer[] => [
  { image: `repeating-linear-gradient(0deg, ${DARK(alpha)} 0 2px, transparent 2px 16px)`, size: '64px 64px' },
  { image: `linear-gradient(90deg, ${DARK(alpha)} 0 2px, transparent 2px)`, size: '32px 32px' },
  { image: `linear-gradient(90deg, ${DARK(alpha)} 0 2px, transparent 2px)`, size: '32px 32px', position: '16px 16px' },
];

const battlements: Layer[] = [
  { image: `linear-gradient(90deg, ${DARK(0.35)} 50%, transparent 50%)`, size: '16px 8px' },
  { image: `linear-gradient(${LIGHT(0.12)}, transparent 40%)`, size: '64px 64px' },
];

const stones: Layer[] = [
  { image: `radial-gradient(ellipse 6px 4px, ${DARK(0.35)} 90%, transparent)`, size: '22px 18px' },
  { image: `radial-gradient(ellipse 4px 3px, ${LIGHT(0.18)} 90%, transparent)`, size: '22px 18px', position: '11px 9px' },
];

const roof: Layer[] = [
  { image: `repeating-linear-gradient(45deg, ${DARK(0.2)} 0 3px, transparent 3px 9px)`, size: '64px 64px' },
  { image: `repeating-linear-gradient(-45deg, ${LIGHT(0.12)} 0 3px, transparent 3px 9px)`, size: '64px 64px' },
];

const panel: Layer[] = [
  { image: `linear-gradient(${DARK(0.3)} 0 0)`, size: '28px 28px', position: 'center' },
  { image: `linear-gradient(${LIGHT(0.18)} 0 0)`, size: '20px 20px', position: 'center' },
];

const doorPanel: Layer[] = [
  { image: `linear-gradient(90deg, transparent 47%, ${DARK(0.4)} 47% 53%, transparent 53%)`, size: '64px 64px' },
  { image: `repeating-linear-gradient(90deg, ${DARK(0.2)} 0 2px, transparent 2px 8px)`, size: '64px 64px' },
];

const ring: Layer[] = [
  { image: `radial-gradient(circle, transparent 14px, ${DARK(0.3)} 15px 19px, transparent 20px)`, size: '64px 64px' },
  ...speckles,
];

const TEXTURES: Readonly<Record<string, readonly Layer[]>> = {
  plains: grass,
  forest: trees,
  mountain: ridges(0.22),
  peak: [...snowCaps, ...ridges(0.3)],
  fort: [...battlements, ...bricks(0.2)],
  castle: [...battlements, ...bricks(0.28)],
  gate: [...doorPanel, ...bricks(0.25)],
  wall: bricks(0.35),
  rubble: stones,
  bridge: planks,
  river: waves(0.22),
  sea: waves(0.16),
  road: ruts,
  village: roof,
  house: roof,
  shop: [...panel, ...roof],
  arena: ring,
  chest: [...panel, ...planks],
  door: doorPanel,
};

/** CSS background properties for a terrain id, drawn over its colour. */
export function terrainTexture(terrainId: string): { backgroundImage: string; backgroundSize: string; backgroundPosition: string } {
  const layers = TEXTURES[terrainId] ?? speckles;
  return {
    backgroundImage: layers.map((l) => l.image).join(', '),
    backgroundSize: layers.map((l) => l.size).join(', '),
    backgroundPosition: layers.map((l) => l.position ?? '0 0').join(', '),
  };
}

/** Terrain ids that have their own texture (others get light speckles). */
export const TEXTURED_TERRAINS: readonly string[] = Object.keys(TEXTURES);
