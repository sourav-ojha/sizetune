// Fields, crop shape, placement and checks for a thumb impression file (FEATURE-083). Pure functions.
import { fitAspect, fullRect, type Rect, type Size } from '../components/tool/crop';
import { formatDims, formatInt } from '../components/tool/format';
import { parseNumber } from '../components/tool/options';
import type { Rule, SheetBox } from './upload-rules';

export interface ThumbSpec { width: number; height: number; minKb: number; maxKb: number }
export type ThumbField = keyof ThumbSpec;
export type RawThumb = Record<ThumbField, string>;
export type ThumbErrors = Partial<Record<ThumbField, string>>;

const RANGE: Record<ThumbField, ['px' | 'kb', number, number]> = { width: ['px', 20, 4_000], height: ['px', 20, 4_000], minKb: ['kb', 1, 50_000], maxKb: ['kb', 1, 50_000] };

export function parseThumb(raw: RawThumb): { ok: true; spec: ThumbSpec } | { ok: false; errors: ThumbErrors } {
  const errors: ThumbErrors = {};
  const spec = { width: 0, height: 0, minKb: 0, maxKb: 0 };
  for (const f of Object.keys(RANGE) as ThumbField[]) {
    const [unit, low, top] = RANGE[f];
    const p = parseNumber(raw[f], unit);
    if (p.kind === 'ok' && Number.isInteger(p.value) && p.value >= low && p.value <= top) spec[f] = p.value;
    else errors[f] = `Enter a whole number between ${low} and ${formatInt(top)}.`;
  }
  // The minimum is counted at 1,024 bytes and the maximum at 1,000, so the file passes however a site counts.
  if (!errors.minKb && !errors.maxKb && spec.minKb * 1024 >= spec.maxKb * 1000) errors.maxKb = 'The largest size must be clearly larger than the smallest size.';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, spec };
}

/** The part of the picture to frame. `null` when no part is known to matter: then the largest box is taken from the middle. */
export type Area = Rect | null;

/** The box in the shape of the file that holds all of `area`. When the picture has no room for it, `area` itself: white is added later. */
export function thumbCrop(area: Area, ratio: number, natural: Size): Rect {
  if (!area) return fitAspect(fullRect(natural), ratio, natural);
  const c = fitAspect(area, ratio, natural);
  // One pixel of slack: whole pixels can leave the box that much short, and the area has a margin around the ink.
  const holds = c.x <= area.x + 1 && c.y <= area.y + 1 && c.x + c.width >= area.x + area.width - 1 && c.y + c.height >= area.y + area.height - 1;
  return holds ? c : area;
}

/** Where the crop goes in the file: as large as it fits, centred, never stretched. */
export function thumbBox(crop: Size, width: number, height: number): SheetBox {
  const k = Math.min(width / crop.width, height / crop.height);
  // A crop box has whole pixels, so its shape can be off by one of them. That is rounding, not missing picture: no white hairline for it.
  const side = (cropSide: number, full: number) => (full - cropSide * k <= Math.max(1, k) * 1.01 ? full : Math.max(1, Math.round(cropSide * k)));
  const w = side(crop.width, width), h = side(crop.height, height);
  return { width, height, x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h, enlarged: k > 1 };
}

export const addsWhite = (b: SheetBox): boolean => b.w < b.width || b.h < b.height;

/** Pass or fail for each thing the visitor asked for. */
export function thumbRules(f: { mime: string; bytes: number; width: number; height: number }, s: ThumbSpec): Rule[] {
  const rule = (id: string, ok: boolean, text: string): Rule => ({ id, status: ok ? 'pass' : 'fail', text });
  return [
    rule('pixels', f.width === s.width && f.height === s.height, `${formatDims(f.width, f.height)}. You asked for ${formatDims(s.width, s.height)}.`),
    rule('size', f.bytes >= s.minKb * 1024 && f.bytes <= s.maxKb * 1000, `${formatInt(f.bytes)} bytes. You asked for ${formatInt(s.minKb)} to ${formatInt(s.maxKb)} KB, checked here as ${formatInt(s.minKb * 1024)} to ${formatInt(s.maxKb * 1000)} bytes.`),
    rule('format', f.mime === 'image/jpeg', f.mime === 'image/jpeg' ? 'JPG format.' : 'Not a JPG file.'),
  ];
}
