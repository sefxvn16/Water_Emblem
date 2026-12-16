/**
 * Battle-animation queue with a synchronous view of its contents (PLAN 241).
 *
 * The enemy phase must hold still while a battle animation plays: no other
 * enemy may move or attack on the map until the animation is dismissed.
 * Reading the queue through React state (or a ref synced in an effect) breaks
 * that hold, because the entry just queued is not visible yet when the phase
 * checks whether to wait, so it never waits. This controller keeps the queue
 * itself, updates it synchronously on every change, mirrors it into React
 * state through `onChange`, and resolves waiters the moment their entry
 * leaves the queue (dismissed, skipped, or cleared).
 */
export type BattleAnimationQueueUpdate<T extends { readonly id: number }> =
  | readonly T[]
  | ((queue: readonly T[]) => readonly T[]);

export interface BattleAnimationQueue<T extends { readonly id: number }> {
  /** The queue as it stands right now, including entries queued this tick. */
  current(): readonly T[];
  set(update: BattleAnimationQueueUpdate<T>): void;
  /** Resolves once the entry with this id is no longer queued. */
  waitForDismissal(id: number): Promise<void>;
}

export function createBattleAnimationQueue<T extends { readonly id: number }>(
  onChange: (queue: readonly T[]) => void,
): BattleAnimationQueue<T> {
  let queue: readonly T[] = [];
  const waiters = new Map<number, Set<() => void>>();

  const set = (update: BattleAnimationQueueUpdate<T>): void => {
    queue = typeof update === 'function' ? update(queue) : update;
    onChange(queue);
    for (const [id, resolvers] of waiters) {
      if (queue.some((entry) => entry.id === id)) continue;
      waiters.delete(id);
      for (const resolve of resolvers) resolve();
    }
  };

  const waitForDismissal = (id: number): Promise<void> => {
    if (!queue.some((entry) => entry.id === id)) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const resolvers = waiters.get(id) ?? new Set<() => void>();
      resolvers.add(resolve);
      waiters.set(id, resolvers);
    });
  };

  return { current: () => queue, set, waitForDismissal };
}

/**
 * The enemy phase starts only when no battle animation is queued (PLAN 241):
 * a player attack animation may still be playing when the turn auto-ends,
 * and enemies must not move or attack behind it.
 */
export function canStartEnemyPhase(state: {
  readonly activePhase: string;
  readonly chapterOutcome: string;
  readonly queuedAnimations: number;
  readonly isProcessingAI: boolean;
}): boolean {
  return state.activePhase === 'enemy_phase'
    && state.chapterOutcome === 'ongoing'
    && state.queuedAnimations === 0
    && !state.isProcessingAI;
}
