// Reads the admin record that the hosted site keeps on Cloudflare (PLAN item 210).
// The server writes the record into the page itself (server/contentApi.ts), as a JSON block
// that never runs, so the game reads it synchronously before any game module reads the data.
// Local `npm run dev` and the browser tests have no such block: the game starts as before.

/** Id of the JSON block that server/contentApi.ts puts into the game page. */
export const RECORD_ELEMENT_ID = 'we-admin-record';

export type ServerPackState =
  /** No server record in the page (local dev, offline copy). */
  | { readonly state: 'none' }
  /** The server answered and holds no record yet. */
  | { readonly state: 'empty' }
  | { readonly state: 'pack'; readonly raw: unknown; readonly updatedAt: string };

interface PageLike {
  getElementById(id: string): { textContent: string | null } | null;
}

/** Turn the page's record block into a state. Anything unexpected counts as no server. */
export function readEmbeddedRecord(page: PageLike | undefined): ServerPackState {
  const text = page?.getElementById(RECORD_ELEMENT_ID)?.textContent;
  if (!text) return { state: 'none' };
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body !== 'object' || body === null || !('pack' in body)) return { state: 'none' };
    const record = body as { pack: unknown; updatedAt?: unknown };
    if (record.pack === null) return { state: 'empty' };
    return { state: 'pack', raw: record.pack, updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '' };
  } catch {
    return { state: 'none' };
  }
}

export function serverPackState(): ServerPackState {
  return readEmbeddedRecord(typeof document === 'undefined' ? undefined : document);
}
