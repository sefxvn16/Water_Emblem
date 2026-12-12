// Tables of the numbers the owner can change on the admin page (PLAN item 210):
// character, class, weapon and terrain numbers. Values are checked in core/content/tuningPack.ts.
import React, { useEffect, useState } from 'react';
import {
  MOVE_TYPES, STAT_KEYS, fieldRule, type TuningBase, type TuningPack, type TuningSection, type TuningValue,
} from '../../core/content/tuningPack';
import type { ContentBase } from '../../core/content/contentPack';
import { DS_COLORS } from '../designSystem';

const STAT_LABELS: Record<string, string> = { hp: 'HP', str: 'Sức', mag: 'Phép', skill: 'Kỹ', spd: 'Tốc', lck: 'May', def: 'Thủ', res: 'Kháng' };
const MOVE_LABELS: Record<string, string> = { foot: 'Bộ', armor: 'Giáp', cavalry: 'Kỵ', flier: 'Bay', mage: 'Pháp sư', bandit: 'Cướp' };
const PLAIN_LABELS: Record<string, string> = {
  level: 'Cấp', baseMov: 'Di chuyển', might: 'Uy lực', hit: 'Trúng', crit: 'Chí mạng', weight: 'Nặng',
  maxUses: 'Số lần dùng', price: 'Giá', minRange: 'Tầm gần', maxRange: 'Tầm xa',
  avoidBonus: 'Né +', defenseBonus: 'Thủ +', healPercent: 'Hồi máu %',
};

export function tuningFieldLabel(field: string): string {
  const dot = field.indexOf('.');
  if (dot < 0) return PLAIN_LABELS[field] ?? field;
  const key = field.slice(dot + 1);
  return STAT_LABELS[key] ?? MOVE_LABELS[key] ?? key;
}

const stats = (prefix: string, keys: readonly string[] = STAT_KEYS): string[] => keys.map((key) => `${prefix}.${key}`);

export interface TuningGroup {
  readonly label: string;
  readonly fields: readonly string[];
  readonly hint?: string;
}

/** Columns of each section, in groups so a table stays narrow enough to read. */
export const TUNING_GROUPS: Record<TuningSection, readonly TuningGroup[]> = {
  characters: [
    { label: 'Cấp và chỉ số gốc', fields: ['level', ...stats('baseStats')], hint: 'Áp dụng khi nhân vật vào trận ở chương mới. Quân trong bản lưu cũ giữ chỉ số cũ.' },
    { label: 'Tăng trưởng riêng (%)', fields: stats('personalGrowths'), hint: 'Khi lên cấp, tỉ lệ tăng = tăng trưởng riêng + tăng trưởng của lớp.' },
    { label: 'Tăng trưởng (%)', fields: stats('growths'), hint: 'Chỉ có ở nhân vật không có tăng trưởng riêng.' },
  ],
  classes: [
    { label: 'Di chuyển và chỉ số gốc', fields: ['baseMov', ...stats('baseStats')] },
    { label: 'Giới hạn chỉ số', fields: stats('maxStats') },
    { label: 'Tăng trưởng của lớp (%)', fields: stats('growths') },
  ],
  items: [
    { label: 'Thông số', fields: ['might', 'hit', 'crit', 'weight', 'maxUses', 'price', 'minRange', 'maxRange'], hint: 'Số lần dùng mới áp dụng cho vũ khí nhận sau khi lưu.' },
  ],
  terrains: [
    { label: 'Thưởng địa hình', fields: ['avoidBonus', 'defenseBonus', 'healPercent'] },
    { label: 'Chi phí di chuyển', fields: stats('movementCosts', MOVE_TYPES), hint: 'Để trống ô = loại quân đó không đi qua được.' },
  ],
};

export type ChangeNumber = (section: TuningSection, id: string, field: string, value: TuningValue) => void;

interface TableProps {
  readonly section: TuningSection;
  readonly group: TuningGroup;
  readonly ids: readonly string[];
  readonly pack: TuningPack;
  readonly base: TuningBase;
  readonly names: ContentBase;
  readonly problems: ReadonlyMap<string, string>;
  readonly onChange: ChangeNumber;
}

const cell: React.CSSProperties = { padding: '2px 4px', borderBottom: `1px solid ${DS_COLORS.secondaryBorder}` };

/** Text in the box -> value. Empty is null (only valid where the field allows blank); anything else not whole is kept as NaN so the check flags it. */
export function parseNumberInput(text: string): TuningValue {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

interface CellProps {
  readonly label: string;
  readonly value: TuningValue;
  readonly changed: boolean;
  readonly hint: string;
  readonly problem: boolean;
  readonly onChange: (value: TuningValue) => void;
}

const shown = (value: TuningValue): string => (value === null || Number.isNaN(value) ? '' : String(value));

/** Keeps what is typed (such as a lone "-") while the pack holds the parsed value. */
function NumberCell({ label, value, changed, hint, problem, onChange }: CellProps) {
  const [text, setText] = useState(shown(value));
  useEffect(() => {
    if (!Number.isNaN(value ?? 0) && parseNumberInput(text) !== value) setText(shown(value));
    // Only an outside change of the value (reset, import, restore) rewrites the box.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      title={hint}
      value={text}
      onChange={(event) => { setText(event.target.value); onChange(parseNumberInput(event.target.value)); }}
      style={{ width: 48, background: changed ? '#2d3a1f' : undefined, borderColor: problem ? DS_COLORS.enemy : undefined }}
    />
  );
}

export function TuningTable({ section, group, ids, pack, base, names, problems, onChange }: TableProps) {
  return (
    <table style={{ borderCollapse: 'collapse', fontSize: 13 }}>
      <thead>
        <tr>
          <th style={{ ...cell, textAlign: 'left' }}>Mã</th>
          <th style={{ ...cell, textAlign: 'left' }}>Tên</th>
          {group.fields.map((field) => <th key={field} style={cell}>{tuningFieldLabel(field)}</th>)}
        </tr>
      </thead>
      <tbody>
        {ids.filter((id) => group.fields.some((field) => field in (base[section][id] ?? {}))).map((id) => (
          <tr key={id}>
            <td style={cell}><code>{id}</code></td>
            <td style={cell}>{names[section][id]?.name ?? ''}</td>
            {group.fields.map((field) => {
              const original = base[section][id];
              if (!original || !(field in original)) return <td key={field} style={cell}>—</td>;
              const changed = pack[section][id];
              const value = changed && field in changed ? changed[field] : original[field];
              const problem = problems.get(`${section}|${id}|${field}`);
              const rule = fieldRule(section, field);
              return (
                <td key={field} style={cell}>
                  <NumberCell
                    label={`${tuningFieldLabel(field)} (${field}): ${id}`}
                    value={value ?? null}
                    changed={Boolean(changed && field in changed)}
                    hint={problem ?? (rule ? `${rule.min}–${rule.max}${rule.blank ? ', để trống = không đi được' : ''}` : '')}
                    problem={problem !== undefined}
                    onChange={(next) => onChange(section, id, field, next)}
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
