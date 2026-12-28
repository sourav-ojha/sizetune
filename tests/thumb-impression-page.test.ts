import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { THUMB } from '../src/data/thumb-impression';
import { TOOLS } from '../src/data/tools';
import { page } from './page-copy';

const ROUTE = '/resize-thumb-impression/';

describe('thumb impression page (FEATURE-083)', () => {
  it('AC-12: is in the hub and once in the sitemap, and the signature page links to it', () => {
    expect(TOOLS.filter((t) => t.href === ROUTE).map((t) => t.family)).toEqual(['signature']);
    expect(page('/tools/').links.map((l) => l.href)).toContain(ROUTE);
    expect(readFileSync('dist/sitemap-0.xml', 'utf8').split(`<loc>https://sizetune.com${ROUTE}</loc>`)).toHaveLength(2);
    expect(page('/resize-signature/').links.map((l) => l.href)).toContain(ROUTE);
  });
  it('AC-10: says to check the form, promises nothing and names no exam', () => {
    const { text } = page(ROUTE);
    expect(text).toContain('Check your form’s notice for the size and for which thumb to use');
    expect(text).toContain('It does not promise that a form accepts it.');
    expect(text).toContain(`${THUMB.width} × ${THUMB.height} pixel print of ${THUMB.minKb} to ${THUMB.maxKb} KB`);
    expect(text).not.toMatch(/\b(IBPS|SBI|NEET|SSC|JEE|RRB)\b/);
  });
  it('only this page loads the tool', () => {
    const html = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
    expect(html.filter((f) => readFileSync(`dist/${f}`, 'utf8').includes('/ThumbImpressionTool.'))).toEqual(['resize-thumb-impression/index.html']);
  });
});
