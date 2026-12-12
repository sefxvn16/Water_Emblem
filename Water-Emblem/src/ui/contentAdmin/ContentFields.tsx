// One table of editable names and pictures for the content admin page (PLAN item 183).
import React, { useState } from 'react';
import { CONTENT_SECTIONS, type ContentBase, type ContentPack, type ContentSection } from '../../core/content/contentPack';
import { DS_COLORS } from '../designSystem';
import { IMAGE_MAX_SIDE, imageFileToDataUrl } from './imageUpload';
import { AudioField } from './AudioField';

export const FIELD_LABELS: Record<string, string> = {
  name: 'Tên', title: 'Danh hiệu', avatar: 'Ảnh chân dung', icon: 'Biểu tượng', color: 'Màu ô',
  image: 'Ảnh', objective: 'Mục tiêu', description: 'Mô tả', speaker: 'Người nói', text: 'Chữ', ruler: 'Người cai trị', notable: 'Nhân vật tiêu biểu (cách nhau dấu phẩy)', figure: 'Chú thích chân dung', portrait: 'Chân dung', audio: 'Tệp âm thanh',
};

export type ChangeValue = (section: ContentSection, id: string, field: string, value: string) => void;

interface FieldProps {
  readonly section: ContentSection;
  readonly id: string;
  readonly field: string;
  readonly pack: ContentPack;
  readonly base: ContentBase;
  readonly problem?: string;
  readonly onChange: ChangeValue;
}

function FieldEditor({ section, id, field, pack, base, problem, onChange }: FieldProps) {
  const original = base[section][id]?.[field] ?? '';
  const changed = pack[section][id]?.[field];
  const value = changed ?? original;
  const label = `${FIELD_LABELS[field] ?? field}: ${id}`;
  const [uploadError, setUploadError] = useState<string | null>(null);
  const set = (next: string) => onChange(section, id, field, next);
  let editor: React.ReactNode;
  if (field === 'audio') {
    editor = <AudioField label={label} value={value} onChange={set} />;
  } else if (field === 'avatar' || field === 'image' || field === 'portrait') {
    const world = section === 'images';
    editor = (
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {value
          ? <img src={value} alt={label} style={{ width: world ? 120 : 48, height: 48, objectFit: world ? 'cover' : 'contain', background: '#0006' }} />
          : <span style={{ width: 48, height: 48, display: 'inline-block', background: '#0006' }} />}
        <label style={{ fontSize: 12, cursor: 'pointer' }}>Tải ảnh
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            aria-label={`Tải ảnh ${label}`}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              try {
                const maxSide = world ? IMAGE_MAX_SIDE.world! : IMAGE_MAX_SIDE[field]!;
                set(await imageFileToDataUrl(file, maxSide, world ? 'image/jpeg' : 'image/png'));
                setUploadError(null);
              } catch (error) {
                setUploadError(error instanceof Error ? error.message : String(error));
              }
            }}
            style={{ display: 'block', fontSize: 11, maxWidth: 160 }}
          />
        </label>
        {uploadError && <span style={{ color: DS_COLORS.enemy, fontSize: 12 }}>{uploadError}</span>}
      </span>
    );
  } else if (field === 'color') {
    editor = <input type="color" aria-label={label} value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'} onChange={(e) => set(e.target.value)} />;
  } else if (field === 'text' || field === 'objective' || field === 'description' || field === 'notable') {
    editor = <textarea aria-label={label} value={value} rows={2} onChange={(e) => set(e.target.value)} style={{ width: '100%', minWidth: 260 }} />;
  } else {
    editor = <input aria-label={label} value={value} onChange={(e) => set(e.target.value)} style={{ width: field === 'icon' ? 60 : 180 }} />;
  }
  return (
    <td style={{ padding: 4, verticalAlign: 'top' }}>
      {editor}
      {changed !== undefined && (
        <div style={{ fontSize: 11, color: DS_COLORS.muted, display: 'flex', gap: 6, alignItems: 'center' }}>
          <span>Gốc: {field === 'avatar' || field === 'image' || field === 'portrait' || field === 'audio' ? (original ? 'tệp gốc' : 'không có') : original || '(trống)'}</span>
          <button type="button" style={{ fontSize: 11 }} aria-label={`Trả về gốc ${label}`} onClick={() => set(original)}>↺</button>
        </div>
      )}
      {problem && <div style={{ fontSize: 12, color: DS_COLORS.enemy }}>{problem}</div>}
    </td>
  );
}

interface TableProps {
  readonly section: ContentSection;
  readonly ids: readonly string[];
  readonly pack: ContentPack;
  readonly base: ContentBase;
  readonly problems: ReadonlyMap<string, string>;
  readonly onChange: ChangeValue;
  /** Shown in the first column instead of the id. */
  readonly rowLabel?: (id: string) => string;
}

/** Rows of one section; at most 300 at once so long dialogue files stay quick. */
export function SectionTable({ section, ids, pack, base, problems, onChange, rowLabel }: TableProps) {
  const fields: readonly string[] = CONTENT_SECTIONS[section];
  const shown = ids.slice(0, 300);
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
        <thead>
          <tr style={{ textAlign: 'left', color: DS_COLORS.goldText }}>
            <th style={{ padding: 4 }}>Mã</th>
            {fields.map((field) => <th key={field} style={{ padding: 4 }}>{FIELD_LABELS[field] ?? field}</th>)}
          </tr>
        </thead>
        <tbody>
          {shown.map((id) => (
            <tr key={id} style={{ borderTop: `1px solid ${DS_COLORS.secondaryBorder}` }}>
              <td style={{ padding: 4, verticalAlign: 'top', color: DS_COLORS.muted, whiteSpace: 'nowrap' }}>{rowLabel ? rowLabel(id) : id}</td>
              {fields.map((field) => (
                <FieldEditor key={field} section={section} id={id} field={field} pack={pack} base={base}
                  problem={problems.get(`${section}|${id}|${field}`)} onChange={onChange} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {ids.length > shown.length && <p style={{ fontSize: 12, color: DS_COLORS.muted }}>Đang hiện 300/{ids.length} dòng; gõ vào ô Tìm để thu hẹp.</p>}
    </div>
  );
}
