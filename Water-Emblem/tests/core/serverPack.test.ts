// PLAN item 210: the game reads the admin record that the server put into the page
// (src/content/serverPack.ts, server/contentApi.ts).
import { describe, expect, it } from 'vitest';
import { readEmbeddedRecord, RECORD_ELEMENT_ID } from '../../src/content/serverPack';
import { embedRecord } from '../../server/contentApi';
import { parseNumberInput } from '../../src/ui/contentAdmin/TuningFields';
import { makeAdminPack } from '../../src/core/content/adminPack';
import { emptyContentPack } from '../../src/core/content/contentPack';
import { emptyTuningPack } from '../../src/core/content/tuningPack';

const page = (text: string | null) => ({ getElementById: (id: string) => (id === RECORD_ELEMENT_ID && text !== null ? { textContent: text } : null) });
const store = (value: string | null) => ({ get: async () => value, put: async () => undefined });
const html = (body = '<html><head><title>W</title></head><body></body></html>', type = 'text/html; charset=utf-8', status = 200) =>
  new Response(body, { status, headers: { 'content-type': type, etag: '"x"' } });

describe('server record at start-up (PLAN 210)', () => {
  it('tells a stored record, an empty server and no server apart', () => {
    expect(readEmbeddedRecord(page(JSON.stringify({ pack: { format: 'x' }, updatedAt: 't' })))).toEqual({ state: 'pack', raw: { format: 'x' }, updatedAt: 't' });
    expect(readEmbeddedRecord(page(JSON.stringify({ pack: null, updatedAt: null })))).toEqual({ state: 'empty' });
    expect(readEmbeddedRecord(page(null))).toEqual({ state: 'none' });
    expect(readEmbeddedRecord(page('not json'))).toEqual({ state: 'none' });
    expect(readEmbeddedRecord(page(JSON.stringify({ other: 1 })))).toEqual({ state: 'none' });
    expect(readEmbeddedRecord(undefined)).toEqual({ state: 'none' });
  });

  it('starts the game anyway when the server has no storage or the response is not a page', async () => {
    const noStore = await embedRecord(html(), {});
    expect(await noStore.text()).not.toContain(RECORD_ELEMENT_ID);
    const script = await embedRecord(html('var a=1', 'text/javascript'), { WE_ADMIN_KV: store(null) });
    expect(await script.text()).toBe('var a=1');
    const missing = await embedRecord(html('', 'text/html', 404), { WE_ADMIN_KV: store(null) });
    expect(missing.status).toBe(404);
    const empty = await embedRecord(html(), { WE_ADMIN_KV: store(null) });
    expect(await empty.text()).toContain('{"pack":null,"updatedAt":null}</script></head>');
    expect(empty.headers.get('cache-control')).toBe('private, no-store');
    expect(empty.headers.get('etag')).toBeNull();
  });

  it('puts the record in a block that never runs and that text inside cannot close', async () => {
    const evil = '</script><script>alert(1)</script>';
    const pack = makeAdminPack({ ...emptyContentPack(), characters: { marth: { name: evil } } }, emptyTuningPack());
    const stored = JSON.stringify({ pack, updatedAt: '2026-12-12T00:00:00.000Z', updatedBy: 'owner@example.com' });
    const out = await (await embedRecord(html(), { WE_ADMIN_KV: store(stored) })).text();
    expect(out.match(/<script/g)).toHaveLength(1);
    expect(out).not.toContain('owner@example.com');
    const block = out.slice(out.indexOf('>', out.indexOf('<script')) + 1, out.indexOf('</script>'));
    const read = readEmbeddedRecord(page(block));
    expect(read).toMatchObject({ state: 'pack', updatedAt: '2026-12-12T00:00:00.000Z' });
    expect(read.state === 'pack' && (read.raw as typeof pack).content.characters.marth?.name).toBe(evil);
  });

  it('passes on nothing from a stored record that fails the pack check', async () => {
    const out = await (await embedRecord(html(), { WE_ADMIN_KV: store(JSON.stringify({ pack: { format: 'other' }, updatedAt: 't', updatedBy: 'a' })) })).text();
    expect(out).toContain('{"pack":null,"updatedAt":null}');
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
