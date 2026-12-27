import { describe, expect, it } from 'vitest';
import { THUMB } from '../src/data/thumb-impression';
import { addsWhite, parseThumb, thumbBox, thumbCrop, thumbRules } from '../src/lib/thumb-impression';

const raw = { width: '240', height: '240', minKb: '20', maxKb: '50' };

describe('fields (FEATURE-083 AC-5, EC-6)', () => {
  it('starts at the numbers the owner chose', () => {
    expect(THUMB).toMatchObject({ width: 240, height: 240, minKb: 20, maxKb: 50, dpi: 200 });
    expect(parseThumb(raw)).toEqual({ ok: true, spec: { width: 240, height: 240, minKb: 20, maxKb: 50 } });
  });
  it.each([
    ['width', '19'], ['width', '4001'], ['height', ''], ['height', '12.5'], ['minKb', '0'], ['maxKb', 'abc'], ['maxKb', '20'],
  ] as const)('refuses %s = "%s" at that field only', (f, v) => {
    const p = parseThumb({ ...raw, [f]: v });
    expect(p.ok ? [] : Object.keys(p.errors)).toEqual([f]);
  });
});

describe('crop box (AC-1, EC-5)', () => {
  const natural = { width: 1200, height: 1600 };
  const print = { x: 700, y: 200, width: 360, height: 480 };
  it.each([1, 3 / 4, 2])('has the shape %d of the file and holds the whole print', (ratio) => {
    const c = thumbCrop(print, ratio, natural);
    expect(Math.abs(c.width - c.height * ratio)).toBeLessThanOrEqual(1);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.x).toBeLessThanOrEqual(print.x);
    expect(c.y).toBeLessThanOrEqual(print.y);
    expect(c.x + c.width).toBeGreaterThanOrEqual(print.x + print.width);
    expect(c.x + c.width).toBeLessThanOrEqual(natural.width);
    expect(c.y + c.height).toBeGreaterThanOrEqual(print.y + print.height);
  });
  it('never cuts a print that has no room for a square', () => {
    const tall = { x: 20, y: 20, width: 560, height: 960 };
    expect(thumbCrop(tall, 1, { width: 600, height: 1000 })).toEqual(tall);
    const whole = { x: 0, y: 0, width: 600, height: 1000 }; // a close scan: the ink and its margin fill the picture
    expect(thumbCrop(whole, 1, { width: 600, height: 1000 })).toEqual(whole);
  });
  it('one missing pixel of margin is rounding, not a lack of room', () => {
    const c = thumbCrop({ x: 100, y: 100, width: 300, height: 502 }, 350 / 500, natural);
    expect(c.width / c.height).toBeCloseTo(0.7, 2);
  });
  it('takes the largest box from the middle when nothing is known to matter (EC-1)', () => {
    expect(thumbCrop(null, 1, { width: 600, height: 1000 })).toEqual({ x: 0, y: 200, width: 600, height: 600 });
  });
});

describe('place in the file (AC-3)', () => {
  it('fills the file when the shapes match, also when whole pixels put the crop off by one', () => {
    for (const s of [{ width: 480, height: 480 }, { width: 480, height: 479 }, { width: 101, height: 100 }]) {
      const b = thumbBox(s, 240, 240);
      expect(b, JSON.stringify(s)).toMatchObject({ x: 0, y: 0, w: 240, h: 240 });
      expect(addsWhite(b)).toBe(false);
    }
  });
  it('keeps the shape of the print within 2 percent and centres it on white', () => {
    const b = thumbBox({ width: 560, height: 960 }, 240, 240);
    expect(b.h / b.w / (960 / 560)).toBeCloseTo(1, 1.7);
    expect(b).toMatchObject({ width: 240, height: 240, w: 140, h: 240, x: 50, y: 0, enlarged: false });
    expect(addsWhite(b)).toBe(true);
  });
  it('says when the crop has too few pixels (EC-3)', () => expect(thumbBox({ width: 100, height: 100 }, 240, 240).enlarged).toBe(true));
});

describe('checks of the finished file (AC-8, AC-9)', () => {
  const spec = { width: 240, height: 240, minKb: 20, maxKb: 50 };
  const good = { mime: 'image/jpeg', bytes: 30_000, width: 240, height: 240 };
  it('passes a file with the numbers asked for', () => expect(thumbRules(good, spec).map((r) => r.status)).toEqual(['pass', 'pass', 'pass']));
  it.each([['size', { bytes: 20 * 1024 - 1 }], ['size', { bytes: 50_001 }], ['pixels', { height: 239 }], ['format', { mime: 'image/png' }]])('fails only %s for %o', (id, over) => {
    expect(thumbRules({ ...good, ...over }, spec).filter((r) => r.status === 'fail').map((r) => r.id)).toEqual([id]);
  });
});
