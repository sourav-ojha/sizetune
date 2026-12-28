import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { TOOLS } from '../src/data/tools';
import { page } from './page-copy';

const ROUTE = '/price-and-cost-calculators/';

describe('price and cost workbench (FEATURE-047)', () => {
  it('AC-1: one page mounts it, with four tabs, and no page or hub entry exists per formula or keyword', () => {
    const pages = readdirSync('src/pages', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(astro|mdx?)$/.test(f));
    expect(pages.filter((f) => /components\/PriceTools/.test(readFileSync(`src/pages/${f}`, 'utf8')))).toEqual(['price-and-cost-calculators.astro']);
    expect(pages.filter((f) => /discount|margin|markup|tip-|fuel|mileage|price|cost/i.test(f))).toEqual(['price-and-cost-calculators.astro']);
    expect(TOOLS.filter((t) => /discount|margin|markup|tip-|fuel|mileage|price|cost/i.test(t.href)).map((t) => t.href)).toEqual([ROUTE]);
    const html = readFileSync(`dist${ROUTE}index.html`, 'utf8');
    expect([...html.matchAll(/role="tab"[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['Discount', 'Margin and markup', 'Tip split', 'Fuel and mileage']);
  });

  it('AC-8: GST is named only to say it is not calculated; the tool itself has no GST field, rate or result', () => {
    expect(readFileSync('src/components/PriceTools.tsx', 'utf8')).not.toMatch(/gst|tax/i);
    expect(page(ROUTE).text).toMatch(/does not calculate GST/);
  });
});
