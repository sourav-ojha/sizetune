// FEATURE-055: format-pair converter pages. AC-3 (300+ unique words, unique title) and the wiring that keeps every page reachable.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CONVERTER_PAGES, converterProse } from '../src/data/converterPages';
import { DIMENSION_PAGES } from '../src/data/dimensionPages';
import { SIZE_LADDER } from '../src/data/sizeLadder';
import { TOOLS, relatedTools } from '../src/data/tools';

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

describe('converter page copy (AC-3)', () => {
  it('covers the five agreed slugs', () => {
    expect(CONVERTER_PAGES.map((p) => p.slug)).toEqual(['jpg-to-png', 'png-to-jpeg', 'webp-to-png', 'jpeg-to-jpg', 'image-to-jpg']);
  });

  it.each(CONVERTER_PAGES.map((p) => [p.slug, p] as const))('%s has 300+ words of its own prose', (_s, p) => {
    expect(words(converterProse(p))).toBeGreaterThanOrEqual(300);
  });

  it('titles, H1s and descriptions are unique across converter, dimension and KB pages', () => {
    const others = [...SIZE_LADDER, ...DIMENSION_PAGES].flatMap((p) => [p.title, p.h1, p.description]);
    for (const f of ['title', 'h1', 'description'] as const) {
      const values = CONVERTER_PAGES.map((p) => p[f]);
      expect(new Set(values).size, f).toBe(values.length);
      for (const v of values) expect(others).not.toContain(v);
    }
  });

  it('no paragraph is shared between two pages', () => {
    const seen = new Map<string, string>();
    for (const p of CONVERTER_PAGES) {
      for (const para of converterProse(p).split('\n').filter((l) => words(l) > 8)) {
        expect(seen.get(para), `${p.slug} repeats ${seen.get(para)}`).toBeUndefined();
        seen.set(para, p.slug);
      }
    }
  });

  it('each page that turns transparency into JPEG says so, and out-of-scope formats are only named as refused', () => {
    for (const p of CONVERTER_PAGES.filter((c) => c.format === 'jpeg')) expect(converterProse(p), p.slug).toMatch(/white/i);
    for (const p of CONVERTER_PAGES) expect(converterProse(p), p.slug).not.toMatch(/HEIC (is|are) supported|supports? (HEIC|SVG|ICO)/i);
  });
});

describe('converter page wiring', () => {
  it('each page has a page file for its slug, a hub entry, and neighbour links that resolve', () => {
    const hrefs = new Set(TOOLS.map((t) => t.href));
    for (const p of CONVERTER_PAGES) {
      expect(readFileSync(`src/pages/${p.slug}.astro`, 'utf8')).toContain(`slug="${p.slug}"`);
      expect(hrefs.has(`/${p.slug}/`), p.slug).toBe(true);
      expect(relatedTools(`/${p.slug}/`).length).toBeGreaterThanOrEqual(2);
      expect(p.near.length, p.slug).toBeGreaterThanOrEqual(3);
      for (const n of p.near) expect(existsSync(`src/pages${n.replace(/\/$/, '')}.astro`), n).toBe(true);
    }
  });

  it('every page uses the shared JSON-LD helper and its own canonical path', () => {
    const src = readFileSync('src/components/ConverterPage.astro', 'utf8');
    expect(src).toContain('webApplicationLd(');
    expect(src).toContain('path={path}');
  });
});

describe.skipIf(!existsSync('dist/sitemap-0.xml'))('converter pages build output', () => {
  const sitemap = existsSync('dist/sitemap-0.xml') ? readFileSync('dist/sitemap-0.xml', 'utf8') : '';
  it.each(CONVERTER_PAGES.map((p) => [p.slug] as const))('%s is in the sitemap once with a matching canonical and JSON-LD', (slug) => {
    const url = `https://sizetune.com/${slug}/`;
    expect(sitemap.split(`<loc>${url}</loc>`).length - 1).toBe(1);
    const html = readFileSync(`dist/${slug}/index.html`, 'utf8');
    expect(html).toContain(`<link rel="canonical" href="${url}"`);
    expect(html).toContain('application/ld+json');
  });
});
