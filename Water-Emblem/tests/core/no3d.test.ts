import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe('no 3D left in the game (item 223)', () => {
  it('has no ThreeScene renderer and no 3D models folder', () => {
    expect(existsSync(join(root, 'src/renderer/ThreeScene.tsx'))).toBe(false);
    expect(existsSync(join(root, 'public/models'))).toBe(false);
  });

  it('does not depend on three', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(deps.three).toBeUndefined();
    expect(deps['@types/three']).toBeUndefined();
  });

  it('no source file imports three or offers a 3D view', () => {
    const offenders = sourceFiles(join(root, 'src')).filter((f) => {
      const s = readFileSync(f, 'utf8');
      return /from ['"]three['"]|@react-three|ThreeScene|3D View|viewMode/.test(s);
    });
    expect(offenders).toEqual([]);
  });
});
