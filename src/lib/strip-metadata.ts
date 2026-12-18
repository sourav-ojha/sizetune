/**
 * Remove embedded metadata from JPEG, PNG and WebP by copying ONLY known pixel and colour structures (an allowlist), so
 * anything unknown, including formats that do not exist yet, is dropped. Pixel data is copied byte for byte, nothing is
 * re-encoded. Pure functions on bytes, no DOM. Every read is bounds-checked and every loop advances, so a malformed file
 * returns { ok: false } and never throws or hangs.
 *
 * Kept: JPEG SOI, SOF*, DHT, DQT, DRI, DNL, DAC, SOS with its scan data, RSTn, EOI, ICC_PROFILE (APP2), a plain 16-byte JFIF
 * header (rebuilt without its thumbnail when it declares one) and the standard 12-byte Adobe marker; PNG IHDR, PLTE, IDAT, IEND,
 * iCCP, sRGB, gAMA, cHRM, pHYs, tRNS, bKGD, sBIT, acTL, fcTL, fdAT; WebP VP8, VP8L, VP8X (EXIF and XMP flags cleared), ALPH,
 * ANIM, ANMF (with only its picture sub-chunks) and ICCP. Everything else is removed. Bytes after the JPEG end marker, the PNG
 * IEND chunk and the WebP RIFF size are not copied. The output is checked again by verify-clean.ts, which shares nothing with this file.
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

// Marker bytes copied as they are: SOF0-3, 5-7, 9-11, 13-15, DHT, DAC, DQT, DNL, DRI and SOS (RSTn, SOI, EOI, TEM have no body and are handled apart).
const JPEG_KEEP = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcc, 0xcd, 0xce, 0xcf, 0xdb, 0xdc, 0xdd, 0xda]);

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
    let keep: Uint8Array | null = seg;
    if (JPEG_KEEP.has(m)) { /* picture structure */ }
    else if (m === 0xe0) { // JFIF only, and never a thumbnail (JFXX and every other APP0 are dropped)
      if (len >= 16 && ascii(b, body, 'JFIF\0')) {
        if (len === 16 && b[body + 12] === 0 && b[body + 13] === 0) keep = seg;
        else {
          keep = new Uint8Array(18);
          keep.set([0xff, 0xe0, 0x00, 0x10]);
          keep.set(b.subarray(body, body + 12), 4);
          drop = 'other'; // a thumbnail, or extra bytes, were removed; the header itself stays
        }
      } else { keep = null; drop = 'other'; }
    } else if (m === 0xe2 && ascii(b, body, 'ICC_PROFILE\0')) { /* colour profile */ }
    else if (m === 0xee && len === 14 && ascii(b, body, 'Adobe')) { /* colour transform marker */ }
    else {
      keep = null;
      if (m === 0xfe) drop = 'comment';
      else if (m === 0xe1) {
        if (ascii(b, body, 'Exif\0\0')) { exifGroups(found, b, body + 6, end); drop = 'exif'; }
        else drop = ascii(b, body + 7, 'ns.adobe.com/xap/') ? 'xmp' : 'other';
      } else if (m === 0xed) drop = 'iptc';
      else drop = 'other';
    }
    if (drop) found.add(drop);
    if (!keep) continue;
    parts.push(keep);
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
const PNG_KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'iCCP', 'sRGB', 'gAMA', 'cHRM', 'pHYs', 'tRNS', 'bKGD', 'sBIT', 'acTL', 'fcTL', 'fdAT']);
const PNG_NAMED: Record<string, MetaGroup> = { eXIf: 'exif', tEXt: 'text', iTXt: 'text', zTXt: 'text', tIME: 'time' };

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
    if (!PNG_KEEP.has(type)) {
      found.add(PNG_NAMED[type] ?? 'other');
      if (type === 'eXIf') exifGroups(found, b, i + 8, i + 8 + len);
    } else parts.push(b.subarray(i, end));
    i = end;
    if (type === 'IEND') return finish(parts, found);
  }
  return fail('This PNG is incomplete: the end of the picture is missing.');
}

const WEBP_KEEP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
const WEBP_FRAME_KEEP = new Set(['VP8 ', 'VP8L', 'ALPH']);

/** Walks RIFF chunks in [from, to). Calls keep(type, start, end, len) for each, and returns false when one overruns. */
function eachChunk(b: Uint8Array, from: number, to: number, each: (type: string, start: number, bodyEnd: number, end: number) => void): boolean {
  let i = from;
  while (i + 8 <= to) {
    const len = u32le(b, i + 4);
    if (i + 8 + len > to) return false;
    const end = i + 8 + len + (len & 1);
    each(String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]), i, i + 8 + len, Math.min(end, to));
    i = end;
  }
  return true;
}

function stripWebp(b: Uint8Array): StripResult {
  const n = b.length;
  if (n < 20 || !ascii(b, 0, 'RIFF') || !ascii(b, 8, 'WEBP')) return fail('This is not a WebP file.');
  const total = 8 + u32le(b, 4);
  if (total > n) return fail('This WebP is incomplete: the file is shorter than it says.');
  const parts: Uint8Array[] = [];
  const found = new Set<MetaGroup>();
  const ok = eachChunk(b, 12, total, (type, i, bodyEnd, end) => {
    const len = bodyEnd - i - 8;
    if (type === 'EXIF') exifGroups(found, b, i + 8 + (ascii(b, i + 8, 'Exif\0\0') ? 6 : 0), bodyEnd);
    else if (type === 'XMP ') found.add('xmp');
    else if (!WEBP_KEEP.has(type)) found.add('other');
    else if (type === 'VP8X' && len >= 10) { // the flags byte says which metadata the file has; it must say none
      const head = b.slice(i, end);
      head[8] &= ~0x0c;
      parts.push(head);
    } else if (type === 'ANMF' && len >= 16) { // a frame: 16 header bytes, then picture sub-chunks only
      const sub: Uint8Array[] = [];
      eachChunk(b, i + 24, bodyEnd, (t, s, _e, e) => { if (WEBP_FRAME_KEEP.has(t)) sub.push(b.subarray(s, e)); else found.add('other'); });
      const payload = join([b.subarray(i + 8, i + 24), ...sub]);
      const head = new Uint8Array(8);
      head.set([0x41, 0x4e, 0x4d, 0x46]);
      head[4] = payload.length & 0xff; head[5] = (payload.length >>> 8) & 0xff; head[6] = (payload.length >>> 16) & 0xff; head[7] = (payload.length >>> 24) & 0xff;
      parts.push(head, payload);
      if (payload.length & 1) parts.push(new Uint8Array(1));
    } else if (type === 'ANMF') found.add('other');
    else parts.push(b.subarray(i, end));
  });
  if (!ok) return fail('This WebP is damaged: a chunk is longer than the file.');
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
