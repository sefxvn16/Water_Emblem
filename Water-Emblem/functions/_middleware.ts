// Cloudflare Pages runs this in front of every file of the hosted game (PLAN item 184).
// The logic lives in server/darkoiGate.ts so it can be tested without Cloudflare.
import { handleRequest, type GateEnv } from '../server/darkoiGate';

interface PagesContext {
  request: Request;
  env: GateEnv;
  next: () => Promise<Response>;
}

export const onRequest = (context: PagesContext): Promise<Response> =>
  handleRequest(context.request, context.env, () => context.next(), {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    crypto,
  });
