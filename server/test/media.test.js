// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { rangeAsset } from '../src/media.js';

const body = new Uint8Array(Array.from({ length: 100 }, (_, i) => i));
const mp4 = () => new Response(body, { headers: { 'content-type': 'video/mp4', etag: '"x"' } });
const req = (range) => new Request('https://reversi.yanchen.app/media/a.mp4', range ? { headers: { range } } : {});

describe('rangeAsset', () => {
  it('closed range answers 206 with Content-Range and only those bytes', async () => {
    const res = await rangeAsset(req('bytes=0-9'), mp4());
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 0-9/100');
    expect(res.headers.get('content-length')).toBe('10');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('content-type')).toBe('video/mp4');
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('open-ended, suffix and over-long ranges are clamped to the file', async () => {
    expect((await rangeAsset(req('bytes=90-'), mp4())).headers.get('content-range')).toBe('bytes 90-99/100');
    expect((await rangeAsset(req('bytes=-5'), mp4())).headers.get('content-range')).toBe('bytes 95-99/100');
    expect((await rangeAsset(req('bytes=95-500'), mp4())).headers.get('content-range')).toBe('bytes 95-99/100');
  });

  it('range starting past the end answers 416', async () => {
    const res = await rangeAsset(req('bytes=100-'), mp4());
    expect(res.status).toBe(416);
    expect(res.headers.get('content-range')).toBe('bytes */100');
  });

  it('no Range header keeps the full body and advertises Accept-Ranges', async () => {
    const res = await rangeAsset(req(), mp4());
    expect(res.status).toBe(200);
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect((await res.arrayBuffer()).byteLength).toBe(100);
  });

  it('non-200 responses and multi-range or malformed requests pass through as full responses', async () => {
    const missing = new Response('nf', { status: 404 });
    expect(await rangeAsset(req('bytes=0-1'), missing)).toBe(missing);
    expect((await rangeAsset(req('bytes=0-1,5-6'), mp4())).status).toBe(200);
    expect((await rangeAsset(req('bytes=9-3'), mp4())).status).toBe(200);
    expect((await rangeAsset(req('items=0-1'), mp4())).status).toBe(200);
  });
});
