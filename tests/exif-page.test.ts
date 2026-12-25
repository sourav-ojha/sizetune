import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { TOOLS, relatedTools } from '../src/data/tools';
import { page } from './page-copy';

const ROUTE = '/exif-viewer/';

describe('EXIF viewer and compare page (FEATURE-048)', () => {
  it('AC-1: one page mounts it, with both modes, and no page or hub entry exists per mode', () => {
    const pages = readdirSync('src/pages', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(astro|mdx?)$/.test(f));
    expect(pages.filter((f) => /components\/ExifViewer/.test(readFileSync(`src/pages/${f}`, 'utf8')))).toEqual(['exif-viewer.astro']);
    expect(pages.filter((f) => /viewer|compare|slider/i.test(f))).toEqual(['exif-viewer.astro']);
    expect(TOOLS.filter((t) => /viewer|compare|slider/i.test(t.href)).map((t) => t.href)).toEqual([ROUTE]);
    const html = readFileSync(`dist${ROUTE}index.html`, 'utf8');
    expect([...html.matchAll(/role="tab"[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['Metadata', 'Compare']);
  });

  it('FR-9: the viewer and the metadata remover link to each other in their text and as related tools', () => {
    for (const [from, to] of [[ROUTE, '/remove-exif-data/'], ['/remove-exif-data/', ROUTE]]) {
      expect(page(from).around(to).some((t) => t.length > 80), `${from} explains ${to}`).toBe(true);
      expect(relatedTools(from).map((t) => t.href)).toContain(to);
    }
  });

  it('AC-4, FR-8: the page says nothing is uploaded, before any script runs, and links to no map', () => {
    expect(page(ROUTE).text).toContain('Nothing is uploaded.');
    expect(page(ROUTE).links.filter((l) => /^https?:|^geo:/.test(l.href))).toEqual([]);
    expect(readFileSync('src/components/ExifViewer.tsx', 'utf8')).not.toMatch(/https?:|geo:|dangerouslySetInnerHTML|innerHTML/);
  });
});
