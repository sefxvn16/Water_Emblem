// Keeps the hosted game honest about the Darkoi sign-in while it is open (PLAN item 184).
// Every 5 minutes, and when the tab comes back, it asks the sign-in gate (server/darkoiGate.ts)
// whether this player may still play. A locked, removed or signed-out account reloads the page,
// so the gate shows why instead of the game. Where no gate runs (npm run dev, vite preview, CI)
// the first answer is not the gate's JSON and the watch stops for good.

export const CHECK_URL = '/auth/check';
export const WATCH_INTERVAL_MS = 5 * 60 * 1000;

export interface WatchHost {
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  reload: () => void;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (id: unknown) => void;
  onVisible: (fn: () => void) => () => void;
}

export type CheckOutcome = 'active' | 'refused' | 'no-gate' | 'unknown';

export async function checkOnce(host: Pick<WatchHost, 'fetch'>): Promise<CheckOutcome> {
  let res: Response;
  try {
    res = await host.fetch(CHECK_URL, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } });
  } catch {
    return 'unknown';
  }
  if (!(res.headers.get('content-type') ?? '').includes('application/json')) return 'no-gate';
  if (res.status === 401 || res.status === 403) return 'refused';
  return res.ok ? 'active' : 'unknown';
}

/** Starts the watch; returns a function that stops it. */
export function startAccountWatch(host: WatchHost): () => void {
  let stopped = false;
  let busy = false;
  let timer: unknown = null;
  let offVisible: () => void = () => undefined;
  const stop = () => {
    stopped = true;
    if (timer !== null) host.clearInterval(timer);
    offVisible();
  };
  const run = async () => {
    if (stopped || busy) return;
    busy = true;
    const outcome = await checkOnce(host);
    busy = false;
    if (stopped) return;
    if (outcome === 'no-gate') stop();
    else if (outcome === 'refused') {
      stop();
      host.reload();
    }
  };
  timer = host.setInterval(() => void run(), WATCH_INTERVAL_MS);
  offVisible = host.onVisible(() => void run());
  void run();
  return stop;
}

export function browserWatchHost(win: Window): WatchHost {
  return {
    fetch: (input, init) => win.fetch(input, init),
    reload: () => win.location.reload(),
    setInterval: (fn, ms) => win.setInterval(fn, ms),
    clearInterval: (id) => { if (typeof id === 'number') win.clearInterval(id); },
    onVisible: (fn) => {
      const handler = () => { if (win.document.visibilityState === 'visible') fn(); };
      win.document.addEventListener('visibilitychange', handler);
      return () => win.document.removeEventListener('visibilitychange', handler);
    },
  };
}
