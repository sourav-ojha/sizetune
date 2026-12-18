// FEATURE-054: standard-dimension pages. AC-1 (preset reaches the tool), AC-2 (copy), AC-3 (no unsourced "official" claim).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { DIMENSION_PAGES, dimensionProse, compute } from '../src/data/dimensionPages';
import { SIZE_LADDER } from '../src/data/sizeLadder';
import { TOOLS, relatedTools } from '../src/data/tools';
import { buildOptions, defaultForm } from '../src/components/tool/options';

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const page = (slug: string) => DIMENSION_PAGES.find((p) => p.slug === slug)!;

describe('dimension page presets (AC-1)', () => {
  it('the 600 x 600 page presets 600 x 600 px with no DPI tag', () => {
    const p = page('resize-image-to-600x600-pixel');
    expect([p.width, p.height, p.unit, p.dpi]).toEqual([600, 600, 'px', '']);
  });

  it.each([
    ['resize-image-to-a4-size', 2480, 3508],
    ['resize-signature-to-6x2-cm', 709, 236],
    ['resize-signature-to-50x20-mm', 591, 236],
    ['resize-image-to-2x2-inch', 600, 600],
    ['resize-image-to-4x6-inch', 1200, 1800],
  ])('%s presets a print size that the tool turns into %i x %i px at 300 DPI', (slug, w, h) => {
    const p = page(slug);
    expect(p.dpi).toBe('300');
    const built = buildOptions(defaultForm({ noLimit: true, width: String(p.width), height: String(p.height), unit: p.unit, dpi: p.dpi }));
    expect(built.ok && [built.options.width, built.options.height]).toEqual([w, h]);
  });

  it('the measured fit example is what the engine computes (4000 x 3000 photo into 600 x 600 keeps the whole picture)', () => {
    const c = compute(600, 600, 'px', 300, 4000, 3000);
    expect([c.fitW, c.fitH]).toEqual([600, 450]);
    expect(readFileSync('src/data/dimensionPages.ts', 'utf8')).toContain('${n(P600.fitW)} x ${n(P600.fitH)}');
  });
});

describe('dimension page copy (AC-2)', () => {
  it.each(DIMENSION_PAGES.map((p) => [p.slug, p] as const))('%s has 300+ words of its own prose', (_s, p) => {
    expect(words(dimensionProse(p))).toBeGreaterThanOrEqual(300);
  });

  it('titles, H1s and descriptions are unique across these pages and the KB size pages', () => {
    const others = SIZE_LADDER.flatMap((p) => [p.title, p.h1, p.description]);
    for (const f of ['title', 'h1', 'description'] as const) {
      const values = DIMENSION_PAGES.map((p) => p[f]);
      expect(new Set(values).size, f).toBe(values.length);
      for (const v of values) expect(others).not.toContain(v);
    }
  });

  it('no paragraph is shared between two pages', () => {
    const seen = new Map<string, string>();
    for (const p of DIMENSION_PAGES) {
      for (const para of dimensionProse(p).split('\n').filter((l) => words(l) > 8)) {
        expect(seen.get(para), `${p.slug} repeats ${seen.get(para)}`).toBeUndefined();
        seen.set(para, p.slug);
      }
    }
  });

  it('every page has a page file for its slug, a hub entry, and nearby links that resolve both ways', () => {
    const hrefs = new Set(TOOLS.map((t) => t.href));
    for (const p of DIMENSION_PAGES) {
      expect(readFileSync(`src/pages/${p.slug}.astro`, 'utf8')).toContain(`slug="${p.slug}"`);
      expect(hrefs.has(`/${p.slug}/`), p.slug).toBe(true);
      expect(relatedTools(`/${p.slug}/`).length).toBeGreaterThanOrEqual(2);
      for (const n of p.near) expect(existsSync(`src/pages${n.replace(/\/$/, '')}.astro`), n).toBe(true);
    }
  });
});

describe('dimension page claims (AC-3)', () => {
  it('no copy says a size is official, mandatory or tied to an authority (no source is cited anywhere)', () => {
    const banned = /\b(official(ly)?|mandatory|government|embassy|passport|visa|regulation)\b/i;
    for (const p of DIMENSION_PAGES) {
      const text = [p.title, p.h1, p.description, p.lead, dimensionProse(p)].join('\n');
      expect(text.match(banned)?.[0], p.slug).toBeUndefined();
    }
  });

  it('each page says plainly that it does not claim a form requires the size', () => {
    for (const p of DIMENSION_PAGES) expect(dimensionProse(p), p.slug).toMatch(/We do not (say|state|claim)/);
  });
});

describe.skipIf(!existsSync('dist/sitemap-0.xml'))('dimension pages build output', () => {
  const sitemap = existsSync('dist/sitemap-0.xml') ? readFileSync('dist/sitemap-0.xml', 'utf8') : '';
  it.each(DIMENSION_PAGES.map((p) => [p.slug] as const))('%s is in the sitemap once with a matching canonical', (slug) => {
    const url = `https://sizetune.com/${slug}/`;
    expect(sitemap.split(`<loc>${url}</loc>`).length - 1).toBe(1);
    expect(readFileSync(`dist/${slug}/index.html`, 'utf8')).toContain(`<link rel="canonical" href="${url}"`);
  });
});
