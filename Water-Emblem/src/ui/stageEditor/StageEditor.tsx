import React, { useMemo, useState } from 'react';
import {
  newDraft, paintTile, placeUnit, removeUnitAt, renameStage, setLord, setObjective,
  type DraftPosition, type DraftUnit, type StageDraft,
} from '../../core/data/stageEditing';
import { checkStagePackage } from '../../core/data/stagePackage';
import { STAGE_PLAY_KEY } from '../../core/data/customStage';
import sampleStage from '../../../data/stages/sample_ben_do.stage.json' with { type: 'json' };
import { DS_COLORS } from '../designSystem';
import { StageBoard } from './StageBoard';
import { AI_ROLE_OPTIONS, TERRAIN_OPTIONS, WEAPON_OPTIONS, characterOptions, downloadText } from './stageEditorData';

type Tool = { kind: 'terrain'; terrainId: string } | { kind: 'unit' } | { kind: 'erase' };

const panel: React.CSSProperties = { background: DS_COLORS.secondaryBg, border: `1px solid ${DS_COLORS.secondaryBorder}`, borderRadius: 6, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 };
const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, color: DS_COLORS.muted };

/**
 * Stage editor (PLAN item 180), opened at `/?editor`. The author paints terrain,
 * places units, sets the lord and win condition, then saves a `.stage.json`
 * file. The check panel runs the game's own loader on every change.
 */
export default function StageEditor() {
  const [draft, setDraft] = useState<StageDraft>(() => sampleStage as unknown as StageDraft);
  const [history, setHistory] = useState<StageDraft[]>([]);
  const [tool, setTool] = useState<Tool>({ kind: 'terrain', terrainId: 'forest' });
  const [faction, setFaction] = useState<DraftUnit['faction']>('enemy');
  const [characterId, setCharacterId] = useState('stage_thuy_khau');
  const [weaponId, setWeaponId] = useState('iron_axe');
  const [aiRole, setAiRole] = useState<string>('pursue');
  const [size, setSize] = useState({ width: 12, height: 10 });
  const [loadError, setLoadError] = useState('');

  const check = useMemo(() => checkStagePackage(draft), [draft]);
  const characters = useMemo(() => characterOptions(draft), [draft]);
  const playerUnits = draft.chapter.units.filter((u) => u.faction === 'player');
  const enemyUnits = draft.chapter.units.filter((u) => u.faction === 'enemy');

  const apply = (next: StageDraft) => {
    if (next === draft) return;
    setHistory((h) => [...h.slice(-49), draft]);
    setDraft(next);
  };

  const onTile = (pos: DraftPosition) => {
    if (tool.kind === 'terrain') apply(paintTile(draft, pos, tool.terrainId));
    else if (tool.kind === 'erase') apply(removeUnitAt(draft, pos));
    else apply(placeUnit(draft, pos, { characterId, faction, weaponId, aiRole }));
  };

  const pickCharacter = (id: string) => {
    setCharacterId(id);
    const first = characters.find((c) => c.id === id)?.startingWeapons[0];
    if (first) setWeaponId(first);
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as StageDraft;
      if (parsed?.format !== 'water-emblem-stage' || !parsed.map || !parsed.chapter) throw new Error('File không phải màn chơi Water Emblem (.stage.json).');
      setLoadError('');
      apply(parsed);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  };

  const objectiveType = draft.chapter.objective.type === 'defeat_boss' ? 'defeat_boss' : 'rout';

  return (
    <div style={{ minHeight: '100vh', background: DS_COLORS.navyDark, color: DS_COLORS.text, padding: 16, fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h1 style={{ margin: 0, fontSize: 22, color: DS_COLORS.goldText }}>Trình sửa màn chơi</h1>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={label}>Mã màn
          <input value={draft.map.id} onChange={(e) => apply(renameStage(draft, e.target.value, draft.map.name))} />
        </label>
        <label style={label}>Tên màn
          <input value={draft.map.name} onChange={(e) => apply(renameStage(draft, draft.map.id, e.target.value))} />
        </label>
        <label style={label}>Rộng
          <input type="number" min={4} max={40} value={size.width} onChange={(e) => setSize({ ...size, width: Number(e.target.value) })} style={{ width: 60 }} />
        </label>
        <label style={label}>Cao
          <input type="number" min={4} max={40} value={size.height} onChange={(e) => setSize({ ...size, height: Number(e.target.value) })} style={{ width: 60 }} />
        </label>
        <button type="button" onClick={() => apply({ ...newDraft('new_stage', 'Màn mới', size.width, size.height), characters: draft.characters ?? [] })}>Màn mới</button>
        <button type="button" onClick={() => apply(sampleStage as unknown as StageDraft)}>Mở màn mẫu</button>
        <label style={{ ...label, flexDirection: 'row', alignItems: 'center' }}>Mở file
          <input type="file" accept=".json,application/json" aria-label="Mở file màn chơi" onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button type="button" onClick={() => downloadText(`${draft.map.id || 'stage'}.stage.json`, `${JSON.stringify(draft, null, 2)}\n`)}>Lưu file</button>
        <button
          type="button"
          disabled={!check.ok}
          title={check.ok ? 'Mở màn này trong game ở thẻ mới' : 'Sửa lỗi trong khung trạng thái trước'}
          onClick={() => { window.localStorage.setItem(STAGE_PLAY_KEY, JSON.stringify(draft)); window.open('/?play-stage', '_blank'); }}
        >Chơi thử</button>
        <button type="button" disabled={history.length === 0} onClick={() => { setDraft(history[history.length - 1]!); setHistory(history.slice(0, -1)); }}>Hoàn tác</button>
      </div>

      <div role="status" style={{ ...panel, borderColor: check.ok ? DS_COLORS.hpRemaining : DS_COLORS.enemy }}>
        {check.ok ? 'Hợp lệ: game nạp được màn này.' : `Chưa hợp lệ: ${check.error}`}
        {loadError && <span style={{ color: DS_COLORS.enemy }}>Không mở được file: {loadError}</span>}
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ ...panel, width: 260 }}>
          <strong>Công cụ</strong>
          <label style={label}>Vẽ địa hình
            <select
              aria-label="Địa hình"
              value={tool.kind === 'terrain' ? tool.terrainId : ''}
              onChange={(e) => setTool({ kind: 'terrain', terrainId: e.target.value })}
            >
              {tool.kind !== 'terrain' && <option value="">(chọn để vẽ)</option>}
              {TERRAIN_OPTIONS.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.id})</option>)}
            </select>
          </label>
          <button type="button" aria-pressed={tool.kind === 'unit'} onClick={() => setTool({ kind: 'unit' })}>Đặt quân</button>
          <label style={label}>Phe
            <select value={faction} onChange={(e) => setFaction(e.target.value as DraftUnit['faction'])}>
              <option value="player">Ta</option><option value="enemy">Địch</option><option value="ally">Đồng minh</option>
            </select>
          </label>
          <label style={label}>Nhân vật
            <select aria-label="Nhân vật" value={characterId} onChange={(e) => pickCharacter(e.target.value)}>
              {characters.map((c) => <option key={c.id} value={c.id}>{c.own ? '★ ' : ''}{c.name} · {c.classId}</option>)}
            </select>
          </label>
          <label style={label}>Vũ khí
            <select aria-label="Vũ khí" value={weaponId} onChange={(e) => setWeaponId(e.target.value)}>
              {WEAPON_OPTIONS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
            </select>
          </label>
          <label style={label}>Vai trò AI (quân địch)
            <select value={aiRole} onChange={(e) => setAiRole(e.target.value)}>
              {AI_ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <button type="button" aria-pressed={tool.kind === 'erase'} onClick={() => setTool({ kind: 'erase' })}>Xóa quân</button>
          <small style={{ color: DS_COLORS.caption }}>★ là nhân vật riêng của màn. Vẽ ô làng hoặc rương sẽ tự thêm phần thưởng mặc định; sửa thưởng trong file nếu cần.</small>
        </div>

        <StageBoard draft={draft} onTile={onTile} />

        <div style={{ ...panel, width: 260 }}>
          <strong>Điều kiện chương</strong>
          <label style={label}>Chủ tướng (thua khi chết)
            <select aria-label="Chủ tướng" value={draft.chapter.lordUnitId} onChange={(e) => apply(setLord(draft, e.target.value))}>
              <option value="">(chưa chọn)</option>
              {playerUnits.map((u) => <option key={u.id} value={u.id}>{u.id}</option>)}
            </select>
          </label>
          <label style={label}>Điều kiện thắng
            <select
              aria-label="Điều kiện thắng"
              value={objectiveType}
              onChange={(e) => apply(setObjective(draft, e.target.value as 'rout' | 'defeat_boss', draft.chapter.objective.bossUnitId ?? '', draft.chapter.objective.description ?? ''))}
            >
              <option value="rout">Hạ hết địch</option>
              <option value="defeat_boss">Hạ boss</option>
            </select>
          </label>
          {objectiveType === 'defeat_boss' && (
            <label style={label}>Boss
              <select aria-label="Boss" value={draft.chapter.objective.bossUnitId ?? ''} onChange={(e) => apply(setObjective(draft, 'defeat_boss', e.target.value, draft.chapter.objective.description ?? ''))}>
                <option value="">(chưa chọn)</option>
                {enemyUnits.map((u) => <option key={u.id} value={u.id}>{u.id}</option>)}
              </select>
            </label>
          )}
          <label style={label}>Mô tả cho người chơi
            <input value={draft.chapter.objective.description ?? ''} onChange={(e) => apply(setObjective(draft, objectiveType, draft.chapter.objective.bossUnitId ?? '', e.target.value))} />
          </label>
          <small style={{ color: DS_COLORS.caption }}>
            Quân: {playerUnits.length} ta, {enemyUnits.length} địch. Làng: {draft.chapter.villages?.length ?? 0}, rương: {draft.chapter.chests?.length ?? 0}.
            Các mục khác (viện binh, chiêu mộ, cửa, bảo vệ, thoát) sửa trong file theo Game_Design/stage_format.md.
          </small>
        </div>
      </div>
    </div>
  );
}
