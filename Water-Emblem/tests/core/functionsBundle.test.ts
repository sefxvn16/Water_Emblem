import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// PLAN item 213: Cloudflare Pages builds functions/ with its own older
// bundler (wrangler 3), which stops at import attributes such as
// `with { type: 'json' }`. Every file the Pages Functions reach must use
// plain imports.
const ROOT = resolve(__dirname, '../..');
const ENTRIES = ['functions/_middleware.ts', 'functions/api/content.ts'];
const IMPORT = /^(?:import|export)\b[^;]*?\bfrom\s+'([^']+)'([^;\n]*)/gm;

function reachable(): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = match[1] ?? '';
      if (!spec.startsWith('.')) continue;
      const base = resolve(dirname(file), spec);
      const next = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((c) => existsSync(c) && statSync(c).isFile());
      if (next && /\.tsx?$/.test(next)) visit(next);
    }
  };
  for (const entry of ENTRIES) visit(resolve(ROOT, entry));
  return [...seen];
}

describe('Pages Functions bundle', () => {
  it('no file reached from functions/ uses import attributes', () => {
    const files = reachable();
    expect(files.length).toBeGreaterThan(ENTRIES.length);
    const offenders = files.filter((file) =>
      [...readFileSync(file, 'utf8').matchAll(IMPORT)].some((m) => /\b(?:with|assert)\s*\{/.test(m[2] ?? '')),
    );
    expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
  });
});
