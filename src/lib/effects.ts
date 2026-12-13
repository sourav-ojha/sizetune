// Pixel effects, border size and logo placement for the photo effects tool (FEATURE-028). Pure functions on plain pixel buffers (no DOM), so they are unit tested.
import { pixelate, rectMask } from './redact';

export interface Pixels { width: number; height: number; data: Uint8ClampedArray }
export interface Box { x: number; y: number; w: number; h: number }

/** Grey shades: red, green and blue all set to the pixel's brightness (Rec. 601 weights). Transparency is left alone. */
export function grayscale(img: Pixels): void {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const y = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114); d[i] = d[i + 1] = d[i + 2] = y; }
}

/** Pure black and pure white only: a pixel brighter than `threshold` (0 to 255) becomes white, anything else black. */
export function blackAndWhite(img: Pixels, threshold: number): void {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const y = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; const v = y > threshold ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }
}

/** Limits every channel to `levels` evenly spaced values, from 0 to 255 (2 gives 0 and 255; 256 changes nothing). */
export function posterize(img: Pixels, levels: number): void {
  const n = Math.round(levels);
  if (!(n >= 2) || n >= 256) return;
  const step = 255 / (n - 1), d = img.data;
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.round(Math.round(d[i + c] / step) * step);
}

/** Chunky "pixel art": flat blocks over the whole picture, then a small palette. */
export function pixelArt(img: Pixels, block: number, levels: number): void {
  const b = Math.round(block);
  if (b > 1) {
    const full = rectMask(img.width, img.height, { x: 0, y: 0, w: img.width, h: img.height });
    pixelate(img, full, b);
  }
  posterize(img, levels);
}

/** Range of the contrast and brightness sliders (and of the strength sliders for the fun effects, which use 0 to the upper end). */
export const ADJUST_RANGE: [number, number] = [-100, 100];
const limit = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);

/** Contrast from -100 to 100 (0 changes nothing). Standard formula: factor = 259 (c + 255) / (255 (259 - c)) with c = amount x 2.55, then every colour channel moves away from (or towards) the middle grey 128 by that factor. Transparency is left alone. */
export function adjustContrast(img: Pixels, amount: number): void {
  const c = limit(amount, ADJUST_RANGE[0], ADJUST_RANGE[1]) * 2.55;
  if (c === 0) return;
  const f = (259 * (c + 255)) / (255 * (259 - c)), d = img.data;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = f * (d[i + k] - 128) + 128;
}

/** Brightness from -100 to 100: adds amount x 2.55 to every colour channel (-100 gives black, 100 gives white). Transparency is left alone. */
export function adjustBrightness(img: Pixels, amount: number): void {
  const add = limit(amount, ADJUST_RANGE[0], ADJUST_RANGE[1]) * 2.55;
  if (add === 0) return;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] += add;
}

/** Largest motion blur length, in pixels. */
export const MOTION_BLUR_MAX_PX = 200;

/** Horizontal motion blur: each colour becomes the average of the pixels within `length` / 2 (rounded down) on either side, in its own row. Transparent pixels do not lend their colour (the average is weighted by opacity) and every pixel keeps its own opacity. */
export function motionBlur(img: Pixels, length: number): void {
  const r = Math.floor(limit(length, 1, MOTION_BLUR_MAX_PX) / 2);
  if (r < 1) return;
  const { width: w, height: h, data: d } = img;
  const out = new Uint8ClampedArray(w * 3);
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    let s0 = 0, s1 = 0, s2 = 0, sa = 0;
    const add = (x: number, sign: number) => { const o = row + x * 4, a = d[o + 3]; s0 += sign * d[o] * a; s1 += sign * d[o + 1] * a; s2 += sign * d[o + 2] * a; sa += sign * a; };
    for (let x = 0; x < Math.min(w, r); x++) add(x, 1); // window of pixel 0 is [0, r]; the loop below adds x + r
    for (let x = 0; x < w; x++) {
      if (x + r < w) add(x + r, 1);
      if (x - r - 1 >= 0) add(x - r - 1, -1);
      const o = x * 3;
      if (sa > 0) { out[o] = Math.round(s0 / sa); out[o + 1] = Math.round(s1 / sa); out[o + 2] = Math.round(s2 / sa); }
      else { out[o] = d[row + x * 4]; out[o + 1] = d[row + x * 4 + 1]; out[o + 2] = d[row + x * 4 + 2]; }
    }
    for (let x = 0; x < w; x++) { d[row + x * 4] = out[x * 3]; d[row + x * 4 + 1] = out[x * 3 + 1]; d[row + x * 4 + 2] = out[x * 3 + 2]; }
  }
}

/** The "deep fried" meme look: `intensity` from 0 (nothing) to 100 raises saturation, pushes contrast, warms the colours and crushes the palette to a few flat levels. Transparency is left alone. */
export function deepFry(img: Pixels, intensity: number): void {
  const t = limit(intensity, 0, 100) / 100;
  if (t === 0) return;
  const d = img.data, sat = 1 + 2 * t;
  for (let i = 0; i < d.length; i += 4) {
    const y = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    d[i] = y + (d[i] - y) * sat + 40 * t;
    d[i + 1] = y + (d[i + 1] - y) * sat + 10 * t;
    d[i + 2] = y + (d[i + 2] - y) * sat - 30 * t;
  }
  adjustContrast(img, 70 * t);
  posterize(img, 2 + 254 * (1 - t) ** 2);
}

/** Largest border, in pixels, that is offered. */
export const BORDER_MAX_PX = 500;

/** The picture plus a border of `px` pixels on every side. The border is a whole number between 0 and BORDER_MAX_PX. */
export function borderedSize(w: number, h: number, px: number): { w: number; h: number; b: number } {
  const b = Number.isFinite(px) ? Math.min(BORDER_MAX_PX, Math.max(0, Math.round(px))) : 0;
  return { w: w + 2 * b, h: h + 2 * b, b };
}

export type LogoPosition = 'tl' | 'tr' | 'bl' | 'br' | 'center';
/** Logo width as a percentage of the picture's width. */
export const LOGO_SIZE_RANGE_PCT: [number, number] = [5, 60];

/** Where the logo goes: its width is `sizePct` of the canvas width, at its own shape, `marginPct` of the shorter side away from the edge. Always inside the canvas. */
export function logoBox(i: { canvas: { w: number; h: number }; logo: { w: number; h: number }; position: LogoPosition; sizePct: number; marginPct: number }): Box {
  const pct = Math.min(LOGO_SIZE_RANGE_PCT[1], Math.max(LOGO_SIZE_RANGE_PCT[0], Number.isFinite(i.sizePct) ? i.sizePct : LOGO_SIZE_RANGE_PCT[0]));
  let w = Math.max(1, Math.round((i.canvas.w * pct) / 100)), h = Math.max(1, Math.round((w * i.logo.h) / i.logo.w));
  if (h > i.canvas.h) { h = i.canvas.h; w = Math.max(1, Math.min(i.canvas.w, Math.round((h * i.logo.w) / i.logo.h))); } // a very tall logo is limited by the height instead
  w = Math.min(w, i.canvas.w); h = Math.min(h, i.canvas.h);
  const m = Math.round((Math.min(i.canvas.w, i.canvas.h) * Math.min(25, Math.max(0, Number.isFinite(i.marginPct) ? i.marginPct : 0))) / 100);
  const right = Math.max(0, i.canvas.w - w - m), bottom = Math.max(0, i.canvas.h - h - m);
  const clampX = (x: number) => Math.max(0, Math.min(i.canvas.w - w, x)), clampY = (y: number) => Math.max(0, Math.min(i.canvas.h - h, y));
  switch (i.position) {
    case 'tl': return { x: clampX(m), y: clampY(m), w, h };
    case 'tr': return { x: clampX(right), y: clampY(m), w, h };
    case 'bl': return { x: clampX(m), y: clampY(bottom), w, h };
    case 'br': return { x: clampX(right), y: clampY(bottom), w, h };
    default: return { x: clampX(Math.round((i.canvas.w - w) / 2)), y: clampY(Math.round((i.canvas.h - h) / 2)), w, h };
  }
}
