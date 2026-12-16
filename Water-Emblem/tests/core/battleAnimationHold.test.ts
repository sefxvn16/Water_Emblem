import { describe, expect, it } from 'vitest';
import { canStartEnemyPhase, createBattleAnimationQueue } from '../../src/app/battleAnimationQueue';

interface Entry {
  readonly id: number;
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('battle animation hold (PLAN 241)', () => {
  it('holds the next enemy step until the battle animation is dismissed', async () => {
    const queue = createBattleAnimationQueue<Entry>(() => {});
    const order: string[] = [];

    queue.set((current) => [...current, { id: 1 }]);
    const held = queue.waitForDismissal(1).then(() => {
      order.push('next enemy moves');
    });

    await tick();
    expect(order).toEqual([]);

    // The animation screen dismisses its entry (Skip, click, or timeline end).
    queue.set((current) => current.slice(1));
    await held;
    expect(order).toEqual(['next enemy moves']);
  });

  it('sees a queued battle animation synchronously, so the hold cannot slip past it', async () => {
    const queue = createBattleAnimationQueue<Entry>(() => {});

    queue.set((current) => [...current, { id: 7 }]);

    // Regression: the queue used to be read through a ref that only updated
    // in a React effect after render, so the enemy phase checked before the
    // entry was visible and never waited at all.
    expect(queue.current().map((entry) => entry.id)).toEqual([7]);

    let released = false;
    const held = queue.waitForDismissal(7).then(() => {
      released = true;
    });
    await tick();
    expect(released).toBe(false);

    queue.set([]);
    await held;
    expect(released).toBe(true);
  });

  it('releases the hold when the queue is cleared to skip the enemy phase', async () => {
    const queue = createBattleAnimationQueue<Entry>(() => {});
    queue.set([{ id: 3 }]);

    let released = false;
    const held = queue.waitForDismissal(3).then(() => {
      released = true;
    });
    await tick();
    expect(released).toBe(false);

    // The enemy-phase Skip button clears the queue (PLAN 224).
    queue.set([]);
    await held;
    expect(released).toBe(true);
    expect(queue.current()).toEqual([]);
  });

  it('does not start the enemy phase while a battle animation is queued', () => {
    const base = { activePhase: 'enemy_phase', chapterOutcome: 'ongoing', isProcessingAI: false };

    // A player attack animation is still playing when the turn auto-ends.
    expect(canStartEnemyPhase({ ...base, queuedAnimations: 1 })).toBe(false);
    expect(canStartEnemyPhase({ ...base, queuedAnimations: 0 })).toBe(true);
    expect(canStartEnemyPhase({ ...base, queuedAnimations: 0, isProcessingAI: true })).toBe(false);
    expect(canStartEnemyPhase({ ...base, queuedAnimations: 0, activePhase: 'player_phase' })).toBe(false);
    expect(canStartEnemyPhase({ ...base, queuedAnimations: 0, chapterOutcome: 'victory' })).toBe(false);
  });
});
