import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { TOOLS, relatedTools } from '../src/data/tools';

const ROUTES = ['/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/'];
const OTHERS_ALLOWED = ['image-to-pdf.astro']; // FEATURE-058

describe('PDF page tool routes (AC-8, AC-10)', () => {
  it('exactly the four routes exist as pages, with no per-keyword variant', () => {
    const pdfPages = readdirSync('src/pages').filter((f) => /pdf/i.test(f) && f.endsWith('.astro'));
    expect(pdfPages.sort()).toEqual([...ROUTES.map((r) => `${r.slice(1, -1)}.astro`), ...OTHERS_ALLOWED].sort());
    expect(existsSync('src/pages/extract-pages-from-pdf.astro')).toBe(false);
  });
  it('each route is in TOOLS once, in the pdf family, and links to the other PDF tools', () => {
    for (const r of ROUTES) {
      expect(TOOLS.filter((t) => t.href === r).length, r).toBe(1);
      expect(TOOLS.find((t) => t.href === r)!.family).toBe('pdf');
      const related = relatedTools(r).map((t) => t.href);
      for (const other of ROUTES.filter((o) => o !== r)) expect(related, r).toContain(other);
    }
  });
  describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built site', () => {
    const sitemap = existsSync('dist/sitemap-0.xml') ? readFileSync('dist/sitemap-0.xml', 'utf8') : '';
    it.each(ROUTES.map((r) => [r] as const))('%s is in the sitemap once, with a matching canonical', (r) => {
      const url = `https://sizetune.com${r}`;
      expect(sitemap.split(`<loc>${url}</loc>`).length - 1).toBe(1);
      expect(readFileSync(`dist${r}index.html`, 'utf8')).toContain(`<link rel="canonical" href="${url}"`);
    });
    it('no extract-pages variant route is built', () => expect(existsSync('dist/extract-pages-from-pdf/index.html')).toBe(false));
  });
});
