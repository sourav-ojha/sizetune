import { describe, expect, it } from 'vitest';
import { whitenPaper } from '../src/lib/paper';
import { findInkBounds } from '../src/components/tool/trim';
import { luminance, shadedSheet, strokePieces, type Stroke } from './helpers/sheet';

// FEATURE-077 AC-1 to AC-3 and FEATURE-075 AC-3: grey, unevenly lit paper, made up here so the true ink position is known.
const W = 800, H = 500;
const strokes: Stroke[] = [
  { x0: 130, x1: 690, y: 110, amp: 26, thick: 5, rgb: [20, 20, 25] }, // black
  { x0: 150, x1: 660, y: 240, amp: 30, thick: 5, rgb: [35, 50, 140] }, // blue
  { x0: 140, x1: 640, y: 380, amp: 24, thick: 5, faint: 60 }, // 60 levels darker than the paper around it
];

describe.each([25, 40])('paper that is %i percent darker on the right', (drop) => {
  const make = () => shadedSheet(W, H, drop, strokes);

  it('auto-trim finds the ink within 5 percent on every side (077 AC-1)', () => {
    const { rgba, ink } = make();
    const box = findInkBounds(rgba, W, H)!;
    expect(box).not.toBeNull();
    expect(Math.abs(box.x - ink.x)).toBeLessThanOrEqual(W * 0.05);
    expect(Math.abs(box.y - ink.y)).toBeLessThanOrEqual(H * 0.05);
    expect(Math.abs(box.x + box.width - ink.x - ink.width)).toBeLessThanOrEqual(W * 0.05);
    expect(Math.abs(box.y + box.height - ink.y - ink.height)).toBeLessThanOrEqual(H * 0.05);
  });

  it('clean-up makes the paper white and keeps every stroke in one piece (077 AC-3, 075 AC-3)', () => {
    const { rgba, masks } = make();
    whitenPaper({ width: W, height: H, data: rgba });
    let paper = 0, white = 0;
    for (let i = 0; i < W * H; i++) if (!masks.some((m) => m.near[i])) { paper++; if (luminance(rgba, i) >= 245) white++; }
    expect(white / paper).toBeGreaterThanOrEqual(0.99);
    for (const [k, m] of masks.entries()) {
      const s = strokePieces(rgba, W, H, m);
      expect(s.pieces, `stroke ${k}`).toBe(1);
      expect(s.covered, `stroke ${k}`).toBeGreaterThan(0.9);
    }
  });
});

it('blue ink stays blue', () => {
  const { rgba, masks } = shadedSheet(W, H, 40, strokes);
  whitenPaper({ width: W, height: H, data: rgba });
  let r = 0, b = 0;
  masks[1].ink.forEach((on, i) => { if (on) { r += rgba[i * 4]; b += rgba[i * 4 + 2]; } });
  expect(b).toBeGreaterThan(r * 1.5);
});

it('a soft shadow over one corner does not turn into ink', () => {
  const { rgba, masks, ink } = shadedSheet(W, H, 10, strokes);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = 1 - 0.3 / (1 + Math.exp((Math.hypot(x - W, y - H) - 260) / 45)); // 30 percent darker, fading out over about 200 px
    for (let c = 0; c < 3; c++) rgba[(y * W + x) * 4 + c] *= k;
  }
  const box = findInkBounds(rgba, W, H)!;
  expect(box.x + box.width).toBeLessThanOrEqual(ink.x + ink.width + W * 0.05);
  whitenPaper({ width: W, height: H, data: rgba });
  for (const m of masks) expect(strokePieces(rgba, W, H, m).pieces).toBe(1);
});

it('a blank page has no ink and turns white, even when it is grey and noisy (077 AC-7)', () => {
  const { rgba } = shadedSheet(W, H, 40, []);
  expect(findInkBounds(rgba, W, H)).toBeNull();
  whitenPaper({ width: W, height: H, data: rgba });
  let low = 255;
  for (let i = 0; i < W * H; i++) low = Math.min(low, luminance(rgba, i));
  expect(low).toBeGreaterThanOrEqual(245);
});

it('a solid block of ink is not mistaken for paper', () => {
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 100; y < 400; y++) for (let x = 150; x < 650; x++) data.set([15, 15, 15, 255], (y * W + x) * 4);
  expect(findInkBounds(data, W, H)).toEqual({ x: 150, y: 100, width: 500, height: 300 });
  whitenPaper({ width: W, height: H, data });
  expect(luminance(data, 250 * W + 400)).toBeLessThan(60);
});

it('leaves transparency alone', () => {
  const data = new Uint8ClampedArray([10, 10, 40, 255, 0, 0, 0, 0, 200, 200, 200, 128]);
  whitenPaper({ width: 3, height: 1, data });
  expect([data[3], data[7], data[11]]).toEqual([255, 0, 128]);
});
