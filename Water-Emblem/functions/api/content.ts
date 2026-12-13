// GET /api/content: the admin record for the game to start with (PLAN item 210).
// The game is public (PLAN item 214), so any visitor may read the admin record the game starts with.
import { contentResponse, type ContentEnv } from '../../server/contentApi';

interface PagesContext {
  request: Request;
  env: ContentEnv;
}

export const onRequest = (context: PagesContext): Promise<Response> => contentResponse(context.request, context.env);
