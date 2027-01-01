import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { TOOLS } from '../src/data/tools';

const ROUTE = '/price-and-cost-calculators/';

describe('price and cost workbench (FEATURE-047)', () => {
  it('AC-1: one page mounts it, and no page or hub entry exists per formula or keyword', () => {
    const pages = readdirSync('src/pages', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(astro|mdx?)$/.test(f));
    expect(pages.filter((f) => /components\/PriceTools/.test(readFileSync(`src/pages/${f}`, 'utf8')))).toEqual(['price-and-cost-calculators.astro']);
    expect(pages.filter((f) => /discount|margin|markup|tip-|fuel|mileage|price|cost/i.test(f))).toEqual(['price-and-cost-calculators.astro']);
    expect(TOOLS.filter((t) => /discount|margin|markup|tip-|fuel|mileage|price|cost/i.test(t.href)).map((t) => t.href)).toEqual([ROUTE]);
  });
});
