// FEATURE-057: adjust and fun-filter landing pages. AC-2 (300+ unique words, unique title) and the wiring that keeps every page reachable.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { EFFECT_PAGES, effectProse } from '../src/data/effectPages';
import { CONVERTER_PAGES } from '../src/data/converterPages';
import { DIMENSION_PAGES } from '../src/data/dimensionPages';
import { SIZE_LADDER } from '../src/data/sizeLadder';
import { TOOLS, relatedTools } from '../src/data/tools';
import { adjustBrightness, adjustContrast, deepFry, motionBlur, type Pixels } from '../src/lib/effects';

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const row = (...v: number[]): Pixels => ({ width: v.length, height: 1, data: Uint8ClampedArray.from(v.flatMap((g) => [g, g, g, 255])) });
const greys = (p: Pixels) => Array.from(p.data).filter((_, i) => i % 4 === 0);

describe('effect page copy (AC-2)', () => {
  it('covers the four agreed slugs', () => {
    expect(EFFECT_PAGES.map((p) => p.slug)).toEqual(['adjust-image-contrast', 'adjust-image-brightness', 'motion-blur-image', 'deep-fry-image']);
  });

  it.each(EFFECT_PAGES.map((p) => [p.slug, p] as const))('%s has 300+ words of its own prose', (_s, p) => {
    expect(words(effectProse(p))).toBeGreaterThanOrEqual(300);
  });

  it('titles, H1s and descriptions are unique across all landing pages', () => {
    const others = [...SIZE_LADDER, ...DIMENSION_PAGES, ...CONVERTER_PAGES].flatMap((p) => [p.title, p.h1, p.description]);
    for (const f of ['title', 'h1', 'description'] as const) {
      const values = EFFECT_PAGES.map((p) => p[f]);
      expect(new Set(values).size, f).toBe(values.length);
      for (const v of values) expect(others).not.toContain(v);
    }
  });

  it('no paragraph is shared between two effect pages', () => {
    const seen = new Map<string, string>();
    for (const p of EFFECT_PAGES) {
      for (const para of effectProse(p).split('\n').filter((l) => words(l) > 8)) {
        expect(seen.get(para), `${p.slug} repeats ${seen.get(para)}`).toBeUndefined();
        seen.set(para, p.slug);
      }
    }
  });

  it('the measured examples quoted in the copy are what the functions really produce', () => {
    const contrast = row(90, 120, 170); adjustContrast(contrast, 30);
    expect(greys(contrast)).toEqual([58, 113, 205]);
    expect(effectProse(EFFECT_PAGES[0])).toContain('58, 113 and 205');
    const bright = row(60, 100, 200); adjustBrightness(bright, 25);
    expect(greys(bright)).toEqual([124, 164, 255]);
    expect(effectProse(EFFECT_PAGES[1])).toContain('124, 164 and 255');
    const line = row(...Array.from({ length: 41 }, (_, i) => (i === 20 ? 255 : 0))); motionBlur(line, 21);
    expect(greys(line).filter((v) => v === 12)).toHaveLength(21);
    expect(effectProse(EFFECT_PAGES[2])).toContain('21 pixels in a row, each with a brightness of 12');
    const ramp = row(...Array.from({ length: 256 }, (_, i) => i)); deepFry(ramp, 60);
    expect(new Set(greys(ramp)).size).toBe(43);
    expect(effectProse(EFFECT_PAGES[3])).toContain('Only 43 different steps');
  });
});

describe('effect page wiring', () => {
  it('each page has a page file for its slug, a hub entry, and neighbour links that resolve', () => {
    const hrefs = new Set(TOOLS.map((t) => t.href));
    for (const p of EFFECT_PAGES) {
      expect(readFileSync(`src/pages/${p.slug}.astro`, 'utf8')).toContain(`slug="${p.slug}"`);
      expect(hrefs.has(`/${p.slug}/`), p.slug).toBe(true);
      expect(relatedTools(`/${p.slug}/`).length).toBeGreaterThanOrEqual(2);
      expect(p.near.length, p.slug).toBeGreaterThanOrEqual(3);
      for (const n of p.near) expect(existsSync(`src/pages${n.replace(/\/$/, '')}.astro`), n).toBe(true);
    }
  });

  it('the shared template uses the shared JSON-LD helper and its own canonical path', () => {
    const src = readFileSync('src/components/EffectPage.astro', 'utf8');
    expect(src).toContain('webApplicationLd(');
    expect(src).toContain('path={path}');
  });
});

describe.skipIf(!existsSync('dist/sitemap-0.xml'))('effect pages build output', () => {
  const sitemap = existsSync('dist/sitemap-0.xml') ? readFileSync('dist/sitemap-0.xml', 'utf8') : '';
  it.each(EFFECT_PAGES.map((p) => [p.slug] as const))('%s is in the sitemap once with a matching canonical and JSON-LD', (slug) => {
    const url = `https://sizetune.com/${slug}/`;
    expect(sitemap.split(`<loc>${url}</loc>`).length - 1).toBe(1);
    const html = readFileSync(`dist/${slug}/index.html`, 'utf8');
    expect(html).toContain(`<link rel="canonical" href="${url}"`);
    expect(html).toContain('application/ld+json');
  });
});
