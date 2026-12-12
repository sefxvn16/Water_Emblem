// Content admin page at `/admin` (PLAN items 183, 210). Changes names, pictures and numbers
// without touching code. On the hosted site the result is saved on the server (Cloudflare KV)
// and every device gets it; with no server (local dev) it is saved in this browser only.
import React, { useEffect, useMemo, useState } from 'react';
import {
  checkContentPack, countContentChanges, emptyContentPack, mergeContentPacks, replaceInDialogues, setContentValue,
  type ContentPack, type ContentSection,
} from '../../core/content/contentPack';
import {
  CONTENT_STORAGE_KEY, TUNING_STORAGE_KEY, activeContentPack, activeTuningPack, browserContentPack, contentBase,
  contentBootProblem, defaultContentPack, tuningBase,
} from '../../content/contentBoot';
import {
  checkTuningPack, countTuningChanges, emptyTuningPack, setTuningValue, type TuningPack, type TuningSection,
} from '../../core/content/tuningPack';
import { checkAdminPack, makeAdminPack } from '../../core/content/adminPack';
import { TUNING_GROUPS, TuningTable, type ChangeNumber } from './TuningFields';
import { loadServerRecord, restoreServerRecord, saveServerRecord, type SaveResult } from './adminServer';
import { ADMIN_HOME_URL } from '../../content/adminPaths';
import { DS_COLORS } from '../designSystem';
import { downloadText } from '../stageEditor/stageEditorData';
import { SectionTable, type ChangeValue } from './ContentFields';
import { UI_TEXT_PLACES } from '../../content/uiTexts';
import { SOUND_LABELS } from './soundLabels';

interface Tab {
  readonly id: string;
  readonly label: string;
  readonly sections: readonly ContentSection[];
  /** Rows are "chapterId/…": pick a chapter first. */
  readonly byChapter?: boolean;
  readonly hint?: string;
  /** A numbers tab: the tuning section it shows. */
  readonly tuning?: TuningSection;
  /** Shown in the first column instead of the id. */
  readonly labels?: Readonly<Record<string, string>>;
}

const TABS: readonly Tab[] = [
  { id: 'characters', label: 'Nhân vật', sections: ['characters'], hint: 'Đổi tên ở đây thì quân và người nói cùng tên trong mọi chương đổi theo.' },
  { id: 'classes', label: 'Lớp (class)', sections: ['classes'] },
  { id: 'items', label: 'Vũ khí & vật phẩm', sections: ['items'] },
  { id: 'skills', label: 'Kỹ năng', sections: ['skills'] },
  { id: 'terrains', label: 'Địa hình', sections: ['terrains'], hint: 'Màu ô quyết định màu hoạ tiết trên bàn cờ 2D; ảnh ô tải lên sẽ thay cho hoạ tiết. Biểu tượng không còn hiện trên bàn cờ.' },
  { id: 'chapters', label: 'Chương & bản đồ', sections: ['chapters', 'maps'] },
  { id: 'units', label: 'Quân trong chương', sections: ['units'], byChapter: true, hint: 'Tên riêng của từng quân (ví dụ lính có số thứ tự).' },
  { id: 'speakers', label: 'Người nói', sections: ['speakers'], hint: 'Đổi một tên người nói trong mọi lời thoại.' },
  { id: 'dialogues', label: 'Hội thoại', sections: ['dialogues'], byChapter: true },
  { id: 'world', label: 'Bản đồ thế giới', sections: ['regions', 'images'], hint: 'Thông tin hiện khi chọn một vùng trên bản đồ thế giới.' },
  { id: 'texts', label: 'Chữ trên màn hình', sections: ['texts'], labels: UI_TEXT_PLACES, hint: 'Chữ viết sẵn trong màn hình tiêu đề, chọn sách, bản đồ thế giới, thua trận và cài đặt.' },
  { id: 'sounds', label: 'Nhạc & âm thanh', sections: ['sounds'], labels: SOUND_LABELS, hint: 'Nhạc dài nên chép vào thư mục public/audio rồi ghi đường dẫn; tệp nhỏ có thể tải lên thẳng.' },
  { id: 'n-characters', label: 'Chỉ số nhân vật', sections: ['characters'], tuning: 'characters' },
  { id: 'n-classes', label: 'Chỉ số lớp', sections: ['classes'], tuning: 'classes' },
  { id: 'n-items', label: 'Chỉ số vũ khí', sections: ['items'], tuning: 'items' },
  { id: 'n-terrains', label: 'Chỉ số địa hình', sections: ['terrains'], tuning: 'terrains' },
];

/** Where saves go: the hosted site's server, or (no server) this browser. */
type Storage =
  | { readonly kind: 'loading' }
  | { readonly kind: 'browser' }
  | { readonly kind: 'server'; readonly updatedAt: string | null; readonly updatedBy: string | null; readonly hasPrevious: boolean; readonly email: string };

const fetcher = (input: string, init?: RequestInit) => window.fetch(input, init);
const oldBrowserPack = browserContentPack;

const panel: React.CSSProperties = { background: DS_COLORS.secondaryBg, border: `1px solid ${DS_COLORS.secondaryBorder}`, borderRadius: 6, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 };
const SECTION_TITLES: Partial<Record<ContentSection, string>> = { chapters: 'Chương', maps: 'Bản đồ', regions: 'Vùng', images: 'Ảnh bản đồ' };

function chapterOf(id: string): string {
  return id.slice(0, id.indexOf('/'));
}

export default function ContentAdmin() {
  const [pack, setPack] = useState<ContentPack>(activeContentPack);
  const [tabId, setTabId] = useState(TABS[0]!.id);
  const [chapter, setChapter] = useState('chapter_01');
  const [query, setQuery] = useState('');
  const [find, setFind] = useState('');
  const [replacement, setReplacement] = useState('');
  const [message, setMessage] = useState<string | null>(contentBootProblem);
  const [dirty, setDirty] = useState(false);
  const [tuning, setTuning] = useState<TuningPack>(activeTuningPack);
  const [groupIndex, setGroupIndex] = useState(0);
  const [storage, setStorage] = useState<Storage>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  const tab = TABS.find((entry) => entry.id === tabId) ?? TABS[0]!;

  useEffect(() => {
    void loadServerRecord(fetcher).then((record) => {
      if (!record) {
        setStorage({ kind: 'browser' });
        return;
      }
      setStorage({ kind: 'server', updatedAt: record.updatedAt, updatedBy: record.updatedBy, hasPrevious: record.hasPrevious, email: record.email });
      if (record.pack === null) {
        setPack(defaultContentPack);
        setTuning(emptyTuningPack());
        return;
      }
      const checked = checkAdminPack(record.pack, { content: contentBase, tuning: tuningBase });
      if (checked.ok) {
        setPack(mergeContentPacks(defaultContentPack, checked.pack.content));
        setTuning(checked.pack.tuning);
      } else {
        setMessage(`Bản trên máy chủ không đọc được (${checked.error}). Đang hiện gói mặc định.`);
      }
    });
  }, []);

  const check = useMemo(() => checkContentPack(pack, contentBase), [pack]);
  const tuningCheck = useMemo(() => checkTuningPack(tuning, tuningBase), [tuning]);
  const problems = useMemo(() => new Map(check.problems.map((p) => [`${p.section}|${p.id}|${p.field}`, p.message])), [check]);
  const tuningProblems = useMemo(() => new Map(tuningCheck.problems.map((p) => [`${p.section}|${p.id}|${p.field}`, p.message])), [tuningCheck]);
  const changes = countContentChanges(pack) + countTuningChanges(tuning);
  const allOk = check.ok && tuningCheck.ok;
  const allProblems = [...check.problems, ...tuningCheck.problems];

  const onNumber: ChangeNumber = (section, id, field, value) => {
    setTuning((current) => setTuningValue(current, tuningBase, section, id, field, value));
    setDirty(true);
  };
  const afterServer = (result: SaveResult, done: string) => {
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setStorage((current) => current.kind === 'server' ? { ...current, updatedAt: result.updatedAt, updatedBy: current.email, hasPrevious: result.hasPrevious } : current);
    setDirty(false);
    setMessage(done);
  };

  const onChange: ChangeValue = (section, id, field, value) => {
    setPack((current) => setContentValue(current, contentBase, section, id, field, value));
    setDirty(true);
  };
  const replacePack = (next: ContentPack, text: string) => {
    setPack(next);
    setDirty(true);
    setMessage(text);
  };

  const save = async () => {
    if (!allOk || storage.kind === 'loading') return;
    if (storage.kind === 'server') {
      setBusy(true);
      const result = await saveServerRecord(fetcher, makeAdminPack(pack, tuning), storage.updatedAt);
      setBusy(false);
      afterServer(result, `Đã lưu ${changes} thay đổi lên máy chủ. Game trên mọi máy nhận bản này khi mở lại (có thể chậm tới 1 phút).`);
      if (result.ok) {
        window.localStorage.removeItem(CONTENT_STORAGE_KEY);
        window.localStorage.removeItem(TUNING_STORAGE_KEY);
      }
      return;
    }
    try {
      window.localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(pack));
      if (countTuningChanges(tuning) > 0) window.localStorage.setItem(TUNING_STORAGE_KEY, JSON.stringify(tuning));
      else window.localStorage.removeItem(TUNING_STORAGE_KEY);
      setDirty(false);
      setMessage(`Đã lưu ${changes} thay đổi. Mở lại game để thấy.`);
    } catch {
      setMessage('Bộ nhớ trình duyệt đầy, chưa lưu được. Hãy dùng ảnh nhỏ hơn hoặc bớt ảnh.');
    }
  };

  const restore = async () => {
    setBusy(true);
    const result = await restoreServerRecord(fetcher);
    setBusy(false);
    if (result.ok) {
      const checked = checkAdminPack(result.pack, { content: contentBase, tuning: tuningBase });
      if (checked.ok) {
        setPack(mergeContentPacks(defaultContentPack, checked.pack.content));
        setTuning(checked.pack.tuning);
      }
    }
    afterServer(result, 'Đã quay về bản lưu trước đó.');
  };

  const importFile = async (file: File) => {
    try {
      const raw: unknown = JSON.parse(await file.text());
      const whole = checkAdminPack(raw, { content: contentBase, tuning: tuningBase });
      if (whole.ok) {
        setTuning(whole.pack.tuning);
        replacePack(whole.pack.content, `Đã nạp ${countContentChanges(whole.pack.content) + countTuningChanges(whole.pack.tuning)} thay đổi từ file. Bấm Lưu để dùng trong game.`);
        return;
      }
      const result = checkContentPack(raw, contentBase);
      if (!result.ok) {
        const first = result.problems[0];
        setMessage(`Không nhập được file: ${result.error ?? `${first?.section} ${first?.id} ${first?.field}: ${first?.message}`}`);
        return;
      }
      replacePack(result.pack, `Đã nạp ${countContentChanges(result.pack)} thay đổi từ file. Bấm Lưu để dùng trong game.`);
    } catch {
      setMessage('Không nhập được file: không phải JSON.');
    }
  };

  const chapters = useMemo(() => [...new Set(Object.keys(contentBase[tab.sections[0]!]).map(chapterOf))], [tab]);
  const idsFor = (section: ContentSection): string[] => {
    const needle = query.trim().toLowerCase();
    return Object.keys(contentBase[section]).filter((id) => {
      if (tab.byChapter && chapterOf(id) !== chapter) return false;
      if (needle === '') return true;
      const values = { ...contentBase[section][id], ...(pack[section][id] ?? {}) };
      return [id, ...Object.entries(values).filter(([field]) => !['avatar', 'image', 'portrait', 'audio'].includes(field)).map(([, v]) => v)]
        .some((text) => text.toLowerCase().includes(needle));
    });
  };

  return (
    <div style={{ minHeight: '100vh', background: DS_COLORS.navyDark, color: DS_COLORS.text, padding: 16, fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, color: DS_COLORS.goldText }}>Quản trị nội dung</h1>
        <a href={ADMIN_HOME_URL} style={{ color: DS_COLORS.goldText, fontSize: 14, padding: '10px 4px' }}>← Trang quản trị chung</a>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: DS_COLORS.muted }}>
        Đổi tên, hình ảnh và chỉ số mà không sửa code. Mã (cột Mã) không bao giờ đổi, nên bản lưu game cũ vẫn mở được.
      </p>
      <p style={{ margin: 0, fontSize: 13 }} aria-label="Nơi lưu">
        {storage.kind === 'loading' && 'Đang hỏi máy chủ…'}
        {storage.kind === 'browser' && 'Không có máy chủ: thay đổi chỉ lưu trong trình duyệt này. Muốn mọi máy dùng chung tên và ảnh: Xuất file rồi thay data/content/content_pack.json trong repo.'}
        {storage.kind === 'server' && `Lưu trên máy chủ, mọi máy dùng chung. ${storage.updatedAt ? `Lần lưu gần nhất: ${new Date(storage.updatedAt).toLocaleString('vi-VN')}${storage.updatedBy ? ` (${storage.updatedBy})` : ''}.` : 'Chưa có bản lưu nào trên máy chủ.'}`}
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" disabled={!allOk || busy || storage.kind === 'loading'} onClick={() => void save()}>Lưu</button>
        {storage.kind === 'server' && storage.hasPrevious && (
          <button type="button" disabled={busy} onClick={() => void restore()}>Quay về bản lưu trước</button>
        )}
        {storage.kind === 'server' && oldBrowserPack && (
          <button type="button" onClick={() => replacePack(mergeContentPacks(defaultContentPack, oldBrowserPack), 'Đã nạp bản cũ lưu trong trình duyệt này. Bấm Lưu để đưa lên máy chủ.')}>Nạp bản cũ trong trình duyệt</button>
        )}
        <button type="button" onClick={() => downloadText('content_pack.json', `${JSON.stringify(pack, null, 2)}\n`)}>Xuất file</button>
        <button type="button" onClick={() => downloadText('water_emblem_admin.json', `${JSON.stringify(makeAdminPack(pack, tuning), null, 2)}\n`)}>Xuất bản đầy đủ</button>
        <label style={{ fontSize: 13 }}>Nhập file
          <input type="file" accept="application/json,.json" aria-label="Nhập file gói nội dung"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} />
        </label>
        <button type="button" onClick={() => replacePack(defaultContentPack, 'Đã về gói mặc định của repo. Bấm Lưu để dùng.')}>Về gói mặc định</button>
        <button type="button" onClick={() => { setTuning(emptyTuningPack()); replacePack(emptyContentPack(), 'Đã bỏ mọi thay đổi (về tên, ảnh và chỉ số gốc). Bấm Lưu để dùng.'); }}>Bỏ mọi thay đổi</button>
        <a href="/" style={{ color: DS_COLORS.goldText }}>Về game</a>
      </div>

      <div role="status" style={{ ...panel, borderColor: allOk ? DS_COLORS.hpRemaining : DS_COLORS.enemy }}>
        <span>{allOk ? `Hợp lệ · ${changes} thay đổi${dirty ? ' · chưa lưu' : ''}` : `Có ${allProblems.length} lỗi, sửa xong mới lưu được`}</span>
        {!allOk && allProblems.slice(0, 5).map((p) => (
          <span key={`${p.section}|${p.id}|${p.field}`} style={{ color: DS_COLORS.enemy, fontSize: 13 }}>{p.section} · {p.id} · {p.field}: {p.message}</span>
        ))}
        {message && <span style={{ fontSize: 13 }}>{message}</span>}
      </div>

      <nav role="tablist" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {TABS.map((entry) => (
          <button key={entry.id} type="button" role="tab" aria-selected={entry.id === tab.id}
            onClick={() => { setTabId(entry.id); setQuery(''); setGroupIndex(0); }}
            style={{ fontWeight: entry.id === tab.id ? 700 : 400 }}>{entry.label}</button>
        ))}
      </nav>

      <div style={panel}>
        {tab.hint && <span style={{ fontSize: 13, color: DS_COLORS.muted }}>{tab.hint}</span>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
          {tab.byChapter && (
            <label>Chương{' '}
              <select aria-label="Chọn chương" value={chapter} onChange={(e) => setChapter(e.target.value)}>
                {chapters.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            </label>
          )}
          <label>Tìm <input aria-label="Tìm" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          {tab.id === 'dialogues' && (
            <>
              <label>Thay chữ <input aria-label="Chữ cần thay" value={find} onChange={(e) => setFind(e.target.value)} /></label>
              <label>bằng <input aria-label="Chữ thay vào" value={replacement} onChange={(e) => setReplacement(e.target.value)} /></label>
              <button type="button" disabled={find === ''} onClick={() => {
                const result = replaceInDialogues(pack, contentBase, find, replacement);
                replacePack(result.pack, `Đã thay "${find}" trong ${result.count} lời thoại (mọi chương).`);
              }}>Thay trong mọi lời thoại</button>
            </>
          )}
        </div>
        {tab.tuning && (
          <div role="group" aria-label="Nhóm chỉ số" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {TUNING_GROUPS[tab.tuning].map((group, index) => (
              <button key={group.label} type="button" aria-pressed={index === groupIndex} onClick={() => setGroupIndex(index)}
                style={{ fontWeight: index === groupIndex ? 700 : 400 }}>{group.label}</button>
            ))}
          </div>
        )}
        {tab.tuning && TUNING_GROUPS[tab.tuning][groupIndex]?.hint && (
          <span style={{ fontSize: 13, color: DS_COLORS.muted }}>{TUNING_GROUPS[tab.tuning][groupIndex]!.hint}</span>
        )}
        {tab.tuning && (
          <div style={{ overflowX: 'auto' }}>
            <TuningTable section={tab.tuning} group={TUNING_GROUPS[tab.tuning][groupIndex] ?? TUNING_GROUPS[tab.tuning][0]!}
              ids={idsFor(tab.sections[0]!)} pack={tuning} base={tuningBase} names={contentBase} problems={tuningProblems} onChange={onNumber} />
          </div>
        )}
        {!tab.tuning && tab.sections.map((section) => (
          <section key={section}>
            {tab.sections.length > 1 && <h2 style={{ fontSize: 16, color: DS_COLORS.goldText, margin: '8px 0 4px' }}>{SECTION_TITLES[section] ?? section}</h2>}
            <SectionTable section={section} ids={idsFor(section)} pack={pack} base={contentBase} problems={problems} onChange={onChange}
              rowLabel={tab.byChapter ? (id) => id.slice(id.indexOf('/') + 1) : tab.labels ? (id) => tab.labels?.[id] ?? id : undefined} />
          </section>
        ))}
      </div>
    </div>
  );
}
