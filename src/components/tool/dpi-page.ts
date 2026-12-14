/**
 * Logic for the DPI checker and converter page (FEATURE-073). Reads the density with the checker's reader and writes it with
 * stampDpi (FEATURE-013). The pixel data is never decoded or re-encoded: only header bytes change.
 */
import { readDpi, type Dpi } from '../check/dpi';
import { stampDpi } from './dpi';

export const DPI_PRESETS = [200, 300, 600] as const;
export const MAX_DPI = 65535;
/** Bytes read for the header scan; JFIF and EXIF density sit in the first segments. */
export const HEAD_BYTES = 256 * 1024;

export type DpiMime = 'image/jpeg' | 'image/png';

/** The format from the magic bytes: a writable one, WebP (readable size, no DPI writing), or null. */
export function sniffDpiKind(b: Uint8Array): DpiMime | 'image/webp' | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 12 && String.fromCharCode(b[0], b[1], b[2], b[3], b[8], b[9], b[10], b[11]) === 'RIFFWEBP') return 'image/webp';
  return null;
}

export function readFileDpi(head: Uint8Array): Dpi | null { return readDpi(head); }

/** "300 DPI", "300 x 150 DPI" when the two axes differ, or "not stored". */
export function describeDpi(d: Dpi | null): string {
  if (!d) return 'not stored';
  return d.x === d.y ? `${d.x} DPI` : `${d.x} x ${d.y} DPI`;
}

export type ParsedDpi = { ok: true; dpi: number } | { ok: false; error: string };

export function parseDpi(text: string): ParsedDpi {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return { ok: false, error: `Type a whole number of DPI from 1 to ${MAX_DPI}.` };
  const dpi = Number(t);
  if (dpi < 1 || dpi > MAX_DPI) return { ok: false, error: `DPI must be between 1 and ${MAX_DPI}.` };
  return { ok: true, dpi };
}

const one = (n: number) => n.toFixed(1);
const two = (n: number) => n.toFixed(2);

/** "21.0 x 29.7 cm (8.27 x 11.69 in)" for a pixel size printed at `dpi`. */
export function printSize(width: number, height: number, dpi: number, dpiY: number = dpi): string {
  const wi = width / dpi; const hi = height / dpiY;
  return `${one(wi * 2.54)} x ${one(hi * 2.54)} cm (${two(wi)} x ${two(hi)} in)`;
}

export type SetResult = { ok: true; bytes: Uint8Array; mime: DpiMime; ext: string } | { ok: false; error: string };

/** The file with its density set to `dpi` on both axes, pixels untouched. */
export function setDpi(bytes: Uint8Array, dpi: number): SetResult {
  const kind = sniffDpiKind(bytes);
  if (kind !== 'image/jpeg' && kind !== 'image/png') return { ok: false, error: 'DPI can only be written to JPEG and PNG files.' };
  const out = stampDpi(bytes, kind, dpi);
  if (!out) return { ok: false, error: 'The DPI could not be written to this file. It may be damaged, or stored in a way (such as CMYK or RGB without a standard header) where a DPI tag would change its colours.' };
  return { ok: true, bytes: out, mime: kind, ext: kind === 'image/jpeg' ? 'jpg' : 'png' };
}

/** "photo.jpg" at 300 DPI becomes "photo-300dpi.jpg". */
export function outputName(name: string, dpi: number, ext: string): string {
  const base = name.replace(/\.[^./\\]+$/, '') || 'image';
  return `${base}-${dpi}dpi.${ext}`;
}
