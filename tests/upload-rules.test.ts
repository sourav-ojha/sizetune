import { describe, expect, it } from 'vitest';
import { fileRules, parseLimits, sheetBox } from '../src/lib/upload-rules';
import { UPSC } from '../src/data/upsc';

const { photo, signature } = UPSC;
const good = { mime: 'image/jpeg', bytes: 40_000, width: 500, height: 420, name: 'signature.jpg' };
const lim = { minKb: 20, maxKb: 100, minPx: 350, maxPx: 500 };
const status = (over: Partial<typeof good>) => Object.fromEntries(fileRules({ ...good, ...over }, lim, signature).map((r) => [r.id, r.status]));

describe('rules of a finished file (FEATURE-075 AC-5)', () => {
  it('passes what can be measured and never passes what a person must look at', () => {
    expect(status({})).toMatchObject({ format: 'pass', name: 'pass', size: 'pass', pixels: 'pass' });
    const visual = fileRules(good, lim, signature).slice(4);
    expect(visual.length).toBe(signature.look.length);
    expect(new Set(visual.map((r) => r.status))).toEqual(new Set(['check']));
  });
  it.each([
    ['size', { bytes: 100_001 }], ['size', { bytes: 20 * 1024 - 1 }], ['pixels', { height: 349 }], ['pixels', { width: 501 }], ['format', { mime: 'image/png' }], ['name', { name: 'scan.jpg' }],
  ])('%s fails on its own for %o', (id, over) => {
    const s = status(over);
    expect(s[id]).toBe('fail');
    expect(Object.values(s).filter((v) => v === 'fail')).toHaveLength(1);
  });
  it('the photo has no pixel rule, because the instruction names none', () => {
    expect(fileRules({ ...good, name: 'photo.jpg' }, { minKb: 20, maxKb: 200 }, photo).map((r) => r.id)).not.toContain('pixels');
  });
});

describe('editable limits (AC-6)', () => {
  it('uses the edited numbers', () => {
    expect(parseLimits({ minKb: '20', maxKb: '300', minPx: '350', maxPx: '500' })).toEqual({ ok: true, limits: { minKb: 20, maxKb: 300, minPx: 350, maxPx: 500 } });
    expect(parseLimits({ minKb: '20', maxKb: '300 KB' })).toEqual({ ok: true, limits: { minKb: 20, maxKb: 300 } });
  });
  it.each([
    [{ minKb: '200', maxKb: '100' }, 'maxKb'], [{ minKb: '20', maxKb: 'abc' }, 'maxKb'], [{ minKb: '20', maxKb: '20' }, 'maxKb'],
    [{ minKb: '20', maxKb: '100', minPx: '600', maxPx: '500' }, 'maxPx'], [{ minKb: '20', maxKb: '100', minPx: '0', maxPx: '500' }, 'minPx'],
  ])('%o gets a message on %s', (raw, field) => {
    const r = parseLimits(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors)).toEqual([field]);
  });
});

describe('fitting the sheet inside the pixel limits (AC-2, AC-4)', () => {
  it.each([[3000, 2600], [3000, 300], [200, 2400], [420, 400], [120, 40]])('%i x %i: both sides land in the range, the picture keeps its shape, white fills the rest', (w, h) => {
    const b = sheetBox(w, h, 350, 500);
    for (const side of [b.width, b.height]) { expect(side).toBeGreaterThanOrEqual(350); expect(side).toBeLessThanOrEqual(500); }
    expect(Math.abs(b.w / b.h - w / h) / (w / h)).toBeLessThan(0.03);
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(b.width);
    expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.h).toBeLessThanOrEqual(b.height);
    expect(b.enlarged).toBe(Math.max(w, h) < 500);
  });
});
