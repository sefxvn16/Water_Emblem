import { describe, expect, it } from 'vitest';
import { newDraft, paintTile, placeUnit, removeUnitAt, renameStage, setObjective } from '../../src/core/data/stageEditing';
import { checkStagePackage } from '../../src/core/data/stagePackage';
import sample from '../../data/stages/sample_ben_do.stage.json' with { type: 'json' };

describe('stage editing (PLAN item 180)', () => {
  it('màn dựng bằng các thao tác của trình sửa qua được bộ kiểm của game', () => {
    let draft = newDraft('my_stage', 'Màn thử', 6, 5);
    expect(checkStagePackage(draft).ok).toBe(false);
    draft = { ...draft, characters: sample.characters };
    draft = paintTile(draft, { x: 1, y: 1 }, 'village');
    draft = paintTile(draft, { x: 4, y: 1 }, 'chest');
    draft = paintTile(draft, { x: 2, y: 2 }, 'forest');
    draft = placeUnit(draft, { x: 0, y: 4 }, { characterId: 'stage_tran_an', faction: 'player', weaponId: 'iron_sword' });
    draft = placeUnit(draft, { x: 1, y: 4 }, { characterId: 'stage_vu_lam', faction: 'player', weaponId: 'iron_bow' });
    draft = placeUnit(draft, { x: 5, y: 0 }, { characterId: 'stage_hac_ngu', faction: 'enemy', weaponId: 'steel_axe', aiRole: 'stationary' });
    draft = setObjective(draft, 'defeat_boss', 'hac_ngu_1', 'Hạ đầu lĩnh');
    const result = checkStagePackage(draft);
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      expect(result.stage.chapter.lordUnitId).toBe('tran_an_1');
      expect(result.stage.chapter.villages).toHaveLength(1);
      expect(result.stage.chapter.chests).toHaveLength(1);
    }
  });

  it('keeps villages, chests, lord and boss in step with the board', () => {
    let draft = newDraft('s', 'S', 4, 4);
    draft = paintTile(draft, { x: 1, y: 1 }, 'village');
    draft = paintTile(draft, { x: 1, y: 1 }, 'plains');
    expect(draft.chapter.villages).toEqual([]);
    draft = paintTile(draft, { x: 9, y: 9 }, 'forest');
    expect(draft.map.grid.flat().every((t) => t === 'plains')).toBe(true);

    draft = placeUnit(draft, { x: 0, y: 0 }, { characterId: 'stage_tran_an', faction: 'player', weaponId: 'iron_sword' });
    draft = placeUnit(draft, { x: 3, y: 3 }, { characterId: 'stage_hac_ngu', faction: 'enemy', weaponId: 'steel_axe' });
    draft = setObjective(draft, 'defeat_boss', 'hac_ngu_1');
    draft = placeUnit(draft, { x: 0, y: 0 }, { characterId: 'stage_vu_lam', faction: 'player', weaponId: 'iron_bow' });
    expect(draft.chapter.units).toHaveLength(2);
    expect(draft.chapter.lordUnitId).toBe('vu_lam_1');
    draft = removeUnitAt(draft, { x: 3, y: 3 });
    expect(draft.chapter.objective.bossUnitId).toBe('');
    draft = renameStage(draft, 'new_id', 'Tên mới');
    expect([draft.map.id, draft.chapter.id, draft.chapter.mapId]).toEqual(['new_id', 'new_id', 'new_id']);
  });
});

describe('stage editor screen (PLAN item 180)', () => {
  it('opens on the sample stage and shows that the game can load it', async () => {
    const { renderToString } = await import('react-dom/server');
    const React = await import('react');
    const { default: StageEditor } = await import('../../src/ui/stageEditor/StageEditor');
    const html = renderToString(React.createElement(StageEditor));
    expect(html).toContain('Trình sửa màn chơi');
    expect(html).toContain('Hợp lệ: game nạp được màn này.');
    expect((html.match(/aria-label="Ô /g) ?? []).length).toBe(sample.map.width * sample.map.height);
  });
});
