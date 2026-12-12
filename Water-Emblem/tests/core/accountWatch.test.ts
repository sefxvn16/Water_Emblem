// PLAN item 184: the open game reloads when the Darkoi sign-in gate refuses the player.
import { describe, expect, it } from 'vitest';
import { WATCH_INTERVAL_MS, startAccountWatch, type WatchHost } from '../../src/account/accountWatch';

function host(answers: Array<Response | Error>) {
  let reloads = 0;
  let tick: (() => void) | null = null;
  let visible: (() => void) | null = null;
  let cleared = false;
  let calls = 0;
  const h: WatchHost = {
    fetch: async () => {
      calls += 1;
      const a = answers.shift();
      if (!a || a instanceof Error) throw a ?? new Error('offline');
      return a;
    },
    reload: () => { reloads += 1; },
    setInterval: (fn, ms) => { expect(ms).toBe(WATCH_INTERVAL_MS); tick = fn; return 1; },
    clearInterval: () => { cleared = true; },
    onVisible: (fn) => { visible = fn; return () => { visible = null; }; },
  };
  return { h, get reloads() { return reloads; }, get calls() { return calls; }, get cleared() { return cleared; }, tick: () => tick?.(), show: () => visible?.() };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const gate = (status: number) => new Response(JSON.stringify({ state: 'x' }), { status, headers: { 'content-type': 'application/json' } });

describe('PLAN 184: account watch in the open game', () => {
  it('reloads the page when the gate refuses the player', async () => {
    const t = host([gate(200), gate(403)]);
    startAccountWatch(t.h);
    await flush();
    expect(t.reloads).toBe(0);
    t.tick();
    await flush();
    expect(t.reloads).toBe(1);
    expect(t.cleared).toBe(true);
  });

  it('stops for good where no gate runs (dev server, preview, CI)', async () => {
    const t = host([new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } })]);
    startAccountWatch(t.h);
    await flush();
    expect(t.cleared).toBe(true);
    t.show();
    await flush();
    expect(t.calls).toBe(1);
    expect(t.reloads).toBe(0);
  });

  it('a network error keeps the game open and keeps watching', async () => {
    const t = host([new Error('offline'), gate(401)]);
    startAccountWatch(t.h);
    await flush();
    expect(t.reloads).toBe(0);
    t.show();
    await flush();
    expect(t.reloads).toBe(1);
  });
});
