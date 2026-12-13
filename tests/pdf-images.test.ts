import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { layoutPage, buildPdf, PAGE_SIZES, MARGIN_PT, type PageSizeKey } from '../src/lib/pdf-images';

const jpeg = (w: number, h: number, rgb: [number, number, number] = [200, 30, 30]) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } } }).jpeg().toBuffer().then((b) => new Uint8Array(b));

describe('layoutPage (AC-11): the placed box stays inside the page and keeps the image shape', () => {
  const shapes: Array<[string, number, number]> = [['portrait', 300, 900], ['landscape', 1600, 400], ['square', 500, 500], ['tiny', 3, 2], ['very tall scan', 100, 1000]];
  for (const [name, w, h] of shapes) {
    it(`${name} ${w}x${h} stays inside the margins, centred, same shape, on every page size and orientation`, () => {
      const margin = MARGIN_PT.medium;
      for (const size of ['a4', 'letter', 'fit'] as PageSizeKey[]) for (const orientation of ['portrait', 'landscape'] as const) {
        const L = layoutPage({ imageW: w, imageH: h, pageSize: size, orientation, margin: 'medium' });
        const at = `${size} ${orientation}`;
        expect(L.box.x, at).toBeGreaterThanOrEqual(margin - 1e-6);
        expect(L.box.y, at).toBeGreaterThanOrEqual(margin - 1e-6);
        expect(L.box.x + L.box.w, at).toBeLessThanOrEqual(L.pageW - margin + 1e-6);
        expect(L.box.y + L.box.h, at).toBeLessThanOrEqual(L.pageH - margin + 1e-6);
        expect(Math.abs(L.box.w / L.box.h - w / h) / (w / h), at).toBeLessThan(1e-6);
        expect(L.box.x - margin, at).toBeCloseTo(L.pageW - margin - (L.box.x + L.box.w), 6);
        expect(L.box.y - margin, at).toBeCloseTo(L.pageH - margin - (L.box.y + L.box.h), 6);
      }
    });
  }
  it('A4 portrait and landscape swap the page sides; fit-to-image ignores orientation', () => {
    const p = layoutPage({ imageW: 400, imageH: 300, pageSize: 'a4', orientation: 'portrait', margin: 'none' });
    const l = layoutPage({ imageW: 400, imageH: 300, pageSize: 'a4', orientation: 'landscape', margin: 'none' });
    expect([p.pageW, p.pageH]).toEqual([PAGE_SIZES.a4.w, PAGE_SIZES.a4.h]);
    expect([l.pageW, l.pageH]).toEqual([PAGE_SIZES.a4.h, PAGE_SIZES.a4.w]);
    const f1 = layoutPage({ imageW: 400, imageH: 300, pageSize: 'fit', orientation: 'portrait', margin: 'none' });
    const f2 = layoutPage({ imageW: 400, imageH: 300, pageSize: 'fit', orientation: 'landscape', margin: 'none' });
    expect(f1).toEqual(f2);
  });
  it('a huge image on fit-to-image stays under the PDF page-size limit', () => {
    const L = layoutPage({ imageW: 40000, imageH: 30000, pageSize: 'fit', orientation: 'portrait', margin: 'none' });
    expect(Math.max(L.pageW, L.pageH)).toBeLessThanOrEqual(14400);
  });
});

describe('landscape photo on A4 portrait (AC-6)', () => {
  it('is fully visible, centred, not stretched, inside the margins', () => {
    const margin = MARGIN_PT.medium;
    const L = layoutPage({ imageW: 4000, imageH: 3000, pageSize: 'a4', orientation: 'portrait', margin: 'medium' });
    expect(L.box.w).toBeCloseTo(PAGE_SIZES.a4.w - 2 * margin, 6); // limited by width
    expect(L.box.h).toBeCloseTo(L.box.w * 0.75, 6);
    expect(L.box.y).toBeGreaterThan(margin); // vertically centred, not stuck to an edge
  });
});

describe('buildPdf (AC-1, AC-2): one page per image, in the given order', () => {
  const opts = { pageSize: 'fit' as const, orientation: 'portrait' as const, margin: 'none' as const };
  it('builds pages C, A, B when the list is ordered C, A, B (AC-1) and drops a removed image (AC-2)', async () => {
    const [a, b, c] = await Promise.all([jpeg(200, 100), jpeg(100, 200), jpeg(300, 300)]);
    const sizeOf = async (list: Array<{ jpeg: Uint8Array; width: number; height: number }>) => {
      const doc = await PDFDocument.load(await buildPdf(list, opts));
      return doc.getPages().map((p) => p.getSize().width / p.getSize().height);
    };
    const A = { jpeg: a, width: 200, height: 100 }, B = { jpeg: b, width: 100, height: 200 }, C = { jpeg: c, width: 300, height: 300 };
    expect(await sizeOf([C, A, B])).toEqual([1, 2, 0.5]);
    expect(await sizeOf([C, B])).toEqual([1, 0.5]); // A removed
  });
  it('refuses an empty list rather than producing an empty file', async () => {
    await expect(buildPdf([], opts)).rejects.toThrow(/no images/i);
  });
});

describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built page (AC-8)', () => {
  it('/image-to-pdf/ is in the sitemap once and the page has its own canonical', () => {
    const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
    expect(sitemap.split('<loc>https://sizetune.com/image-to-pdf/</loc>').length - 1).toBe(1);
    expect(readFileSync('dist/image-to-pdf/index.html', 'utf8')).toContain('<link rel="canonical" href="https://sizetune.com/image-to-pdf/"');
  });
});
