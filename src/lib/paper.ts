// Tells ink from paper in a photo of a signed sheet, also when the light falls off across the page (FEATURE-075, FEATURE-077).
// Pure functions on RGBA pixels (no DOM), shared by Auto-trim, the "Make paper white" switch and the UPSC page.
import type { Pixels } from './effects';

/** Ink is a pixel darker than this share of the paper around it (40 levels on white paper). */
export const INK_BELOW = 1 - 40 / 255;
/** Blocks along the longer side. Small enough to follow a shadow, large enough that a pen stroke never fills one. */
const BLOCKS = 16;

const luminance = (d: Uint8ClampedArray | Uint8Array, i: number): number => {
  const a = d[i + 3] / 255;
  return (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * a + 255 * (1 - a); // see-through areas count as white paper
};

/** Brightness that `share` of the counted pixels do not exceed. */
function level(hist: Uint32Array, total: number, share: number): number {
  let seen = 0;
  for (let v = 0; v < 256; v++) { seen += hist[v]; if (seen >= total * share && seen > 0) return v; }
  return 255;
}

/** Least squares for z = c0 + c1 x + c2 y + c3 x² + c4 xy + c5 y² (or fewer terms when there are few points). */
function fitSurface(pts: Array<[number, number, number]>): (x: number, y: number) => number {
  const terms = pts.length >= 24 ? 6 : pts.length >= 9 ? 3 : 1;
  const basis = (x: number, y: number) => [1, x, y, x * x, x * y, y * y].slice(0, terms);
  const m = Array.from({ length: terms }, () => new Float64Array(terms + 1));
  for (const [x, y, z] of pts) {
    const b = basis(x, y);
    for (let r = 0; r < terms; r++) { for (let c = 0; c < terms; c++) m[r][c] += b[r] * b[c]; m[r][terms] += b[r] * z; }
  }
  for (let i = 0; i < terms; i++) m[i][i] += 1e-6; // keeps a one-row picture solvable
  for (let c = 0; c < terms; c++) {
    let p = c;
    for (let r = c + 1; r < terms; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < terms; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k <= terms; k++) m[r][k] -= f * m[c][k]; }
  }
  const k = m.map((row, i) => row[terms] / row[i]);
  return (x, y) => basis(x, y).reduce((s, b, i) => s + b * k[i], 0);
}

export interface Paper { /** Brightness of every pixel, 0 to 255. */ lum: Float32Array; /** Brightness of the bare paper at a pixel. */ at: (x: number, y: number) => number }

/**
 * Estimates how bright the bare paper is at every pixel. A smooth surface is fitted to the brightest part of each block, leaving out blocks
 * that are far below it (solid ink). Each block then moves to its own paper level, so a soft shadow is followed too.
 */
export function readPaper(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Paper {
  const lum = new Float32Array(w * h);
  for (let i = 0; i < lum.length; i++) lum[i] = luminance(rgba, i * 4);
  const size = Math.max(8, Math.ceil(Math.max(w, h) / BLOCKS));
  const cols = Math.max(1, Math.round(w / size)), rows = Math.max(1, Math.round(h / size));
  const hists: Uint32Array[] = [], counts: number[] = [], tops: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const hist = new Uint32Array(256);
    const x1 = Math.floor(((c + 1) * w) / cols), y1 = Math.floor(((r + 1) * h) / rows);
    let n = 0;
    for (let y = Math.floor((r * h) / rows); y < y1; y++) for (let x = Math.floor((c * w) / cols); x < x1; x++) { hist[Math.round(lum[y * w + x])]++; n++; }
    hists.push(hist); counts.push(n); tops.push(level(hist, n, 0.9));
  }
  const pos = (i: number): [number, number] => [((i % cols) + 0.5) / cols, (Math.floor(i / cols) + 0.5) / rows];
  let use = tops.map((_, i) => i);
  let surface = fitSurface(use.map((i) => [...pos(i), tops[i]]));
  for (let round = 0; round < 12; round++) {
    const next = use.filter((i) => tops[i] >= 0.85 * surface(...pos(i)));
    if (next.length === use.length || next.length === 0) break;
    use = next;
    surface = fitSurface(use.map((i) => [...pos(i), tops[i]]));
  }
  const brightest = Math.max(...use.map((i) => tops[i]));
  const grid = tops.map((top, i) => {
    const expected = Math.min(brightest, Math.max(1, surface(...pos(i))));
    if (top < 0.6 * expected) return expected; // nothing but ink here
    const paperOnly = hists[i].map((n, v) => (v >= 0.9 * top ? n : 0));
    return level(paperOnly, paperOnly.reduce((a, b) => a + b, 0), 0.5);
  });
  // Between block centres the level is blended, so there are no visible seams.
  const at = (x: number, y: number): number => {
    const gx = Math.min(cols - 1, Math.max(0, ((x + 0.5) / w) * cols - 0.5)), gy = Math.min(rows - 1, Math.max(0, ((y + 0.5) / h) * rows - 0.5));
    const c = Math.floor(gx), r = Math.floor(gy), fx = gx - c, fy = gy - r;
    const c2 = Math.min(cols - 1, c + 1), r2 = Math.min(rows - 1, r + 1);
    return Math.max(1, (grid[r * cols + c] * (1 - fx) + grid[r * cols + c2] * fx) * (1 - fy) + (grid[r2 * cols + c] * (1 - fx) + grid[r2 * cols + c2] * fx) * fy);
  };
  return { lum, at };
}

/** At or above this share of the paper's brightness a pixel is paper; at or below INK_FULL it is all ink; in between it is the soft edge of a stroke. */
const PAPER_FROM = 0.9;
const INK_FULL = 0.76;
/** Cleaned ink is at most this bright (0 to 255), so faint strokes end up dark enough to read. */
const INK_MAX = 90;

/** Turns the paper white and makes the ink dark, keeping its colour and its soft edges. Works in place; transparency is left alone. */
export function whitenPaper(img: Pixels): void {
  const { width: w, height: h, data: d } = img;
  const { lum, at } = readPaper(d, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    const paper = at(x, y), share = lum[i] / paper;
    const ink = Math.min(1, Math.max(0, (PAPER_FROM - share) / (PAPER_FROM - INK_FULL)));
    if (ink === 0) { d[o] = d[o + 1] = d[o + 2] = 255; continue; }
    const even = 255 / paper; // as if the light were the same everywhere
    const dark = Math.min(1, INK_MAX / Math.max(1, lum[i] * even));
    for (let c = 0; c < 3; c++) d[o + c] = 255 + ink * (Math.min(255, d[o + c] * even) * dark - 255);
  }
}
