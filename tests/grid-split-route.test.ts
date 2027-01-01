import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { TOOLS } from '../src/data/tools';

const ROUTE = '/instagram-grid-splitter/';

describe('Instagram grid splitter route (AC-5)', () => {
  it('is listed once', () => {
    expect(TOOLS.filter((t) => t.href === ROUTE)).toHaveLength(1);
  });
  describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built site', () => {
    it('is in the sitemap once with a matching canonical', () => {
      expect(readFileSync('dist/sitemap-0.xml', 'utf8').split(`<loc>https://sizetune.com${ROUTE}</loc>`).length - 1).toBe(1);
      expect(readFileSync(`dist${ROUTE}index.html`, 'utf8')).toContain(`<link rel="canonical" href="https://sizetune.com${ROUTE}"`);
    });
  });
});
