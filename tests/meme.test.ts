import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { wrapLines, fitText, fontPx, blockTops, exportSize, SIZE_RANGE, DEFAULT_SIZE_PCT, LINE_HEIGHT } from '../src/lib/meme';
import { TOOLS, relatedTools } from '../src/data/tools';

const mono = (px: number) => (t: string) => [...t].length * px * 0.6; // every character is 0.6 em wide

describe('wrapLines (AC-2)', () => {
  it('wraps a long line onto several lines, none wider than the limit, keeping every word in order', () => {
    const text = 'WHEN THE CODE WORKS ON THE FIRST TRY';
    const lines = wrapLines(text, 120, mono(10)); // 20 characters per line
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(mono(10)(l)).toBeLessThanOrEqual(120);
    expect(lines.join(' ')).toBe(text);
  });
  it('keeps a short line whole and returns nothing for blank text', () => {
    expect(wrapLines('HELLO WORLD', 500, mono(10))).toEqual(['HELLO WORLD']);
    expect(wrapLines('   ', 500, mono(10))).toEqual([]);
  });
  it('cuts a single word that is wider than the picture, so it still fits, and keeps an emoji whole', () => {
    const lines = wrapLines('AAAAAAAAAAAAAAAAAAAAAAAAA', 60, mono(10)); // 10 per line
    expect(lines.every((l) => mono(10)(l) <= 60)).toBe(true);
    expect(lines.join('')).toBe('A'.repeat(25));
    expect(wrapLines('😀😀😀😀', 12, mono(10)).join('')).toBe('😀😀😀😀');
  });
});

describe('fitText (edge: text that cannot fit)', () => {
  const at = (px: number) => mono(px);
  it('keeps the wanted size when the text fits', () => {
    expect(fitText('HI', 400, 200, 40, at)).toMatchObject({ px: 40, lines: ['HI'], clipped: false });
  });
  it('shrinks until the wrapped block fits the height', () => {
    const f = fitText('THIS IS A FAIRLY LONG CAPTION FOR A SMALL PICTURE', 200, 60, 60, at);
    expect(f.px).toBeLessThan(60);
    expect(f.clipped).toBe(false);
    expect(f.lines.length * f.px * LINE_HEIGHT).toBeLessThanOrEqual(60);
  });
  it('stops at the floor and clips, reporting it, when nothing fits', () => {
    const f = fitText('WORD '.repeat(200), 100, 40, 40, at, 12);
    expect(f.px).toBe(12);
    expect(f.clipped).toBe(true);
    expect(f.lines.length * 12 * LINE_HEIGHT).toBeLessThanOrEqual(40);
  });
  it('has no lines and no clip for empty text', () => {
    expect(fitText('', 400, 100, 40, at)).toMatchObject({ lines: [], clipped: false });
  });
});

describe('fontPx and blockTops (AC-3)', () => {
  it('grows with the size percentage and is clamped to the range', () => {
    expect(fontPx(800, 20)).toBeGreaterThan(fontPx(800, 10));
    expect(fontPx(800, 500)).toBe(fontPx(800, SIZE_RANGE[1]));
    expect(fontPx(800, 0)).toBe(fontPx(800, SIZE_RANGE[0]));
    expect(fontPx(800, NaN)).toBe(fontPx(800, DEFAULT_SIZE_PCT));
  });
  it('puts the top block under the top margin and the bottom block so that it ends above the bottom margin', () => {
    expect(blockTops('top', 2, 50, 800, 16)[0]).toBe(16);
    const b = blockTops('bottom', 2, 50, 800, 16);
    expect(b[1] + 50 * LINE_HEIGHT).toBeCloseTo(800 - 16, 0);
    expect(b[1] - b[0]).toBe(Math.round(50 * LINE_HEIGHT));
  });
});

describe('exportSize (AC-4, NFR-5)', () => {
  it('keeps the source size when it is within the cap', () => {
    expect(exportSize(1000, 800, 1_000_000)).toEqual({ w: 1000, h: 800, scaled: false });
  });
  it('scales down over the cap, keeping the shape and staying under it', () => {
    const e = exportSize(4000, 3000, 4_000_000);
    expect(e.scaled).toBe(true);
    expect(e.w * e.h).toBeLessThanOrEqual(4_000_000);
    expect(e.w / e.h).toBeCloseTo(4 / 3, 1);
  });
});

describe('meme maker page (AC-6, AC-8)', () => {
  const href = '/meme-maker/';
  const file = 'src/pages/meme-maker.astro';
  const src = () => readFileSync(file, 'utf8');
  const prose = () => { const s = src(); return s.slice(s.indexOf('<Prose>'), s.indexOf('</Prose>')); };
  it('AC-6: one hub entry, one page that mounts the island, unique title and description, 300+ words, no sketch or ASCII mode', () => {
    expect(existsSync(file)).toBe(true);
    expect(TOOLS.filter((x) => x.href === href)).toHaveLength(1);
    expect(relatedTools(href).length).toBeGreaterThanOrEqual(2);
    expect(readdirSync('src/pages').filter((f) => f.endsWith('.astro') && /components\/MemeTool/.test(readFileSync(`src/pages/${f}`, 'utf8')))).toEqual(['meme-maker.astro']);
    const title = src().match(/const title =\s*'([^']+)'/)?.[1];
    const description = src().match(/const description =\s*'([^']+)'/)?.[1];
    expect(title && description).toBeTruthy();
    expect(src()).toContain('webApplicationLd(');
    const others = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && f !== 'meme-maker.astro').map((f) => readFileSync(`src/pages/${f}`, 'utf8'));
    expect(others.some((o) => o.includes(`'${title}'`) || o.includes(`'${description}'`))).toBe(false);
    const words = prose().replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter((w) => /\w/.test(w)).length;
    expect(words).toBeGreaterThanOrEqual(300);
    expect(TOOLS.filter((x) => /sketch|ascii/i.test(x.href))).toEqual([]);
    expect(readFileSync('src/components/MemeTool.tsx', 'utf8')).not.toMatch(/sketch|ascii/i);
  });
  it('AC-8: links to the image resizer on the home page', () => {
    expect(prose()).toContain('href="/"');
  });
});
