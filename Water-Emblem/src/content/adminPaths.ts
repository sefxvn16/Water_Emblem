// Addresses of the admin page and its server routes (PLAN item 210). Shared by the page and the server.
export const ADMIN_PATH = '/admin';
/** The admin page reads and writes the record here; Cloudflare Access and server/adminApi.ts guard it. */
export const ADMIN_API = '/api/admin/content';
/** Puts back the record saved before the last save. */
export const ADMIN_RESTORE_API = '/api/admin/content/restore';

/** True for every address the admin guard owns: the page and its API. */
export function isAdminPath(pathname: string): boolean {
  return pathname === ADMIN_PATH || pathname.startsWith(`${ADMIN_PATH}/`) || pathname === '/api/admin' || pathname.startsWith('/api/admin/');
}

/** Shared admin home for every Darkoi game, built in the Master-site repo. */
export const ADMIN_HOME_URL = 'https://ad.darkoi.com';
