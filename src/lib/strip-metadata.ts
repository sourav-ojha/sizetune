/**
 * Remove embedded metadata from JPEG, PNG and WebP by dropping whole segments or chunks. Pixel data is copied byte for byte,
 * so nothing is re-encoded. Pure functions on bytes, no DOM. Every read is bounds-checked and every loop advances, so a
 * malformed file returns { ok: false } and never throws or hangs.
 *
 * Dropped: JPEG APP1 (Exif, XMP and any other), APP3-APP13 and APP15, comments, and a non-ICC APP2 (for example the MPF index);
 * PNG eXIf, tEXt, iTXt, zTXt, tIME; WebP EXIF and XMP chunks. Kept: JFIF, Adobe colour marker, and ICC colour profiles.
 * Bytes after the JPEG end marker, the PNG IEND chunk and the WebP RIFF size are not copied.
 */
import { tiffHasGps } from './engine/inspect';

export type MetaGroup = 'gps' | 'exif' | 'xmp' | 'iptc' | 'comment' | 'text' | 'time' | 'other';

/** The wording shown to people for each group. */
export const GROUP_LABEL: Record<MetaGroup, string> = {
  gps: 'Location (GPS)',
  exif: 'Camera and photo details (EXIF)',
  xmp: 'Editing and rights data (XMP)',
  iptc: 'Caption and credit data (IPTC)',
  comment: 'Comments',
  text: 'Text notes',
  time: 'Last-saved time',
  other: 'Other embedded data',
};
const ORDER: MetaGroup[] = ['gps', 'exif', 'xmp', 'iptc', 'comment', 'text', 'time', 'other'];

export type StripResult = { ok: true; bytes: Uint8Array; removed: MetaGroup[] } | { ok: false; error: string };

const fail = (error: string): StripResult => ({ ok: false, error });
const ascii = (b: Uint8Array, o: number, s: string) => o >= 0 && o + s.length <= b.length && [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
const u32le = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const EXTRANEOUS_MAX = 64 * 1024;

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const finish = (parts: Uint8Array[], found: Set<MetaGroup>): StripResult => ({ ok: true, bytes: join(parts), removed: ORDER.filter((g) => found.has(g)) });

/** Metadata groups held in a TIFF block (EXIF payload): always "exif", plus "gps" when a GPS block is present. */
function exifGroups(found: Set<MetaGroup>, b: Uint8Array, from: number, to: number) {
  found.add('exif');
  if (tiffHasGps(b, from, to)) found.add('gps');
}

function stripJpeg(b: Uint8Array): StripResult {
  const n = b.length;
  if (n < 4 || b[0] !== 0xff || b[1] !== 0xd8) return fail('This is not a JPEG file.');
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  const found = new Set<MetaGroup>();
  let i = 2;
  let extraneous = 0;
  while (i < n) {
    if (b[i] !== 0xff) { // stray bytes between segments are tolerated by decoders, so they are dropped, within a limit
      if (++extraneous > EXTRANEOUS_MAX) return fail('This JPEG is damaged: too many stray bytes between its parts.');
      i++; continue;
    }
    const start = i;
    while (i < n && b[i] === 0xff) i++; // fill bytes
    if (i >= n) break;
    const m = b[i++];
    if (m === 0x00) { continue; } // FF00 outside a scan is junk
    if (m === 0xd9) { parts.push(b.subarray(start, i)); return finish(parts, found); } // EOI
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { parts.push(b.subarray(start, i)); continue; } // no length
    if (i + 2 > n) return fail('This JPEG is incomplete: it stops inside a segment header.');
    const len = (b[i] << 8) | b[i + 1];
    if (len < 2 || i + len > n) return fail('This JPEG is damaged or incomplete: a segment is longer than the file.');
    const body = i + 2, end = i + len;
    const seg = b.subarray(start, end);
    i = end;
    let drop: MetaGroup | null = null;
    if (m === 0xfe) drop = 'comment';
    else if (m === 0xe1) {
      if (ascii(b, body, 'Exif\0\0')) { exifGroups(found, b, body + 6, end); drop = 'exif'; }
      else drop = ascii(b, body + 7, 'ns.adobe.com/xap/') ? 'xmp' : 'other';
    } else if (m === 0xed) drop = 'iptc';
    else if (m === 0xe2) drop = ascii(b, body, 'ICC_PROFILE\0') ? null : 'other';
    else if (m >= 0xe3 && m <= 0xef && m !== 0xee) drop = 'other';
    if (drop) { found.add(drop); continue; }
    parts.push(seg);
    if (m === 0xda) { // SOS: the entropy-coded data follows, copied verbatim up to the next real marker
      const scan = i;
      while (i < n) {
        if (b[i] !== 0xff) { i++; continue; }
        const next = b[i + 1];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) { i += 2; continue; }
        if (next === 0xff) { i++; continue; }
        if (next === undefined) return fail('This JPEG is incomplete: it ends inside the picture data.');
        break;
      }
      parts.push(b.subarray(scan, i));
    }
  }
  return fail('This JPEG is incomplete: the end of the picture is missing.');
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_DROP: Record<string, MetaGroup> = { eXIf: 'exif', tEXt: 'text', iTXt: 'text', zTXt: 'text', tIME: 'time' };

function stripPng(b: Uint8Array): StripResult {
  const n = b.length;
  if (n < 20 || PNG_SIG.some((v, k) => b[k] !== v)) return fail('This is not a PNG file.');
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  const found = new Set<MetaGroup>();
  let i = 8;
  while (i + 12 <= n) {
    const len = u32be(b, i);
    const end = i + 12 + len;
    if (end > n) return fail('This PNG is damaged or incomplete: a chunk is longer than the file.');
    const type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    const group = PNG_DROP[type];
    if (group) {
      found.add(group);
      if (type === 'eXIf') exifGroups(found, b, i + 8, i + 8 + len);
    } else parts.push(b.subarray(i, end));
    i = end;
    if (type === 'IEND') return finish(parts, found);
  }
  return fail('This PNG is incomplete: the end of the picture is missing.');
}

function stripWebp(b: Uint8Array): StripResult {
  const n = b.length;
  if (n < 20 || !ascii(b, 0, 'RIFF') || !ascii(b, 8, 'WEBP')) return fail('This is not a WebP file.');
  const total = 8 + u32le(b, 4);
  if (total > n) return fail('This WebP is incomplete: the file is shorter than it says.');
  const parts: Uint8Array[] = [];
  const found = new Set<MetaGroup>();
  let i = 12;
  while (i + 8 <= total) {
    const len = u32le(b, i + 4);
    const end = i + 8 + len + (len & 1);
    if (i + 8 + len > total) return fail('This WebP is damaged: a chunk is longer than the file.');
    const end2 = Math.min(end, total);
    if (ascii(b, i, 'EXIF')) {
      const from = i + 8 + (ascii(b, i + 8, 'Exif\0\0') ? 6 : 0);
      exifGroups(found, b, from, i + 8 + len);
    } else if (ascii(b, i, 'XMP ')) found.add('xmp');
    else {
      if (ascii(b, i, 'VP8X') && len >= 10) { // the flags byte says which metadata the file has; it must say none
        const head = b.slice(i, end2);
        head[8] &= ~0x0c;
        parts.push(head);
      } else parts.push(b.subarray(i, end2));
    }
    i = end;
  }
  const body = join(parts);
  const out = new Uint8Array(12 + body.length);
  out.set(b.subarray(0, 12));
  out.set(body, 12);
  const size = out.length - 8;
  out[4] = size & 0xff; out[5] = (size >>> 8) & 0xff; out[6] = (size >>> 16) & 0xff; out[7] = (size >>> 24) & 0xff;
  return { ok: true, bytes: out, removed: ORDER.filter((g) => found.has(g)) };
}

/** Returns a copy of an image with its metadata removed, and the groups that were removed. Never throws. */
export function stripMetadata(bytes: Uint8Array): StripResult {
  try {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return stripJpeg(bytes);
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return stripPng(bytes);
    if (ascii(bytes, 0, 'RIFF')) return stripWebp(bytes);
    return fail('This tool handles JPEG, PNG and WebP.');
  } catch {
    return fail('This file could not be read safely.');
  }
}

/** The metadata groups an image holds (empty when it is clean), or an error. Used before cleaning and again on the output. */
export function listMetadata(bytes: Uint8Array): { ok: true; groups: MetaGroup[] } | { ok: false; error: string } {
  const r = stripMetadata(bytes);
  return r.ok ? { ok: true, groups: r.removed } : r;
}
