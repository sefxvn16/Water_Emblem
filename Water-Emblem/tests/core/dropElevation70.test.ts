import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// PLAN item 70 (owner 2026-12-12 "Bỏ luật cao độ"): no game or AI code feeds
// tile elevation into combat. The old helpers stay only for the item 104 tests.
const SRC = fileURLToPath(new URL('../../src', import.meta.url));
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const full = join(dir, name);
  return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
});

describe('height advantage rule is dropped', () => {
  it('no source file outside the old helpers reads tile elevation for combat', () => {
    const callers = files(SRC)
      .filter((file) => !/[\\/](terrain|calculator)\.ts$/.test(file))
      .filter((file) => /getElevation\(|getHeightAdvantage|heightAdvantage\s*[:=]/.test(readFileSync(file, 'utf8')));
    expect(callers).toEqual([]);
  });
});
