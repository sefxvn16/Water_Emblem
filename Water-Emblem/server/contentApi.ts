// The game's read of the admin record (PLAN item 210). Read only; writes go through server/adminApi.ts.
import { readRecord, type AdminStore } from './adminApi';
import { SECURITY_HEADERS } from './gatePages';

export interface ContentEnv {
  WE_ADMIN_KV?: AdminStore;
}

export async function contentResponse(request: Request, env: ContentEnv): Promise<Response> {
  const headers = { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' };
  if (request.method !== 'GET') return new Response(JSON.stringify({ error: 'method' }), { status: 405, headers });
  if (!env.WE_ADMIN_KV) return new Response(JSON.stringify({ error: 'not-set-up' }), { status: 503, headers });
  const record = await readRecord(env.WE_ADMIN_KV);
  return new Response(JSON.stringify({ pack: record?.pack ?? null, updatedAt: record?.updatedAt ?? null }), { status: 200, headers });
}
