// Pure helpers for the meme maker (FEATURE-070): wrapping, fitting and placing the top and bottom text. No DOM, so they are unit tested.

/** Allowed range of the text size, as a percentage of the picture height. */
export const SIZE_RANGE: [number, number] = [4, 20];
export const DEFAULT_SIZE_PCT = 10;
/** The smallest font the text is shrunk to before it is clipped instead. */
export const MIN_FONT_PX = 10;
export const LINE_HEIGHT = 1.12;

export type Measure = (text: string) => number;

/** Words split on spaces; a single word wider than `maxW` is cut into pieces that fit, so no line is ever too wide to draw. */
export function wrapLines(text: string, maxW: number, measure: Measure): string[] {
  const lines: string[] = [];
  let cur = '';
  const push = () => { if (cur) lines.push(cur); cur = ''; };
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    let word = raw;
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= maxW) { cur = next; continue; }
    push();
    // the word alone is too wide: break it by characters (code points, so emoji stay whole)
    while (measure(word) > maxW && [...word].length > 1) {
      const chars = [...word];
      let n = chars.length - 1;
      while (n > 1 && measure(chars.slice(0, n).join('')) > maxW) n--;
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    cur = word;
  }
  push();
  return lines;
}

export interface Fit { px: number; lines: string[]; /** true when even the smallest size does not fit the height */ clipped: boolean }

/** The largest font size up to `wantPx` whose wrapped text fits `maxW` x `maxH`. `measureAt(px)` returns a measure for that size. At the floor the text is cut to the lines that fit. */
export function fitText(text: string, maxW: number, maxH: number, wantPx: number, measureAt: (px: number) => Measure, minPx = MIN_FONT_PX): Fit {
  if (!text.trim()) return { px: wantPx, lines: [], clipped: false };
  const lo = Math.max(1, Math.min(minPx, Math.round(wantPx)));
  let px = Math.max(1, Math.round(wantPx));
  for (;;) {
    const lines = wrapLines(text, maxW, measureAt(px));
    if (lines.length * px * LINE_HEIGHT <= maxH) return { px, lines, clipped: false };
    if (px <= lo) {
      const keep = Math.max(1, Math.floor(maxH / (px * LINE_HEIGHT)));
      return { px, lines: lines.slice(0, keep), clipped: lines.length > keep };
    }
    px = Math.max(lo, px - Math.max(1, Math.floor(px * 0.06)));
  }
}

/** Font size wanted for a picture of this height and a size percentage (clamped to the range; NaN gives the default). */
export function fontPx(photoH: number, pct: number): number {
  const p = Number.isFinite(pct) ? Math.min(SIZE_RANGE[1], Math.max(SIZE_RANGE[0], pct)) : DEFAULT_SIZE_PCT;
  return Math.max(1, Math.round((photoH * p) / 100));
}

/** Top of each line (`textBaseline = 'top'`): the top block starts under the margin, the bottom block ends above it. */
export function blockTops(place: 'top' | 'bottom', count: number, px: number, photoH: number, marginPx: number): number[] {
  const step = px * LINE_HEIGHT;
  const start = place === 'top' ? marginPx : photoH - marginPx - count * step;
  return Array.from({ length: count }, (_, i) => Math.round(start + i * step));
}

/** The size to draw at: the source size, scaled down (keeping the shape) only if it has more than `maxPixels`. */
export function exportSize(w: number, h: number, maxPixels: number): { w: number; h: number; scaled: boolean } {
  if (w * h <= maxPixels) return { w, h, scaled: false };
  const k = Math.sqrt(maxPixels / (w * h));
  return { w: Math.max(1, Math.floor(w * k)), h: Math.max(1, Math.floor(h * k)), scaled: true };
}
