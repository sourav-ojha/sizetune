import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { buildPdf, type PdfImage } from '../src/lib/pdf-images';
import { MAX_FIT_BUILDS, fitPdf, parseLimit } from '../src/lib/pdf-target';

/** Stand-in pictures: only their size matters. The "PDF" is the pictures plus a fixed overhead. */
function fake(sizes: number[], { overhead = 1000, floor = 0 } = {}) {
  const asked: Array<[number, number]> = [];
  let builds = 0;
  return {
    asked,
    builds: () => builds,
    input: (maxBytes: number) => ({
      pages: sizes.map((size, id) => ({ id, size })), maxBytes, sizeOf: (p: { size: number }) => p.size,
      build: async (ps: Array<{ size: number }>) => { builds++; return new Uint8Array(overhead + ps.reduce((n, p) => n + p.size, 0)); },
      shrink: async (id: number, cap: number) => { asked.push([id, cap]); return { id, size: Math.max(floor, Math.min(sizes[id], cap)) }; },
    }),
  };
}

describe('fitPdf', () => {
  it('AC-1: a PDF that already fits is built once and no picture is reduced', async () => {
    const f = fake([40_000, 30_000]);
    const r = await fitPdf(f.input(100_000));
    expect([r.met, r.pdf.length, f.builds(), f.asked.length]).toEqual([true, 71_000, 1, 0]);
  });
  it('AC-1: the limit is checked on the finished file, so pictures that sum under it are still reduced', async () => {
    const f = fake([60_000, 39_500]); // 99,500 of pictures, 100,500 as a file
    const r = await fitPdf(f.input(100_000));
    expect(r.met).toBe(true);
    expect(r.pdf.length).toBeLessThanOrEqual(100_000);
  });
  it('AC-1: only the large picture is reduced when the small one fits its share', async () => {
    const f = fake([5_000, 500_000]);
    const r = await fitPdf(f.input(100_000));
    expect(r.met).toBe(true);
    expect(f.asked.map(([id]) => id)).toEqual([1]);
    expect(r.pages[0].size).toBe(5_000);
    expect(r.pdf.length).toBeGreaterThan(95_000); // not shrunk far below what was allowed
  });
  it('AC-1: when one picture cannot shrink, the others give up more room', async () => {
    const sizes = [50_000, 300_000];
    const f = fake(sizes);
    const input = f.input(80_000);
    const r = await fitPdf({ ...input, shrink: async (id, cap) => (id === 0 ? { id, size: 50_000 } : input.shrink(id, cap)) });
    expect(r.met).toBe(true);
    expect(r.pages[1].size).toBeLessThanOrEqual(29_000);
  });
  it('AC-1: a limit that cannot be met is reported with the smallest size, after a bounded number of attempts', async () => {
    const f = fake([200_000, 200_000, 200_000], { floor: 9_000 });
    const r = await fitPdf(f.input(10_000));
    expect([r.met, r.pdf.length]).toEqual([false, 28_000]);
    expect(f.builds()).toBeLessThanOrEqual(MAX_FIT_BUILDS);
  });
  it('AC-1: the attempts are capped even if the file never gets small enough, and the last one asks for the minimum', async () => {
    const f = fake([100_000]);
    let builds = 0;
    const r = await fitPdf({ ...f.input(50_000), build: async () => { builds++; return new Uint8Array(60_000); } });
    expect([r.met, builds]).toEqual([false, MAX_FIT_BUILDS]);
    expect(f.asked.at(-1)).toEqual([0, 1]);
  });
  it('AC-1, AC-2, AC-3: two real pictures fit 100 KB, one per page, in order and in shape', async () => {
    const noise = (w: number, h: number) => { const raw = Buffer.alloc(w * h * 3); let s = 1; for (let i = 0; i < raw.length; i++) { s = (s * 48271) % 2147483647; raw[i] = s & 255; } return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer(); };
    const sources = [await noise(600, 300), await noise(300, 600)];
    const encode = async (i: number, scale: number): Promise<PdfImage> => {
      const meta = await sharp(sources[i]).metadata();
      const { data, info } = await sharp(sources[i]).resize(Math.round(meta.width! * scale)).jpeg({ quality: 70 }).toBuffer({ resolveWithObject: true });
      return { jpeg: new Uint8Array(data), width: info.width, height: info.height };
    };
    const pages = [await encode(0, 1), await encode(1, 1)];
    const r = await fitPdf({
      pages, maxBytes: 100_000, sizeOf: (p) => p.jpeg.length,
      build: (ps) => buildPdf(ps, { pageSize: 'fit', orientation: 'portrait', margin: 'none' }),
      shrink: async (i, cap) => { let s = 1, p = pages[i]; while (p.jpeg.length > cap && s > 0.1) p = await encode(i, (s *= 0.9)); return p; },
    });
    expect(r.met).toBe(true);
    expect(r.pdf.length).toBeLessThanOrEqual(100_000);
    const doc = await PDFDocument.load(r.pdf);
    expect(doc.getPages().map((p) => Math.round((p.getSize().width / p.getSize().height) * 10) / 10)).toEqual([2, 0.5]);
  });
});

describe('parseLimit (AC-1: 1 KB = 1,000 bytes)', () => {
  it('an empty field means no limit; a number is counted in thousands of bytes', () => {
    expect(parseLimit('  ')).toEqual({ kind: 'none' });
    expect(parseLimit('100')).toEqual({ kind: 'ok', kb: 100, bytes: 100_000 });
    expect(parseLimit('99.5 KB')).toEqual({ kind: 'ok', kb: 99.5, bytes: 99_500 });
  });
  it('refuses values that are not a size from 1 to 50,000 KB', () => {
    for (const raw of ['abc', '0', '-5', '1,5', '1e3', '50001']) expect(parseLimit(raw).kind, raw).toBe('bad');
  });
});
