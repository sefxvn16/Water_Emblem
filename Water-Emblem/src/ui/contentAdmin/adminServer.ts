// The admin page's calls to the hosted site's server (PLAN item 210). With no server
// (local `npm run dev`, browser tests) the page keeps working in this browser only.
import { ADMIN_API, ADMIN_RESTORE_API } from '../../content/adminPaths';
import type { AdminPack } from '../../core/content/adminPack';

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export interface ServerRecord {
  readonly pack: unknown;
  readonly updatedAt: string | null;
  readonly updatedBy: string | null;
  readonly hasPrevious: boolean;
  readonly email: string;
}

const isJson = (response: Response): boolean => (response.headers.get('content-type') ?? '').includes('application/json');
const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** The stored record, or null when there is no admin server to talk to. */
export async function loadServerRecord(fetcher: Fetcher): Promise<ServerRecord | null> {
  try {
    const response = await fetcher(ADMIN_API, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!response.ok || !isJson(response)) return null;
    const body = (await response.json()) as Record<string, unknown>;
    if (typeof body !== 'object' || body === null || !('pack' in body)) return null;
    return { pack: body.pack, updatedAt: text(body.updatedAt), updatedBy: text(body.updatedBy), hasPrevious: body.hasPrevious === true, email: text(body.email) ?? '' };
  } catch {
    return null;
  }
}

export type SaveResult =
  | { readonly ok: true; readonly updatedAt: string; readonly hasPrevious: boolean; readonly pack?: unknown }
  | { readonly ok: false; readonly message: string };

async function failure(response: Response): Promise<SaveResult> {
  let detail = '';
  try {
    if (isJson(response)) detail = text(((await response.json()) as Record<string, unknown>).detail) ?? '';
  } catch { /* keep the plain message */ }
  switch (response.status) {
    case 409: return { ok: false, message: 'Đã có bản mới hơn được lưu từ nơi khác. Tải lại trang để lấy bản đó, rồi sửa tiếp.' };
    case 413: return { ok: false, message: 'Gói quá lớn (tối đa khoảng 20 MB). Hãy dùng ảnh nhỏ hơn hoặc bớt ảnh.' };
    case 422: return { ok: false, message: `Máy chủ không nhận gói: ${detail}` };
    case 403: return { ok: false, message: 'Máy chủ từ chối: phiên Cloudflare Access đã hết hoặc không phải tài khoản quản trị. Tải lại trang để đăng nhập lại.' };
    default: return { ok: false, message: `Chưa lưu được (mã ${response.status}).` };
  }
}

async function send(fetcher: Fetcher, url: string, method: string, body?: string): Promise<SaveResult> {
  try {
    const response = await fetcher(url, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body,
    });
    if (!response.ok || !isJson(response)) return failure(response);
    const result = (await response.json()) as Record<string, unknown>;
    return { ok: true, updatedAt: text(result.updatedAt) ?? '', hasPrevious: result.hasPrevious === true, pack: result.pack };
  } catch {
    return { ok: false, message: 'Không kết nối được máy chủ, chưa lưu.' };
  }
}

export function saveServerRecord(fetcher: Fetcher, pack: AdminPack, baseUpdatedAt: string | null): Promise<SaveResult> {
  return send(fetcher, ADMIN_API, 'PUT', JSON.stringify({ pack, baseUpdatedAt }));
}

export function restoreServerRecord(fetcher: Fetcher): Promise<SaveResult> {
  return send(fetcher, ADMIN_RESTORE_API, 'POST');
}
