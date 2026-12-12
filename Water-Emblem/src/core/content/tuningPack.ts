// Tuning pack: numbers the owner can change from the admin page without code
// (PLAN item 210): character, class, weapon and terrain numbers, layered over
// the game data by id. Pure code: no React, no DOM, no storage.

export const TUNING_FORMAT = 'water-emblem-tuning';
export const TUNING_VERSION = 1;

export const STAT_KEYS = ['hp', 'str', 'mag', 'skill', 'spd', 'lck', 'def', 'res'] as const;
export const MOVE_TYPES = ['foot', 'armor', 'cavalry', 'flier', 'mage', 'bandit'] as const;

/** Smallest and largest value a field may take; `blank` means it may be empty (cannot pass). */
export interface FieldRule {
  readonly min: number;
  readonly max: number;
  readonly blank?: boolean;
}

const range = (min: number, max: number, blank = false): FieldRule => ({ min, max, blank });
const each = (prefix: string, keys: readonly string[], rule: FieldRule): Record<string, FieldRule> =>
  Object.fromEntries(keys.map((key) => [`${prefix}.${key}`, rule]));

/** Fields each section can change. A field path is "baseStats.hp" for nested numbers. */
export const TUNING_FIELDS = {
  characters: {
    level: range(1, 40),
    'baseStats.hp': range(1, 99),
    ...each('baseStats', STAT_KEYS.slice(1), range(0, 99)),
    ...each('growths', STAT_KEYS, range(-100, 300)),
    ...each('personalGrowths', STAT_KEYS, range(-100, 300)),
  },
  classes: {
    baseMov: range(1, 20),
    'baseStats.hp': range(1, 99),
    ...each('baseStats', STAT_KEYS.slice(1), range(0, 99)),
    ...each('maxStats', STAT_KEYS, range(1, 99)),
    ...each('growths', STAT_KEYS, range(-100, 300)),
  },
  items: {
    might: range(0, 99),
    hit: range(0, 255),
    crit: range(0, 255),
    weight: range(0, 99),
    maxUses: range(1, 999),
    price: range(0, 99999),
    minRange: range(1, 20),
    maxRange: range(1, 20),
  },
  terrains: {
    avoidBonus: range(-100, 100),
    defenseBonus: range(-20, 20),
    healPercent: range(0, 100),
    ...each('movementCosts', MOVE_TYPES, range(1, 99, true)),
  },
} as const satisfies Record<string, Record<string, FieldRule>>;

export type TuningSection = keyof typeof TUNING_FIELDS;
export const TUNING_SECTION_IDS = Object.keys(TUNING_FIELDS) as TuningSection[];

/** A number, or null for "cannot pass" where the field allows it. */
export type TuningValue = number | null;
/** id -> field path -> value. */
export type TuningTable = Record<string, Record<string, TuningValue>>;
export type TuningTables = Record<TuningSection, TuningTable>;

export interface TuningPack extends TuningTables {
  readonly format: typeof TUNING_FORMAT;
  readonly version: typeof TUNING_VERSION;
}

/** Original numbers, read from the game data before any pack. Only fields a row really has. */
export type TuningBase = TuningTables;

export function emptyTuningTables(): TuningTables {
  return Object.fromEntries(TUNING_SECTION_IDS.map((section) => [section, {}])) as unknown as TuningTables;
}

export function emptyTuningPack(): TuningPack {
  return { format: TUNING_FORMAT, version: TUNING_VERSION, ...emptyTuningTables() };
}

export function fieldRule(section: TuningSection, field: string): FieldRule | undefined {
  const rules: Record<string, FieldRule> = TUNING_FIELDS[section];
  return Object.prototype.hasOwnProperty.call(rules, field) ? rules[field] : undefined;
}

/** Problem with one value, or null when the value is fine. */
export function checkTuningValue(rule: FieldRule, value: unknown): string | null {
  if (value === null) return rule.blank ? null : 'không được để trống';
  if (typeof value !== 'number' || !Number.isInteger(value)) return 'phải là số nguyên';
  if (value < rule.min || value > rule.max) return `phải từ ${rule.min} đến ${rule.max}`;
  return null;
}

export interface TuningProblem {
  readonly section: TuningSection;
  readonly id: string;
  readonly field: string;
  readonly message: string;
}

export type TuningCheck =
  | { readonly ok: true; readonly pack: TuningPack; readonly problems: readonly [] }
  | { readonly ok: false; readonly error?: string; readonly problems: readonly TuningProblem[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const valueOf = (pack: TuningTables, base: TuningBase, section: TuningSection, id: string, field: string): TuningValue | undefined => {
  const changed = pack[section][id];
  if (changed && Object.prototype.hasOwnProperty.call(changed, field)) return changed[field];
  return base[section][id]?.[field];
};

/** Rules that tie two fields together, checked on the merged result. */
function crossProblems(pack: TuningTables, base: TuningBase): TuningProblem[] {
  const problems: TuningProblem[] = [];
  for (const id of Object.keys(base.items)) {
    const min = valueOf(pack, base, 'items', id, 'minRange');
    const max = valueOf(pack, base, 'items', id, 'maxRange');
    if (typeof min === 'number' && typeof max === 'number' && min > max) {
      problems.push({ section: 'items', id, field: 'maxRange', message: 'tầm xa phải lớn hơn hoặc bằng tầm gần' });
    }
  }
  return problems;
}

/**
 * Check a pack read from a file or from the server against the game's original
 * numbers: right format, known ids, fields the row really has, values in range.
 */
export function checkTuningPack(raw: unknown, base: TuningBase): TuningCheck {
  if (!isRecord(raw)) return { ok: false, error: 'Không phải gói chỉ số (JSON object).', problems: [] };
  if (raw.format !== TUNING_FORMAT) return { ok: false, error: `Không phải gói chỉ số (cần format "${TUNING_FORMAT}").`, problems: [] };
  if (raw.version !== TUNING_VERSION) return { ok: false, error: `Gói chỉ số phiên bản ${String(raw.version)} chưa được hỗ trợ (cần ${TUNING_VERSION}).`, problems: [] };
  const unknownSection = Object.keys(raw).find((key) => key !== 'format' && key !== 'version' && !(key in TUNING_FIELDS));
  if (unknownSection !== undefined) return { ok: false, error: `Mục lạ trong gói chỉ số: ${unknownSection}.`, problems: [] };
  const pack = emptyTuningPack();
  const problems: TuningProblem[] = [];
  for (const section of TUNING_SECTION_IDS) {
    const table = raw[section] ?? {};
    if (!isRecord(table)) {
      problems.push({ section, id: '', field: '', message: 'phải là object' });
      continue;
    }
    for (const [id, entry] of Object.entries(table)) {
      const original = Object.prototype.hasOwnProperty.call(base[section], id) ? base[section][id] : undefined;
      if (!original) {
        problems.push({ section, id, field: '', message: 'không có trong dữ liệu game' });
        continue;
      }
      if (!isRecord(entry)) {
        problems.push({ section, id, field: '', message: 'phải là object' });
        continue;
      }
      for (const [field, value] of Object.entries(entry)) {
        const rule = fieldRule(section, field);
        if (!rule || !Object.prototype.hasOwnProperty.call(original, field)) {
          problems.push({ section, id, field, message: 'trường không đổi được' });
          continue;
        }
        const message = checkTuningValue(rule, value);
        if (message !== null) problems.push({ section, id, field, message });
        else (pack[section][id] ??= {})[field] = value as TuningValue;
      }
    }
  }
  problems.push(...crossProblems(pack, base));
  return problems.length > 0 ? { ok: false, problems } : { ok: true, pack, problems: [] };
}

/** Set one value. A value equal to the original removes the change, so the pack holds only real changes. */
export function setTuningValue(
  pack: TuningPack,
  base: TuningBase,
  section: TuningSection,
  id: string,
  field: string,
  value: TuningValue,
): TuningPack {
  const table = { ...pack[section] };
  const entry = { ...(table[id] ?? {}) };
  if (value === base[section][id]?.[field]) delete entry[field];
  else entry[field] = value;
  if (Object.keys(entry).length === 0) delete table[id];
  else table[id] = entry;
  return { ...pack, [section]: table };
}

export function countTuningChanges(pack: TuningPack): number {
  return TUNING_SECTION_IDS.reduce((total, section) =>
    total + Object.values(pack[section]).reduce((sum, entry) => sum + Object.keys(entry).length, 0), 0);
}

// ---- reading and writing the game data -------------------------------------

export type DataRow = Record<string, unknown>;

/** The game data rows the tuning pack can change. Changed in place. */
export type TuningSources = Record<TuningSection, DataRow[]>;

const isRow = (value: unknown): value is DataRow => typeof value === 'object' && value !== null && !Array.isArray(value);

function readPath(row: DataRow, path: string): { found: boolean; value: unknown } {
  const dot = path.indexOf('.');
  if (dot < 0) return { found: Object.prototype.hasOwnProperty.call(row, path), value: row[path] };
  const group = row[path.slice(0, dot)];
  const key = path.slice(dot + 1);
  return isRow(group) && Object.prototype.hasOwnProperty.call(group, key) ? { found: true, value: group[key] } : { found: false, value: undefined };
}

function writePath(row: DataRow, path: string, value: TuningValue): void {
  const dot = path.indexOf('.');
  if (dot < 0) {
    row[path] = value;
    return;
  }
  const group = row[path.slice(0, dot)];
  if (isRow(group)) group[path.slice(dot + 1)] = value;
}

/** Original numbers. A field is listed only where the row has it as a number (or null where blank is allowed). */
export function collectTuningBase(sources: TuningSources): TuningBase {
  const base = emptyTuningTables();
  for (const section of TUNING_SECTION_IDS) {
    for (const row of sources[section]) {
      const id = typeof row.id === 'string' ? row.id : '';
      if (id === '') continue;
      const entry: Record<string, TuningValue> = {};
      // A character with personal growths levels up by those plus its class growths (progression/experience.ts),
      // so its own growths table is not used and is not offered.
      const skipGrowths = section === 'characters' && isRow(row.personalGrowths);
      for (const [field, rule] of Object.entries(TUNING_FIELDS[section]) as [string, FieldRule][]) {
        if (skipGrowths && field.startsWith('growths.')) continue;
        const { found, value } = readPath(row, field);
        if (!found) continue;
        if (typeof value === 'number' && Number.isInteger(value)) entry[field] = value;
        else if (value === null && rule.blank) entry[field] = null;
      }
      base[section][id] = entry;
    }
  }
  return base;
}

/** Write a checked pack's values into the game data rows. */
export function applyTuningPack(pack: TuningPack, sources: TuningSources): void {
  for (const section of TUNING_SECTION_IDS) {
    for (const row of sources[section]) {
      const entry = typeof row.id === 'string' ? pack[section][row.id] : undefined;
      if (!entry) continue;
      for (const [field, value] of Object.entries(entry)) {
        if (fieldRule(section, field) && readPath(row, field).found) writePath(row, field, value);
      }
    }
  }
}
