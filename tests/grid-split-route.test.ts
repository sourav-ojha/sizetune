import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { TOOLS, relatedTools } from '../src/data/tools';

const ROUTE = '/instagram-grid-splitter/';

describe('Instagram grid splitter route (AC-5)', () => {
  it('is one page, listed once in the social family with related tools', () => {
    expect(readdirSync('src/pages').filter((f) => /grid-split/i.test(f))).toEqual(['instagram-grid-splitter.astro']);
    expect(TOOLS.filter((t) => t.href === ROUTE)).toHaveLength(1);
    expect(TOOLS.find((t) => t.href === ROUTE)!.family).toBe('social');
    expect(relatedTools(ROUTE).map((t) => t.href)).toEqual(['/instagram-image-resizer/', '/crop-shapes/', '/join-images/']);
  });
  describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built site', () => {
    it('is in the sitemap once with a matching canonical', () => {
      expect(readFileSync('dist/sitemap-0.xml', 'utf8').split(`<loc>https://sizetune.com${ROUTE}</loc>`).length - 1).toBe(1);
      expect(readFileSync(`dist${ROUTE}index.html`, 'utf8')).toContain(`<link rel="canonical" href="https://sizetune.com${ROUTE}"`);
    });
  });
});
