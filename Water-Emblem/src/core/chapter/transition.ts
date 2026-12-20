import type { ChapterData, ExtendedUnitState } from '../data/chapterData';
import { advanceSupportPoints } from '../combat/support';

export function placeDeployedUnits(
  units: readonly ExtendedUnitState[],
  chapter: ChapterData,
): ExtendedUnitState[] {
  if (chapter.deploymentSlots.length === 0) return units.map((entry) => structuredClone(entry));
  const activeIds = new Set(units
    .filter(({ unit }) => unit.faction === 'player' && !unit.isDead)
    .map(({ unit }) => unit.id));
  const positions = new Map<string, { x: number; y: number }>();
  let slotIndex = 0;
  for (const unitId of chapter.carryoverUnitIds) {
    if (!activeIds.has(unitId)) continue;
    const slot = chapter.deploymentSlots[slotIndex++];
    if (!slot) throw new Error(`Missing deployment slot for ${unitId}`);
    positions.set(unitId, slot);
  }
  return units.map((entry) => {
    const position = positions.get(entry.unit.id);
    return position
      ? { ...entry, unit: { ...entry.unit, position } }
      : entry;
  });
}

/**
 * FE12 Casual mode (PLAN 245, https://fireemblemwiki.org/wiki/Classic): fallen
 * units "merely retreat, and return in the next chapter as if nothing ever
 * happened". Classic (default) keeps them dead. Losing the lord is still a
 * game over in both modes (chapter outcome rules, unchanged).
 */
export function carryUnitsToChapter(
  currentUnits: readonly ExtendedUnitState[],
  nextChapter: ChapterData,
  participatingIds: ReadonlySet<string> = new Set(currentUnits
    .filter(({ unit }) => unit.faction === 'player' && !unit.isDead)
    .map(({ unit }) => unit.id)),
  casual = false,
): ExtendedUnitState[] {
  const currentPlayers = new Map(currentUnits
    .filter(({ unit }) => unit.faction === 'player')
    .map((entry) => [entry.unit.id, entry]));

  const carried = [...nextChapter.units, ...nextChapter.optionalUnits].flatMap((entry) => {
    if (nextChapter.optionalUnits.includes(entry) && !currentPlayers.has(entry.unit.id)) return [];
    const next = structuredClone(entry);
    if (!nextChapter.carryoverUnitIds.includes(next.unit.id)) return [next];
    const previous = currentPlayers.get(next.unit.id);
    if (!previous) return [];
    const returns = casual && previous.unit.isDead === true;
    const carried = structuredClone(previous);
    return [{
      ...carried,
      ...(returns ? { stats: { ...carried.stats, hp: carried.stats.maxHp } } : {}),
      unit: {
        ...previous.unit,
        position: next.unit.position,
        supportPoints: advanceSupportPoints(previous.unit, participatingIds),
        isDead: returns ? false : previous.unit.isDead,
        hasActed: false,
      },
    }];
  });
  return placeDeployedUnits(carried, nextChapter);
}
