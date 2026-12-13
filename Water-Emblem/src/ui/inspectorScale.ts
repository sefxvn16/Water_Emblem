// Fixed-size unit details panel (PLAN item 221): one design size, scaled
// down evenly to fit small screens, never scaled up.
export const INSPECTOR_WIDTH = 780;
export const INSPECTOR_HEIGHT = 340;
const MARGIN = 16;

export function inspectorScale(viewportWidth: number, viewportHeight: number): number {
  const scale = Math.min(1, (viewportWidth - MARGIN) / INSPECTOR_WIDTH, (viewportHeight - MARGIN) / INSPECTOR_HEIGHT);
  return Math.max(0.3, Math.round(scale * 1000) / 1000);
}
