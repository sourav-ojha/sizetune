import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { TOOLS } from '../src/data/tools';
import { DUMMY_LIMITS } from '../src/lib/dummy-image';
import { page } from './page-copy';

const ROUTE = '/dummy-image-generator/';

describe('dummy image generator page (FEATURE-082)', () => {
  it('AC-17: is one page in the generators family, in the hub and once in the sitemap', () => {
    expect(TOOLS.filter((t) => t.href === ROUTE).map((t) => t.family)).toEqual(['generators']);
    expect(page('/tools/').links.map((l) => l.href)).toContain(ROUTE);
    expect(readFileSync('dist/sitemap-0.xml', 'utf8').split(`<loc>https://sizetune.com${ROUTE}</loc>`)).toHaveLength(2);
  });

  it('only this page loads the tool', () => {
    const html = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
    expect(html.filter((f) => readFileSync(`dist/${f}`, 'utf8').includes('/DummyImageTool.'))).toEqual(['dummy-image-generator/index.html']);
  });

  it('the stated limits are the ones the code has, and the filler is described as for test files only', () => {
    const { text } = page(ROUTE);
    const n = (v: number) => v.toLocaleString('en-US');
    expect(text).toContain(`1 to ${n(DUMMY_LIMITS.maxSide)} px for each side, and at most ${n(DUMMY_LIMITS.maxPixels)} pixels`);
    expect(text).toContain(`at most ${DUMMY_LIMITS.maxFileBytes / 1024 ** 2} MB for each image`);
    expect(text).toContain(`at most ${DUMMY_LIMITS.maxImages} images and ${DUMMY_LIMITS.maxZipBytes / 1024 ** 2} MB of images`);
    expect(text).toContain('This is for test files only.');
  });
});
