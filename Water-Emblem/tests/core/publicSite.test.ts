// PLAN item 214: the hosted game is public; only /admin and /api/admin/* are guarded.
import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import { routeSite } from '../../server/publicSite';

const game = async () => new Response('game', { status: 200 });
const deps = { now: () => 0, fetch: async () => { throw new Error('no network'); }, crypto: webcrypto as unknown as Crypto };
const route = (url: string) => routeSite(new Request(url), {}, game, deps);

describe('hosted site routing', () => {
  it('serves the game and its files to anyone, on every host, with no sign-in', async () => {
    for (const url of ['https://we.darkoi.com/', 'https://we.darkoi.com/assets/app.js', 'https://water-emblem.pages.dev/', 'https://we.darkoi.com/api/content']) {
      const res = await route(url);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('game');
    }
  });

  it('keeps the admin page and its API closed without an Access token', async () => {
    for (const path of ['/admin', '/api/admin/content']) {
      const res = await route(`https://we.darkoi.com${path}`);
      expect(res.status).toBe(503);
      expect(await res.text()).not.toBe('game');
    }
  });

  it('moves admin addresses on other hosts to we.darkoi.com, where Access guards them', async () => {
    const res = await route('https://water-emblem.pages.dev/api/admin/content?x=1');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('https://we.darkoi.com/api/admin/content?x=1');
  });
});
