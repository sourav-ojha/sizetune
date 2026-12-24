/** The lines the checker adds about a picture's pixels (FEATURE-079). Pure. */
import { printSize } from '../tool/dpi-page';
import type { Dpi } from './dpi';

const ASSUMED_DPI = 300;
/** Ratios with both terms up to this read naturally (4:3, 16:9); anything bigger (683:384) is shown as a decimal. */
const SMALL_TERM = 32;

export function formatMegapixels(width: number, height: number): string {
  const mp = (width * height) / 1e6;
  if (mp < 0.005) return 'less than 0.01 MP';
  return `${mp < 0.1 ? mp.toFixed(2) : new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(mp)} MP`;
}

export function formatRatio(width: number, height: number): string {
  let a = width;
  let b = height;
  while (b) [a, b] = [b, a % b];
  const w = width / a;
  const h = height / a;
  return w <= SMALL_TERM && h <= SMALL_TERM ? `${w}:${h}` : `${(width / height).toFixed(2)}:1`;
}

export function printLine(width: number, height: number, dpi: Dpi | null): string {
  if (!dpi) return `${printSize(width, height, ASSUMED_DPI)} at ${ASSUMED_DPI} DPI (assumed: no resolution was read from this file)`;
  const recorded = dpi.x === dpi.y ? `${dpi.x}` : `${dpi.x} x ${dpi.y}`;
  return `${printSize(width, height, dpi.x, dpi.y)} at the recorded ${recorded} DPI`;
}
