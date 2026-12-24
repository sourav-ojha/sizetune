import { describe, it, expect } from 'vitest';
import { formatMegapixels, formatRatio, printLine } from '../src/components/check/measure';

describe('FEATURE-079 AC-3: megapixels and aspect ratio', () => {
  it('a 4000x3000 picture is 12 MP and 4:3', () => {
    expect(formatMegapixels(4000, 3000)).toBe('12 MP');
    expect(formatRatio(4000, 3000)).toBe('4:3');
    expect(formatRatio(1920, 1080)).toBe('16:9');
    expect(formatRatio(500, 500)).toBe('1:1');
  });
  it('odd ratios are shown as a decimal', () => {
    expect(formatRatio(1365, 768)).toBe('1.78:1');
    expect(formatRatio(768, 1365)).toBe('0.56:1');
  });
  it('small pictures keep two decimals and never read as zero', () => {
    expect(formatMegapixels(1920, 1080)).toBe('2.1 MP');
    expect(formatMegapixels(300, 200)).toBe('0.06 MP');
    expect(formatMegapixels(40, 30)).toBe('less than 0.01 MP');
  });
});

describe('FEATURE-079 AC-4: print size', () => {
  it('uses the recorded density', () => {
    expect(printLine(1200, 1800, { x: 300, y: 300 })).toBe('10.2 x 15.2 cm (4.00 x 6.00 in) at the recorded 300 DPI');
    expect(printLine(1000, 1000, { x: 100, y: 200 })).toBe('25.4 x 12.7 cm (10.00 x 5.00 in) at the recorded 100 x 200 DPI');
  });
  it('states that 300 DPI is assumed when no density is read', () => {
    expect(printLine(1200, 1800, null)).toBe('10.2 x 15.2 cm (4.00 x 6.00 in) at 300 DPI (assumed: no resolution was read from this file)');
  });
});
