// Content admin page, opened with `/?admin` or from the title screen (PLAN
// item 183). Changes names and pictures without touching code: the result is a
// content pack, saved in this browser and exported as a file for the repo.
import React, { useMemo, useState } from 'react';
import {
  checkContentPack, countContentChanges, emptyContentPack, replaceInDialogues, setContentValue,
  type ContentPack, type ContentSection,
} from '../../core/content/contentPack';
import {
  CONTENT_STORAGE_KEY, activeContentPack, contentBase, contentBootProblem, defaultContentPack,
} from '../../content/contentBoot';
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
  /** Shown in the first column instead of the id. */
  readonly labels?: Readonly<Record<string, string>>;
}

const TABS: readonly Tab[] = [
  { id: 'characters', label: 'Nhân vật', sections: ['characters'], hint: 'Đổi tên ở đây thì quân và người nói cùng tên trong mọi chương đổi theo.' },
  { id: 'classes', label: 'Lớp (class)', sections: ['classes'] },
  { id: 'items', label: 'Vũ khí & vật phẩm', sections: ['items'] },
  { id: 'skills', label: 'Kỹ năng', sections: ['skills'] },
  { id: 'terrains', label: 'Địa hình', sections: ['terrains'], hint: 'Ảnh ô thay cho màu và biểu tượng trên bàn cờ 2D.' },
  { id: 'chapters', label: 'Chương & bản đồ', sections: ['chapters', 'maps'] },
  { id: 'units', label: 'Quân trong chương', sections: ['units'], byChapter: true, hint: 'Tên riêng của từng quân (ví dụ lính có số thứ tự).' },
  { id: 'speakers', label: 'Người nói', sections: ['speakers'], hint: 'Đổi một tên người nói trong mọi lời thoại.' },
  { id: 'dialogues', label: 'Hội thoại', sections: ['dialogues'], byChapter: true },
  { id: 'world', label: 'Bản đồ thế giới', sections: ['regions', 'images'], hint: 'Thông tin hiện khi chọn một vùng trên bản đồ thế giới.' },
  { id: 'texts', label: 'Chữ trên màn hình', sections: ['texts'], labels: UI_TEXT_PLACES, hint: 'Chữ viết sẵn trong màn hình tiêu đề, chọn sách, bản đồ thế giới, thua trận và cài đặt.' },
  { id: 'sounds', label: 'Nhạc & âm thanh', sections: ['sounds'], labels: SOUND_LABELS, hint: 'Nhạc dài nên chép vào thư mục public/audio rồi ghi đường dẫn; tệp nhỏ có thể tải lên thẳng.' },
];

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
  const tab = TABS.find((entry) => entry.id === tabId) ?? TABS[0]!;

  const check = useMemo(() => checkContentPack(pack, contentBase), [pack]);
  const problems = useMemo(() => new Map(check.problems.map((p) => [`${p.section}|${p.id}|${p.field}`, p.message])), [check]);
  const changes = countContentChanges(pack);

  const onChange: ChangeValue = (section, id, field, value) => {
    setPack((current) => setContentValue(current, contentBase, section, id, field, value));
    setDirty(true);
  };
  const replacePack = (next: ContentPack, text: string) => {
    setPack(next);
    setDirty(true);
    setMessage(text);
  };

  const save = () => {
    if (!check.ok) return;
    try {
      window.localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(pack));
      setDirty(false);
      setMessage(`Đã lưu ${countContentChanges(pack)} thay đổi. Mở lại game để thấy.`);
    } catch {
      setMessage('Bộ nhớ trình duyệt đầy, chưa lưu được. Hãy dùng ảnh nhỏ hơn hoặc bớt ảnh.');
    }
  };

  const importFile = async (file: File) => {
    try {
      const result = checkContentPack(JSON.parse(await file.text()), contentBase);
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
      <h1 style={{ margin: 0, fontSize: 22, color: DS_COLORS.goldText }}>Quản trị nội dung</h1>
      <p style={{ margin: 0, fontSize: 13, color: DS_COLORS.muted }}>
        Đổi tên và hình ảnh mà không sửa code. Mã (cột Mã) không bao giờ đổi, nên bản lưu game cũ vẫn mở được.
        Muốn mọi máy dùng chung: Xuất file rồi thay file <code>data/content/content_pack.json</code> trong repo bằng file đó.
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" disabled={!check.ok} onClick={save}>Lưu</button>
        <button type="button" onClick={() => downloadText('content_pack.json', `${JSON.stringify(pack, null, 2)}\n`)}>Xuất file</button>
        <label style={{ fontSize: 13 }}>Nhập file
          <input type="file" accept="application/json,.json" aria-label="Nhập file gói nội dung"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }} />
        </label>
        <button type="button" onClick={() => replacePack(defaultContentPack, 'Đã về gói mặc định của repo. Bấm Lưu để dùng.')}>Về gói mặc định</button>
        <button type="button" onClick={() => replacePack(emptyContentPack(), 'Đã bỏ mọi thay đổi (về tên và ảnh gốc). Bấm Lưu để dùng.')}>Bỏ mọi thay đổi</button>
        <a href="/" style={{ color: DS_COLORS.goldText }}>Về game</a>
      </div>

      <div role="status" style={{ ...panel, borderColor: check.ok ? DS_COLORS.hpRemaining : DS_COLORS.enemy }}>
        <span>{check.ok ? `Hợp lệ · ${changes} thay đổi${dirty ? ' · chưa lưu' : ''}` : `Có ${check.problems.length} lỗi, sửa xong mới lưu được`}</span>
        {!check.ok && check.problems.slice(0, 5).map((p) => (
          <span key={`${p.section}|${p.id}|${p.field}`} style={{ color: DS_COLORS.enemy, fontSize: 13 }}>{p.section} · {p.id} · {p.field}: {p.message}</span>
        ))}
        {message && <span style={{ fontSize: 13 }}>{message}</span>}
      </div>

      <nav role="tablist" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {TABS.map((entry) => (
          <button key={entry.id} type="button" role="tab" aria-selected={entry.id === tab.id}
            onClick={() => { setTabId(entry.id); setQuery(''); }}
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
        {tab.sections.map((section) => (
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
