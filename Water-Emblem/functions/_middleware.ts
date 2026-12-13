// Cloudflare Pages runs this in front of every file of the hosted site.
// The game is public; only /admin and /api/admin/* are guarded, and /auth/* plus /api/saves/*
// are the optional Darkoi sign-in for cloud saves (PLAN items 210, 214, 215).
// The logic lives in server/ so it can be tested without Cloudflare.
import { routeSite, type SiteEnv } from '../server/publicSite';

interface PagesContext {
  request: Request;
  env: SiteEnv;
  next: () => Promise<Response>;
}

export const onRequest = (context: PagesContext): Promise<Response> =>
  routeSite(context.request, context.env, () => context.next(), {
    now: () => Date.now(),
    fetch: (input, init) => fetch(input, init),
    crypto,
  });
