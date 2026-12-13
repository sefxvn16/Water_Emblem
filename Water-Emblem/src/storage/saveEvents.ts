// Tells listeners that the player saved a file (PLAN item 215: cloud saves upload after a save).
type Listener = (slot: string) => void;
const listeners = new Set<Listener>();

export function onSaved(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifySaved(slot: string): void {
  for (const listener of listeners) {
    try {
      listener(slot);
    } catch (error) {
      console.error('Save listener failed:', error);
    }
  }
}
