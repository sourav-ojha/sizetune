// FEATURE-053: exact-size ladder pages. AC-2 (copy), AC-3 (tranche size), AC-4 (sitemap + canonical).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { SIZE_LADDER, LADDER_ORDER, neighbours, wordCount, proseText } from '../src/data/sizeLadder';
import { TOOLS, relatedTools } from '../src/data/tools';

describe('size ladder copy (AC-2)', () => {
  it.each(SIZE_LADDER.map((p) => [p.slug, p] as const))('%s has 300+ words of its own prose', (_s, p) => {
    expect(wordCount(proseText(p))).toBeGreaterThanOrEqual(300);
  });

  it('titles, H1s and descriptions are unique across ladder pages and the existing size pages', () => {
    const existing = ['20kb', '50kb', '100kb'].map((s) => readFileSync(`src/pages/resize-image-to-${s}.astro`, 'utf8'));
    const oldTitles = existing.map((src) => src.match(/const title = '([^']+)'/)![1]);
    for (const f of ['title', 'h1', 'description'] as const) {
      const values = SIZE_LADDER.map((p) => p[f]);
      expect(new Set(values).size, f).toBe(values.length);
    }
    for (const p of SIZE_LADDER) expect(oldTitles).not.toContain(p.title);
  });

  it('no paragraph is shared between two pages (copy is size-specific, not boilerplate)', () => {
    const seen = new Map<string, string>();
    for (const p of SIZE_LADDER) {
      for (const para of proseText(p).split('\n').filter((l) => l.split(/\s+/).length > 8)) {
        expect(seen.get(para), `${p.slug} repeats ${seen.get(para)}`).toBeUndefined();
        seen.set(para, p.slug);
      }
    }
  });

  it('each page has its own page file that renders the shared template for its slug', () => {
    for (const p of SIZE_LADDER) {
      const file = `src/pages/${p.slug}.astro`;
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file, 'utf8')).toContain(`slug="${p.slug}"`);
    }
  });
});

describe('size ladder rollout (AC-3)', () => {
  it('ships exactly the first tranche: 10, 15, 25, 30, 40 KB and 1, 2 MB', () => {
    expect(SIZE_LADDER.map((p) => p.slug)).toEqual([
      'resize-image-to-10kb', 'resize-image-to-15kb', 'resize-image-to-25kb', 'resize-image-to-30kb',
      'resize-image-to-40kb', 'resize-image-to-1mb', 'resize-image-to-2mb',
    ]);
  });
});

describe('size ladder discovery (FR-4)', () => {
  it('every page on the ladder is in the hub data and links both ways to its neighbours', () => {
    const hrefs = new Set(TOOLS.map((t) => t.href));
    for (const href of LADDER_ORDER) {
      expect(hrefs.has(href), href).toBe(true);
      const rel = relatedTools(href).map((t) => t.href);
      for (const n of neighbours(href.replaceAll('/', ''))) expect(rel, `${href} related`).toContain(n);
    }
  });

  it('neighbours step along the whole ladder, including existing pages, and stop at the ends', () => {
    expect(neighbours('resize-image-to-25kb')).toEqual(['/resize-image-to-20kb/', '/resize-image-to-30kb/']);
    expect(neighbours('resize-image-to-10kb')).toEqual(['/resize-image-to-15kb/']);
    expect(neighbours('resize-image-to-2mb')).toEqual(['/resize-image-to-1mb/']);
  });
});

describe.skipIf(!existsSync('dist/sitemap-0.xml'))('size ladder build output (AC-4)', () => {
  const sitemap = existsSync('dist/sitemap-0.xml') ? readFileSync('dist/sitemap-0.xml', 'utf8') : '';
  it.each(SIZE_LADDER.map((p) => [p.slug] as const))('%s is in the sitemap once with a matching canonical', (slug) => {
    const url = `https://sizetune.com/${slug}/`;
    expect(sitemap.split(`<loc>${url}</loc>`).length - 1).toBe(1);
    const html = readFileSync(`dist/${slug}/index.html`, 'utf8');
    expect(html).toContain(`<link rel="canonical" href="${url}"`);
  });
});
