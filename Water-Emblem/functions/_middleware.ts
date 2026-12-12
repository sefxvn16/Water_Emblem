// Cloudflare Pages runs this in front of every file of the hosted game.
// /admin and /api/admin/* are the owner's admin page: Cloudflare Access guards them and
// server/adminApi.ts checks the Access token itself (PLAN item 210). Everything else goes
// through the Darkoi sign-in gate (PLAN item 184). The logic lives in server/ so it can be
// tested without Cloudflare.
import { handleRequest, type GateEnv } from '../server/darkoiGate';
import { adminAssetAllowed, handleAdmin, type AdminEnv } from '../server/adminApi';
import { GAME_ORIGIN } from '../server/darkoiAccounts';
import { isAdminPath } from '../src/content/adminPaths';
import { embedRecord } from '../server/contentApi';

interface PagesContext {
  request: Request;
  env: GateEnv & AdminEnv;
  next: () => Promise<Response>;
}

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const url = new URL(context.request.url);
  const adminDeps = { now: () => Date.now() };
  // Other hosts (water-emblem.pages.dev) still go to the gate, which sends them to we.darkoi.com.
  if (url.origin === GAME_ORIGIN && isAdminPath(url.pathname)) {
    return handleAdmin(context.request, context.env, () => context.next(), adminDeps);
  }
  // The admin page's scripts and pictures, for the owner signed in to Access without a Darkoi session.
  if (url.origin === GAME_ORIGIN && await adminAssetAllowed(context.request, context.env, adminDeps)) {
    const asset = await context.next();
    const out = new Response(asset.body, asset);
    out.headers.set('Cache-Control', 'private, no-cache');
    return out;
  }
  // Pages the gate lets through carry the admin record, so the game starts with it.
  return handleRequest(context.request, context.env, async () => embedRecord(await context.next(), context.env), {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    crypto,
  });
};
