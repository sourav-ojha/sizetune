import { describe, it, expect } from 'vitest';
import { matchesQuery } from '../src/lib/toolsearch';
import { TOOLS, featuredByFamily } from '../src/data/tools';

describe('tool search matching (FEATURE-072 AC-1)', () => {
  const qr = { title: 'QR code generator', blurb: 'Make a QR code for a web address or Wi-Fi network.' };
  it('an empty or blank query matches everything', () => {
    expect(matchesQuery('', qr)).toBe(true);
    expect(matchesQuery('   ', qr)).toBe(true);
  });
  it('matches the title or the blurb, ignoring case and punctuation', () => {
    expect(matchesQuery('QR', qr)).toBe(true);
    expect(matchesQuery('wi-fi', qr)).toBe(true);
    expect(matchesQuery('wifi?!', { title: 'x', blurb: 'wifi' })).toBe(true);
    expect(matchesQuery('address', { title: 'Other', blurb: 'a web address' })).toBe(true);
  });
  it('every typed word must match somewhere, in any order', () => {
    expect(matchesQuery('code qr', qr)).toBe(true);
    expect(matchesQuery('qr barcode', qr)).toBe(false);
  });
  it('a title-only match is enough', () => {
    expect(matchesQuery('generator', { title: 'QR code generator', blurb: 'Something else entirely.' })).toBe(true);
  });
  it('separators do not matter: "20kb" finds "20 KB" and "wifi" finds "Wi-Fi"', () => {
    expect(matchesQuery('20kb', { title: 'Resize to 20 KB', blurb: 'x' })).toBe(true);
    expect(matchesQuery('wifi', qr)).toBe(true);
    expect(matchesQuery('20kb', { title: 'Resize to 25 KB', blurb: 'x' })).toBe(false);
  });
  it('the real catalogue: "qr" finds the QR page and not the PDF merger', () => {
    const hit = (href: string) => { const t = TOOLS.find((x) => x.href === href)!; return matchesQuery('qr', t); };
    expect(hit('/qr-code-generator/')).toBe(true);
    expect(hit('/merge-pdf/')).toBe(false);
  });
});

describe('home directory block data (FEATURE-072 AC-4)', () => {
  it('caps each family, omits the home page itself and never lists a tool twice', () => {
    const groups = featuredByFamily(4);
    for (const g of groups) { expect(g.tools.length).toBeLessThanOrEqual(4); expect(g.tools.length).toBeGreaterThan(0); }
    const hrefs = groups.flatMap((g) => g.tools.map((t) => t.href));
    expect(hrefs).not.toContain('/');
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it('keeps the first tools of a family, in registry order', () => {
    const size = featuredByFamily(2).find((g) => g.key === 'size')!;
    expect(size.tools.map((t) => t.href)).toEqual(TOOLS.filter((t) => t.family === 'size' && t.href !== '/').slice(0, 2).map((t) => t.href));
  });
});
