// PLAN item 210: the game reads the admin record before it starts (src/content/serverPack.ts).
import { describe, expect, it } from 'vitest';
import { loadServerPack, readServerAnswer } from '../../src/content/serverPack';
import { parseNumberInput } from '../../src/ui/contentAdmin/TuningFields';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('server pack at start-up (PLAN 210)', () => {
  it('tells a stored record, an empty server and no server apart', async () => {
    expect(await readServerAnswer(json(200, { pack: { format: 'x' }, updatedAt: 't' }))).toEqual({ state: 'pack', raw: { format: 'x' }, updatedAt: 't' });
    expect(await readServerAnswer(json(200, { pack: null }))).toEqual({ state: 'empty' });
    expect(await readServerAnswer(json(401, { pack: null }))).toEqual({ state: 'none' });
    expect(await readServerAnswer(new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }))).toEqual({ state: 'none' });
    expect(await readServerAnswer(json(200, { other: 1 }))).toEqual({ state: 'none' });
  });

  it('starts the game anyway when the server fails or does not answer in time', async () => {
    expect(await loadServerPack(async () => { throw new Error('offline'); })).toEqual({ state: 'none' });
    const never = (_input: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    });
    expect(await loadServerPack(never, 20)).toEqual({ state: 'none' });
  });

  it('reads number boxes: whole numbers, blank as empty, anything else as not a number', () => {
    expect(parseNumberInput(' 12 ')).toBe(12);
    expect(parseNumberInput('-5')).toBe(-5);
    expect(parseNumberInput('')).toBeNull();
    expect(parseNumberInput('-')).toBeNaN();
    expect(parseNumberInput('1.5')).toBeNaN();
  });
});

describe('admin page header (PLAN item 210)', () => {
  it('links back to the shared Darkoi admin home', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const React = await import('react');
    const { default: ContentAdmin } = await import('../../src/ui/contentAdmin/ContentAdmin');
    const html = renderToStaticMarkup(React.createElement(ContentAdmin));
    expect(html).toContain('href="https://ad.darkoi.com"');
    expect(html).toContain('Trang quản trị chung');
  });
});
