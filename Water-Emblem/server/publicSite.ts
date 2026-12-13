// What runs in front of the hosted site (PLAN items 214, 215).
// The game is public (owner 2026-12-13: "vào trang thì chơi bình thường, chỉ có vào trang quản trị
// thì bị chặn"). /admin and /api/admin/* need the admin's Cloudflare Access sign-in; /auth/* and
// /api/saves/* are the optional Darkoi sign-in for cloud saves; everything else is served as is.
import { handleAdmin, type AdminDeps, type AdminEnv } from './adminApi';
import { GAME_ORIGIN } from './darkoiAccounts';
import type { GateDeps } from './darkoiGate';
import { handleAccount, isAccountPath, type AccountEnv } from './playerAccount';
import { isAdminPath } from '../src/content/adminPaths';

export type SiteEnv = AdminEnv & AccountEnv;
export type SiteDeps = AdminDeps & GateDeps;

export async function routeSite(request: Request, env: SiteEnv, next: () => Promise<Response>, deps: SiteDeps): Promise<Response> {
  const url = new URL(request.url);
  if (isAccountPath(url.pathname)) return handleAccount(request, env, deps);
  if (!isAdminPath(url.pathname)) return next();
  if (url.origin !== GAME_ORIGIN) {
    return new Response(null, { status: 308, headers: { Location: `${GAME_ORIGIN}${url.pathname}${url.search}` } });
  }
  return handleAdmin(request, env, next, deps);
}
