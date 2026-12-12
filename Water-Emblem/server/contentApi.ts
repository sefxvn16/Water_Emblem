// Puts the admin record into the game page for signed-in players (PLAN item 210).
// Read only; writes go through server/adminApi.ts. The record goes in a JSON block that the
// browser never runs, so the page's script rules are unchanged.
import { readRecord, type AdminStore } from './adminApi';
import { RECORD_ELEMENT_ID } from '../src/content/serverPack';

export interface ContentEnv {
  WE_ADMIN_KV?: AdminStore;
}

/** JSON that is safe inside a script block: no "<" can close it early. */
function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** Add the record to an HTML page of the game. Anything else, or no storage, passes through unchanged. */
export async function embedRecord(response: Response, env: ContentEnv): Promise<Response> {
  const type = response.headers.get('content-type') ?? '';
  if (response.status !== 200 || !type.includes('text/html') || !env.WE_ADMIN_KV) return response;
  const html = await response.text();
  const record = await readRecord(env.WE_ADMIN_KV);
  const block = `<script type="application/json" id="${RECORD_ELEMENT_ID}">${safeJson({ pack: record?.pack ?? null, updatedAt: record?.updatedAt ?? null })}</script>`;
  const at = html.indexOf('</head>');
  const body = at === -1 ? html : `${html.slice(0, at)}${block}${html.slice(at)}`;
  const out = new Response(body, response);
  out.headers.delete('content-length');
  out.headers.delete('etag');
  out.headers.delete('last-modified');
  out.headers.set('Cache-Control', 'private, no-store');
  return out;
}
