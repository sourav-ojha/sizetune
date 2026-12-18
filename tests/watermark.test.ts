import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { TEXT_POSITIONS, OPACITY_RANGE_PCT, TEXT_SIZE_RANGE_PCT, alphaOf, fontPx, textBox, tileCenters, type TextPosition } from '../src/lib/watermark';
import { TOOLS, relatedTools } from '../src/data/tools';

const canvas = { w: 1200, h: 800 };
const inside = (b: { x: number; y: number; w: number; h: number }) => b.x >= 0 && b.y >= 0 && b.x + b.w <= canvas.w && b.y + b.h <= canvas.h;

describe('textBox (AC-3)', () => {
  it('bottom centre: centred sideways, resting on the bottom margin, inside the picture', () => {
    const b = textBox({ canvas, text: { w: 300, h: 60 }, position: 'bc', marginPct: 2 });
    const m = Math.round(800 * 0.02);
    expect(b).toEqual({ x: 450, y: 800 - m - 60, w: 300, h: 60 });
    expect(inside(b)).toBe(true);
  });
  it('every one of the nine positions stays inside the picture and lands in its own region', () => {
    const seen = new Set<string>();
    for (const [p] of TEXT_POSITIONS) {
      const b = textBox({ canvas, text: { w: 300, h: 60 }, position: p, marginPct: 2 });
      expect(inside(b), p).toBe(true);
      seen.add(`${b.x},${b.y}`);
    }
    expect(seen.size).toBe(9);
    const tl = textBox({ canvas, text: { w: 300, h: 60 }, position: 'tl', marginPct: 2 });
    const br = textBox({ canvas, text: { w: 300, h: 60 }, position: 'br', marginPct: 2 });
    expect(tl.x).toBeLessThan(br.x);
    expect(tl.y).toBeLessThan(br.y);
  });
  it('text wider or taller than the picture is pulled back inside, never past an edge', () => {
    for (const p of ['tl', 'br', 'c'] as TextPosition[]) {
      const b = textBox({ canvas, text: { w: 5000, h: 3000 }, position: p, marginPct: 2 });
      expect(b.x).toBe(0);
      expect(b.y).toBe(0);
    }
  });
  it('an unknown position or a NaN margin falls back to the centre without throwing', () => {
    const b = textBox({ canvas, text: { w: 300, h: 60 }, position: 'nope' as TextPosition, marginPct: NaN });
    expect(b).toEqual({ x: 450, y: 370, w: 300, h: 60 });
  });
});

describe('tileCenters (AC-2: repeated diagonal tiles)', () => {
  const tile = { w: 200, h: 50 };
  const tiles = tileCenters({ canvas, tile, angleDeg: -30 });
  it('repeats the text many times and covers all four quadrants of the picture', () => {
    expect(tiles.length).toBeGreaterThan(8);
    const quad = (left: boolean, top: boolean) => tiles.filter((t) => t.x >= 0 && t.x <= canvas.w && t.y >= 0 && t.y <= canvas.h && (t.x < canvas.w / 2) === left && (t.y < canvas.h / 2) === top).length;
    for (const [l, t] of [[true, true], [true, false], [false, true], [false, false]] as const) expect(quad(l, t)).toBeGreaterThan(0);
  });
  it('every tile can touch the picture, and no two tiles share a centre', () => {
    const r = Math.hypot(tile.w, tile.h) / 2;
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(-r); expect(t.x).toBeLessThanOrEqual(canvas.w + r);
      expect(t.y).toBeGreaterThanOrEqual(-r); expect(t.y).toBeLessThanOrEqual(canvas.h + r);
    }
    expect(new Set(tiles.map((t) => `${Math.round(t.x)},${Math.round(t.y)}`)).size).toBe(tiles.length);
  });
  it('rows are tilted: following a row, the centres rise by the angle', () => {
    const c = tileCenters({ canvas, tile, angleDeg: -30 }).filter((t) => Math.abs(t.y - (canvas.h / 2 + (t.x - canvas.w / 2) * Math.tan((-30 * Math.PI) / 180))) < 1);
    expect(c.length).toBeGreaterThan(3); // the centre row lies on the -30 degree line through the middle
  });
  it('smaller text gives more tiles, and a huge tile still gives at least one', () => {
    expect(tileCenters({ canvas, tile: { w: 100, h: 25 }, angleDeg: -30 }).length).toBeGreaterThan(tiles.length);
    expect(tileCenters({ canvas, tile: { w: 5000, h: 900 }, angleDeg: -30 }).length).toBeGreaterThanOrEqual(1);
  });
  it('a zero-size tile yields no tiles instead of looping for ever', () => {
    expect(tileCenters({ canvas, tile: { w: 0, h: 0 }, angleDeg: -30 })).toEqual([]);
  });
});

describe('sizes and opacity', () => {
  it('fontPx is a share of the picture height, clamped to the range and at least 8 px', () => {
    expect(fontPx(800, 10)).toBe(80);
    expect(fontPx(800, 900)).toBe(Math.round((800 * TEXT_SIZE_RANGE_PCT[1]) / 100));
    expect(fontPx(100, 0)).toBe(8);
    expect(fontPx(800, NaN)).toBe(Math.round((800 * TEXT_SIZE_RANGE_PCT[0]) / 100));
  });
  it('alphaOf maps the percentage into 0..1 inside the allowed range', () => {
    expect(alphaOf(40)).toBeCloseTo(0.4);
    expect(alphaOf(0)).toBeCloseTo(OPACITY_RANGE_PCT[0] / 100);
    expect(alphaOf(500)).toBe(1);
    expect(alphaOf(NaN)).toBe(1);
  });
});

describe('one workbench page (AC-1, AC-6)', () => {
  const ROUTE = '/add-watermark-to-photo/';
  it('is one page with no per-keyword variant, listed once in the convert family with related tools', () => {
    expect(readdirSync('src/pages').filter((f) => /watermark|add-text|add-logo|text-to-image|logo-on/i.test(f))).toEqual(['add-watermark-to-photo.astro']);
    expect(TOOLS.filter((t) => t.href === ROUTE)).toHaveLength(1);
    expect(TOOLS.find((t) => t.href === ROUTE)!.family).toBe('convert');
    expect(relatedTools(ROUTE).map((t) => t.href)).toEqual(expect.arrayContaining(['/photo-effects/', '/add-name-date-to-photo/', '/blur-pixelate-censor/']));
  });
  it('the page has a guidance section for each of the three tools and at least 300 words of copy', () => {
    const src = readFileSync('src/pages/add-watermark-to-photo.astro', 'utf8');
    const prose = src.slice(src.indexOf('<Prose>'), src.indexOf('</Prose>'));
    const h2 = [...prose.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]);
    for (const t of [/text watermark/i, /add text/i, /add a logo/i]) expect(h2.some((h) => t.test(h)), String(t)).toBe(true);
    expect(prose.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(300);
  });
  describe.skipIf(!existsSync('dist/sitemap-0.xml') || !existsSync('dist/add-watermark-to-photo/index.html'))('built site', () => {
    it('is in the sitemap once, with a matching canonical', () => {
      expect(readFileSync('dist/sitemap-0.xml', 'utf8').split(`<loc>https://sizetune.com${ROUTE}</loc>`).length - 1).toBe(1);
      expect(readFileSync(`dist${ROUTE}index.html`, 'utf8')).toContain(`<link rel="canonical" href="https://sizetune.com${ROUTE}"`);
    });
  });
});
