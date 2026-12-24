import { INK_BELOW, readPaper } from '../../lib/paper';
import type { Rect } from './crop';

export interface TrimOptions {
  /** Rows/columns with fewer ink pixels than this are treated as dust, not signature. */
  minInkPerLine?: number;
}

/**
 * Finds the bounding box of "ink" in RGBA data: pixels clearly darker than the paper right around them, so a page that is
 * darker on one side is judged fairly. Transparent backgrounds count as white paper.
 * Returns null when no ink is found. Coordinates are in the pixel grid of the data passed in.
 */
export function findInkBounds(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, opts: TrimOptions = {}): Rect | null {
  const minInk = opts.minInkPerLine ?? 2;
  const n = w * h;
  if (n === 0 || rgba.length < n * 4) return null;
  const { lum, at } = readPaper(rgba, w, h);
  const rows = new Uint32Array(h), cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lum[y * w + x] < INK_BELOW * at(x, y)) { rows[y]++; cols[x]++; }
  const first = (arr: Uint32Array) => arr.findIndex((c) => c >= minInk);
  const last = (arr: Uint32Array) => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] >= minInk) return i; return -1; };
  const top = first(rows), bottom = last(rows), left = first(cols), right = last(cols);
  if (top < 0 || left < 0 || bottom < top || right < left) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** Scales a rect found on a downscaled copy back to source pixels. */
export function scaleRect(r: Rect, sx: number, sy: number, bounds: { width: number; height: number }): Rect {
  const x = Math.max(0, Math.floor(r.x * sx));
  const y = Math.max(0, Math.floor(r.y * sy));
  const right = Math.min(bounds.width, Math.ceil((r.x + r.width) * sx));
  const bottom = Math.min(bounds.height, Math.ceil((r.y + r.height) * sy));
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}
