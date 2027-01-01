import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { TOOLS, relatedTools } from '../src/data/tools';

const ROUTE = '/remove-exif-data/';

describe('remove EXIF data route (AC-5, AC-6)', () => {
  it('is listed once in the convert family with related tools', () => {
    expect(TOOLS.filter((t) => t.href === ROUTE)).toHaveLength(1);
    expect(TOOLS.find((t) => t.href === ROUTE)!.family).toBe('convert');
    expect(relatedTools(ROUTE).length).toBeGreaterThanOrEqual(2);
  });
  describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built site', () => {
    it('is in the sitemap once, with a matching canonical', () => {
      const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
      expect(sitemap.split(`<loc>https://sizetune.com${ROUTE}</loc>`).length - 1).toBe(1);
      expect(readFileSync(`dist${ROUTE}index.html`, 'utf8')).toContain(`<link rel="canonical" href="https://sizetune.com${ROUTE}"`);
    });
  });
});
