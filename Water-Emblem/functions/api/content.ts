// GET /api/content: the admin record for the game to start with (PLAN item 210).
// The sign-in gate (functions/_middleware.ts) runs first, so only allowed, signed-in players reach this.
import { contentResponse, type ContentEnv } from '../../server/contentApi';

interface PagesContext {
  request: Request;
  env: ContentEnv;
}

export const onRequest = (context: PagesContext): Promise<Response> => contentResponse(context.request, context.env);
