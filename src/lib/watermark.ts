// Pure layout helpers for the watermark, add-text and add-logo workbench (FEATURE-061). No DOM, so they are unit tested.
// The logo box itself comes from `logoBox` in ./effects; text fitting comes from `fitFont` in ./caption.
import type { Box } from './effects';

export type TextPosition = 'tl' | 'tc' | 'tr' | 'cl' | 'c' | 'cr' | 'bl' | 'bc' | 'br';
export const TEXT_POSITIONS: ReadonlyArray<readonly [TextPosition, string]> = [
  ['tl', 'Top left'], ['tc', 'Top centre'], ['tr', 'Top right'],
  ['cl', 'Middle left'], ['c', 'Centre'], ['cr', 'Middle right'],
  ['bl', 'Bottom left'], ['bc', 'Bottom centre'], ['br', 'Bottom right'],
];

/** Text size as a percentage of the picture height, and opacity as a percentage. */
export const TEXT_SIZE_RANGE_PCT: [number, number] = [2, 30];
export const OPACITY_RANGE_PCT: [number, number] = [5, 100];
/** Longest text the page accepts. */
export const MAX_TEXT_LENGTH = 80;
/** Tilt of a watermark, in degrees (negative turns the text up to the right). */
export const WATERMARK_ANGLE_DEG = -30;
/** Distance of added text and a logo from the picture edge, as a percentage of the shorter side. */
export const EDGE_MARGIN_PCT = 2;

const num = (v: number, fallback: number) => (Number.isFinite(v) ? v : fallback);

/** Font size in pixels: `pct` of the picture height, kept inside the allowed range, never below 8 px. */
export function fontPx(canvasH: number, pct: number): number {
  const p = Math.min(TEXT_SIZE_RANGE_PCT[1], Math.max(TEXT_SIZE_RANGE_PCT[0], num(pct, TEXT_SIZE_RANGE_PCT[0])));
  return Math.max(8, Math.round((canvasH * p) / 100));
}

/** Opacity from 0 to 1. A value below the allowed range is raised to it; a value that is not a number means fully opaque. */
export function alphaOf(pct: number): number {
  if (!Number.isFinite(pct)) return 1;
  return Math.min(OPACITY_RANGE_PCT[1], Math.max(OPACITY_RANGE_PCT[0], pct)) / 100;
}

/** The box (top left corner and size) for a piece of text at one of nine positions, `marginPct` of the shorter side from the edges. Always inside the picture when it fits; text larger than the picture is pinned to the top left. */
export function textBox(i: { canvas: { w: number; h: number }; text: { w: number; h: number }; position: TextPosition; marginPct: number }): Box {
  const { canvas: c, text: t } = i;
  const m = Math.round((Math.min(c.w, c.h) * Math.min(25, Math.max(0, num(i.marginPct, 0)))) / 100);
  const known = TEXT_POSITIONS.some(([p]) => p === i.position);
  const pos = known ? i.position : 'c';
  const row = pos === 'c' ? 'c' : pos[0] === 'c' ? 'c' : pos[0];
  const col = pos === 'c' ? 'c' : pos[1];
  const x = col === 'l' ? m : col === 'r' ? c.w - t.w - m : Math.round((c.w - t.w) / 2);
  const y = row === 't' ? m : row === 'b' ? c.h - t.h - m : Math.round((c.h - t.h) / 2);
  return { x: Math.max(0, Math.min(c.w - t.w, x)), y: Math.max(0, Math.min(c.h - t.h, y)), w: t.w, h: t.h };
}

/** Centres of the repeated watermark tiles: a staggered grid turned by `angleDeg` about the middle of the picture. Only tiles that can touch the picture are returned. A tile with no size gives none. */
export function tileCenters(i: { canvas: { w: number; h: number }; tile: { w: number; h: number }; angleDeg: number }): Array<{ x: number; y: number }> {
  const { canvas: c, tile: t } = i;
  if (!(t.w > 0 && t.h > 0 && c.w > 0 && c.h > 0)) return [];
  const stepX = Math.max(t.w, t.h) * 1.5, stepY = t.h * 3;
  const a = (num(i.angleDeg, 0) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const r = Math.hypot(t.w, t.h) / 2;
  const reach = Math.hypot(c.w, c.h) / 2 + r;
  const nx = Math.ceil(reach / stepX) + 1, ny = Math.ceil(reach / stepY) + 1;
  const out: Array<{ x: number; y: number }> = [];
  for (let j = -ny; j <= ny; j++) {
    for (let k = -nx; k <= nx; k++) {
      const u = k * stepX + (Math.abs(j) % 2 === 1 ? stepX / 2 : 0), v = j * stepY;
      const x = c.w / 2 + u * cos - v * sin, y = c.h / 2 + u * sin + v * cos;
      if (x >= -r && x <= c.w + r && y >= -r && y <= c.h + r) out.push({ x, y });
    }
  }
  return out;
}
