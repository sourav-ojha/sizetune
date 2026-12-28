import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { TOOLS, relatedTools } from '../src/data/tools';

const ROUTE = '/remove-exif-data/';

describe('remove EXIF data route (AC-5, AC-6)', () => {
  it('is one page with no per-keyword variant, listed once in the convert family with related tools', () => {
    expect(readdirSync('src/pages').filter((f) => /exif|metadata|gps/i.test(f))).toEqual(['exif-viewer.astro', 'remove-exif-data.astro']); // the viewer only reads (FEATURE-048)
    expect(TOOLS.filter((t) => t.href === ROUTE)).toHaveLength(1);
    expect(TOOLS.find((t) => t.href === ROUTE)!.family).toBe('convert');
    expect(relatedTools(ROUTE).length).toBeGreaterThanOrEqual(2);
  });
  describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built site', () => {
    it('is in the sitemap once, with a matching canonical, and no variant is built', () => {
      const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
      expect(sitemap.split(`<loc>https://sizetune.com${ROUTE}</loc>`).length - 1).toBe(1);
      expect(readFileSync(`dist${ROUTE}index.html`, 'utf8')).toContain(`<link rel="canonical" href="https://sizetune.com${ROUTE}"`);
      expect(existsSync('dist/remove-gps-from-photo/index.html')).toBe(false);
    });
  });
});
