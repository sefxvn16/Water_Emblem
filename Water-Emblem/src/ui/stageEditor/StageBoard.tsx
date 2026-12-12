import type { DraftPosition, StageDraft } from '../../core/data/stageEditing';
import { DS_COLORS } from '../designSystem';
import { TERRAIN_COLORS } from './stageEditorData';

const FACTION_COLORS = { player: DS_COLORS.ally, enemy: DS_COLORS.enemy, ally: '#22c55e' } as const;

/** The editor's map grid (PLAN item 180): one button per tile, terrain colour plus the unit standing there. */
export function StageBoard({ draft, onTile }: { readonly draft: StageDraft; readonly onTile: (pos: DraftPosition) => void }) {
  const size = Math.max(22, Math.min(44, Math.floor(880 / Math.max(draft.map.width, draft.map.height))));
  return (
    <div
      role="grid"
      aria-label="Bản đồ màn chơi"
      style={{ display: 'grid', gridTemplateColumns: `repeat(${draft.map.width}, ${size}px)`, gap: 1, background: '#111', padding: 1, width: 'max-content' }}
    >
      {draft.map.grid.map((row, y) => row.map((terrainId, x) => {
        const unit = draft.chapter.units.find((u) => u.position.x === x && u.position.y === y);
        const isLord = unit !== undefined && unit.id === draft.chapter.lordUnitId;
        const isBoss = unit !== undefined && unit.id === draft.chapter.objective.bossUnitId;
        return (
          <button
            key={`${x},${y}`}
            type="button"
            aria-label={`Ô ${x},${y}: ${terrainId}${unit ? `, quân ${unit.id}` : ''}`}
            title={`(${x}, ${y}) ${terrainId}${unit ? ` · ${unit.id}` : ''}`}
            onClick={() => onTile({ x, y })}
            style={{
              width: size, height: size, padding: 0, border: 'none', cursor: 'pointer',
              background: TERRAIN_COLORS[terrainId] ?? '#888', position: 'relative',
            }}
          >
            {unit && (
              <span
                style={{
                  position: 'absolute', inset: 3, borderRadius: '50%', background: FACTION_COLORS[unit.faction],
                  color: '#fff', fontSize: Math.floor(size / 3), fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  outline: isLord || isBoss ? `2px solid ${DS_COLORS.gold}` : 'none',
                }}
              >
                {isBoss ? 'B' : isLord ? 'L' : unit.id.slice(0, 2).toUpperCase()}
              </span>
            )}
          </button>
        );
      }))}
    </div>
  );
}
