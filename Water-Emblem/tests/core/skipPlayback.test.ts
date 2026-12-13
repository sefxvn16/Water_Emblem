import { afterEach, describe, expect, it } from 'vitest';
import { runMovementAnimation, setSkipPlayback } from '../../src/renderer/movementAnimation';

const path = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
const silent = { playMoveStep: () => {} };

describe('enemy-phase Skip (PLAN 224)', () => {
  afterEach(() => setSkipPlayback(false));

  it('jumps straight to the last tile while Skip is on', () => {
    setSkipPlayback(true);
    const steps: number[] = [];
    let done = false;
    runMovementAnimation(path, 'foot', silent, (_pos, index) => steps.push(index), () => { done = true; });
    expect(steps).toEqual([2]);
    expect(done).toBe(true);
  });

  it('walks step by step again once Skip is off', () => {
    let done = false;
    const cancel = runMovementAnimation(path, 'foot', silent, () => {}, () => { done = true; });
    expect(done).toBe(false);
    cancel();
  });
});
