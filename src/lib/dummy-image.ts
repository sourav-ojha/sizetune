// Pure rules for the dummy image generator (FEATURE-082): sizes, limits, file names, text fitting and the filler that brings a
// generated picture to an exact file size. No DOM, so they are unit tested. The filler is for pictures made on that page only;
// the compression engine refuses padding (src/lib/engine/options.ts).
import { crc32 } from './zip';
import { DEFAULT_LIMITS, MAX_OUTPUT_PIXELS } from './engine/limits';
import { fitText, LINE_HEIGHT } from './meme';

export type Format = 'png' | 'jpg';
export type Unit = 'bytes' | 'KB' | 'MB';
export interface Size { w: number; h: number }

const MB = 1024 * 1024;
export const UNIT_BYTES: Record<Unit, number> = { bytes: 1, KB: 1024, MB };
export const DUMMY_LIMITS = Object.freeze({
  maxSide: DEFAULT_LIMITS.maxSide,
  maxPixels: MAX_OUTPUT_PIXELS,
  maxImages: 20,
  maxFileBytes: 50 * MB,
  maxZipBytes: 100 * MB,
  maxText: 100,
});
export const ZIP_NAME = 'dummy-images.zip';

/** Common sizes, described by shape or use and not as any platform's official size. */
export const COMMON_SIZES: ReadonlyArray<Size & { use: string }> = [
  { w: 300, h: 250, use: 'small box' },
  { w: 728, h: 90, use: 'wide banner' },
  { w: 160, h: 600, use: 'narrow column' },
  { w: 300, h: 600, use: 'wide column' },
  { w: 320, h: 50, use: 'phone banner' },
  { w: 1200, h: 630, use: 'link preview' },
  { w: 1080, h: 1080, use: 'large square' },
  { w: 1080, h: 1920, use: 'tall phone screen' },
  { w: 1280, h: 720, use: 'video thumbnail' },
  { w: 1920, h: 1080, use: 'full HD screen' },
  { w: 400, h: 400, use: 'small square' },
];

const nf = new Intl.NumberFormat('en-US');
const n = (v: number) => nf.format(v);

/** The size as people write it, also the default text of the picture. No thousands separator, so it can be copied into code. */
export const sizeLabel = (s: Size): string => `${s.w} × ${s.h}`;
export const sameSize = (a: Size, b: Size): boolean => a.w === b.w && a.h === b.h;
/** Built from numbers only, so nothing the visitor types reaches a file name. */
export const dummyName = (s: Size, format: Format): string => `dummy-${s.w}x${s.h}.${format}`;

/** A whole number of pixels within the side limit, or null. */
export function parseSide(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const v = Number(t);
  return v >= 1 && v <= DUMMY_LIMITS.maxSide ? v : null;
}

/** Reads the two fields. `bad` says which of them to mark. */
export function parseSize(width: string, height: string): { size: Size } | { error: string; bad: { w: boolean; h: boolean } } {
  const w = parseSide(width), h = parseSide(height);
  if (w === null || h === null) return { error: `Use whole numbers from 1 to ${n(DUMMY_LIMITS.maxSide)} px for the width and the height.`, bad: { w: w === null, h: h === null } };
  if (w * h > DUMMY_LIMITS.maxPixels) return { error: `${n(w)} × ${n(h)} is ${n(w * h)} pixels. An image can have at most ${n(DUMMY_LIMITS.maxPixels)} pixels, so make it narrower or shorter.`, bad: { w: true, h: true } };
  return { size: { w, h } };
}

/** Reads the exact file size field; a decimal such as 1.5 MB is rounded to whole bytes. */
export function parseExact(text: string, unit: Unit): { bytes: number } | { error: string } {
  const t = text.trim();
  const bytes = /^(\d+\.?\d*|\.\d+)$/.test(t) ? Math.round(Number(t) * UNIT_BYTES[unit]) : 0;
  if (bytes < 1) return { error: 'Type a file size above zero, for example 5 or 1.5.' };
  if (bytes > DUMMY_LIMITS.maxFileBytes) return { error: `The file size can be at most ${n(DUMMY_LIMITS.maxFileBytes / MB)} MB (${n(DUMMY_LIMITS.maxFileBytes)} bytes) for each image.` };
  return { bytes };
}

/** The reason a set is too large for one ZIP, or null. */
export function zipTotalError(count: number, totalBytes: number): string | null {
  if (totalBytes <= DUMMY_LIMITS.maxZipBytes) return null;
  return `These ${count} images come to ${n(totalBytes)} bytes. One ZIP can hold at most ${n(DUMMY_LIMITS.maxZipBytes / MB)} MB (${n(DUMMY_LIMITS.maxZipBytes)} bytes) of images, so choose a smaller file size or remove some sizes.`;
}

/** Tries to add a size to the ones after the main image. */
export function addSize(main: Size | null, extras: Size[], size: Size): { extras: Size[] } | { error: string } {
  if ((main && sameSize(main, size)) || extras.some((e) => sameSize(e, size))) return { error: `${sizeLabel(size)} is already in the set, so it was not added again.` };
  // One of them may repeat the main size (see imageSet). It is not an image of its own, so it gives way before the set counts as full.
  const others = extras.length + 1 < DUMMY_LIMITS.maxImages || !main ? extras : extras.filter((e) => !sameSize(e, main));
  if (others.length + 1 >= DUMMY_LIMITS.maxImages) return { error: `The set is full: ${DUMMY_LIMITS.maxImages} images is the most. Remove one to add another.` };
  return { extras: [...others, size] };
}

/** Every image of the set once: the main size may since have been changed to one that was added before. */
export const imageSet = (main: Size, extras: Size[]): Size[] => [main, ...extras.filter((e) => !sameSize(e, main))];

/** "#369", "336699" or "#336699" as #336699; null for anything else. */
export function hexColour(text: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  return m ? `#${(m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase()}` : null;
}

// ---- Text ----

/** Below this the letters cannot be read, so the picture is made without them. */
export const MIN_TEXT_PX = 8;
const TEXT_SHARE = 0.84; // of the width and of the height; the rest is margin
export interface Ink { width: number; ascent: number; descent: number }
export interface TextLayout { px: number; lines: Array<{ text: string; /** Baseline, from the top of the picture. */ y: number }> }

/**
 * The largest text that stays inside the picture, centred: short text on one line, longer text wrapped between words, and a word is
 * only cut when it cannot fit whole at a readable size. Null when nothing readable fits. `inkAt(px)` measures a line at that font size.
 */
export function layoutText(text: string, size: Size, inkAt: (px: number) => (line: string) => Ink, oneLine: boolean): TextLayout | null {
  const maxW = size.w * TEXT_SHARE, maxH = size.h * TEXT_SHARE;
  const whole = oneLine ? [text] : text.split(/\s+/).filter(Boolean);
  const widest = (px: number) => Math.max(...whole.map((s) => inkAt(px)(s).width));
  let want = Math.max(MIN_TEXT_PX, Math.floor(Math.min(size.h * 0.5, size.w * 0.15)));
  const natural = widest(want);
  if (natural > maxW) {
    let px = Math.floor((want * maxW) / natural);
    while (px >= MIN_TEXT_PX && widest(px) > maxW) px--;
    if (px >= MIN_TEXT_PX) want = px;
    else if (oneLine) return null;
  }
  for (let px = want; px >= MIN_TEXT_PX;) {
    const ink = inkAt(px);
    const fit = oneLine ? { px, lines: [text] } : fitText(text, maxW, maxH, px, (p) => (s) => inkAt(p)(s).width, MIN_TEXT_PX);
    if (fit.px !== px) { px = fit.px; continue; }
    const step = px * LINE_HEIGHT;
    const cap = ink('0').ascent; // centre on the height of a digit, so sizes sit exactly in the middle
    const top = (size.h - fit.lines.length * step) / 2;
    const lines = fit.lines.map((line, i) => ({ text: line, y: top + (i + 0.5) * step + cap / 2 }));
    // Real ink, not the font size: stacked accents can be much taller than a line.
    const inside = !('clipped' in fit && fit.clipped) && fit.lines.length * step <= maxH
      && lines.every((l) => { const k = ink(l.text); return k.width <= maxW && l.y - k.ascent >= 0 && l.y + k.descent <= size.h; });
    if (inside) return { px, lines };
    px--;
  }
  return null;
}

// ---- Filler ----

/** Smallest and largest block of filler, headers included. A JPG segment holds 65,533 bytes at most; the PNG block size is our choice. */
export const FILLER = Object.freeze({
  jpg: { min: 4, max: 2 + 65_535 },
  png: { min: 12, max: MB },
});
const PHRASE = 'Filler data of a SizeTune dummy image. ';
/** Ancillary, private and safe to copy, as the PNG specification asks of a chunk that programs may ignore. */
export const PNG_FILLER_TYPE = 'fiLl';

/** Block sizes that add up to exactly `gap`: as many of the largest as fit, then one or two more. Null when `gap` is below the minimum. */
function blockSizes(gap: number, { min, max }: { min: number; max: number }): { full: number; rest: number[] } | null {
  if (gap === 0) return { full: 0, rest: [] };
  if (gap < min) return null;
  const full = Math.floor(gap / max), rest = gap % max;
  if (rest === 0) return { full, rest: [] };
  if (rest >= min) return { full, rest: [rest] };
  return { full: full - 1, rest: [max + rest - min, min] }; // the remainder is too small for a block, so the last full one gives way
}

const fillText = (out: Uint8Array, from: number, to: number) => { for (let i = from; i < to; i++) out[i] = PHRASE.charCodeAt((i - from) % PHRASE.length); };

function jpgBlock(size: number): Uint8Array {
  const b = new Uint8Array(size);
  b[0] = 0xff; b[1] = 0xfe;
  new DataView(b.buffer).setUint16(2, size - 2); // the length counts itself, not the marker
  fillText(b, 4, size);
  return b;
}

function pngBlock(size: number): Uint8Array {
  const b = new Uint8Array(size), v = new DataView(b.buffer);
  v.setUint32(0, size - 12);
  for (let i = 0; i < 4; i++) b[4 + i] = PNG_FILLER_TYPE.charCodeAt(i);
  fillText(b, 8, size - 4);
  v.setUint32(size - 4, crc32(b.subarray(4, size - 4)));
  return b;
}

/** After the opening APPn segments, where a comment is allowed and the JFIF header still comes first. */
function jpgInsertAt(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw new Error('not a JPG');
  let p = 2;
  while (b[p] === 0xff && b[p + 1] >= 0xe0 && b[p + 1] <= 0xef) p += 2 + ((b[p + 2] << 8) | b[p + 3]);
  if (b[p] !== 0xff) throw new Error('not a JPG');
  return p;
}

/** Just before the end chunk. */
function pngInsertAt(b: Uint8Array): number {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 20 || v.getUint32(0) !== 0x89504e47) throw new Error('not a PNG');
  for (let p = 8; p + 12 <= b.length; p += 12 + v.getUint32(p)) if (v.getUint32(p + 4) === 0x49454e44) return p;
  throw new Error('not a PNG');
}

export type Exact =
  | { ok: true; /** The file in order. A large filler is one block many times over, so it takes little memory. */ parts: Uint8Array[] }
  | { ok: false; reason: 'too-small'; smallest: number }
  | { ok: false; reason: 'gap'; nearest: [number, number] };

/** Brings a generated picture to exactly `target` bytes with filler that picture programs skip. The picture data is not changed. */
export function toExactSize(file: Uint8Array, format: Format, target: number): Exact {
  const gap = target - file.length;
  if (gap < 0) return { ok: false, reason: 'too-small', smallest: file.length };
  if (gap === 0) return { ok: true, parts: [file] };
  const kind = FILLER[format];
  const sizes = blockSizes(gap, kind);
  if (!sizes) return { ok: false, reason: 'gap', nearest: [file.length, file.length + kind.min] };
  const make = format === 'jpg' ? jpgBlock : pngBlock;
  const at = format === 'jpg' ? jpgInsertAt(file) : pngInsertAt(file);
  const filler: Uint8Array[] = sizes.full > 0 ? new Array<Uint8Array>(sizes.full).fill(make(kind.max)) : [];
  return { ok: true, parts: [file.subarray(0, at), ...filler, ...sizes.rest.map(make), file.subarray(at)] };
}

/** Why the exact size cannot be made for this image, and what would work. */
export function exactProblem(size: Size, e: Exclude<Exact, { ok: true }>): string {
  return e.reason === 'too-small'
    ? `The ${sizeLabel(size)} image cannot be that small. The smallest size that works for it is ${n(e.smallest)} bytes.`
    : `The ${sizeLabel(size)} image cannot have exactly that size, because the filler needs a few bytes more. The nearest sizes that work are ${n(e.nearest[0])} and ${n(e.nearest[1])} bytes.`;
}
