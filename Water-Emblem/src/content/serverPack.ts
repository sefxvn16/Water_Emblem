// Reads the admin record that the hosted site keeps on Cloudflare (PLAN item 210), before
// the game starts. main.tsx waits for this, then loads the game, so contentBoot.ts can write
// the record's names and numbers into the data before any game module reads it.
// Local `npm run dev` and the browser tests have no server: the game then starts as before.

/** Signed-in players read the record here (functions/api/content.ts). */
export const CONTENT_API = '/api/content';

export type ServerPackState =
  /** No server answered (local dev, offline, signed out). */
  | { readonly state: 'none' }
  /** The server answered and holds no record yet. */
  | { readonly state: 'empty' }
  | { readonly state: 'pack'; readonly raw: unknown; readonly updatedAt: string };

let current: ServerPackState = { state: 'none' };

export function serverPackState(): ServerPackState {
  return current;
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** Turn the server's answer into a state. Anything unexpected counts as no server. */
export async function readServerAnswer(response: Response): Promise<ServerPackState> {
  if (!response.ok || !(response.headers.get('content-type') ?? '').includes('application/json')) return { state: 'none' };
  try {
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null || !('pack' in body)) return { state: 'none' };
    const record = body as { pack: unknown; updatedAt?: unknown };
    if (record.pack === null) return { state: 'empty' };
    return { state: 'pack', raw: record.pack, updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '' };
  } catch {
    return { state: 'none' };
  }
}

/** Ask the server once. Never throws and never waits longer than `timeoutMs`. */
export async function loadServerPack(fetcher: Fetcher, timeoutMs = 4000): Promise<ServerPackState> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(CONTENT_API, { credentials: 'same-origin', cache: 'no-store', signal: controller.signal, headers: { Accept: 'application/json' } });
    current = await readServerAnswer(response);
  } catch {
    current = { state: 'none' };
  } finally {
    clearTimeout(timer);
  }
  return current;
}
