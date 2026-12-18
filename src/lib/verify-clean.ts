/**
 * Independent check that an image holds nothing but pixel and colour structures. It is deliberately separate from
 * strip-metadata.ts and shares nothing with it: it walks the finished bytes and ACCEPTS only structures it knows to be
 * pixel or colour data. Anything else (including things nobody has heard of yet) makes the result "not clean".
 * Pure functions on bytes, no DOM, never throws.
 */
export type CleanCheck = { ok: true } | { ok: false; reason: string };

const bad = (reason: string): CleanCheck => ({ ok: false, reason });
const tag = (b: Uint8Array, o: number, n = 4) => String.fromCharCode(...b.subarray(o, o + n));
const be16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const be32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const le32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

// JPEG markers that carry only picture structure: SOF0-3, 5-7, 9-11, 13-15, DHT, DAC, DQT, DRI, DNL, SOS.
const JPEG_STRUCTURE = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcc, 0xcd, 0xce, 0xcf, 0xdb, 0xdc, 0xdd, 0xda]);

function checkJpeg(b: Uint8Array): CleanCheck {
  const n = b.length;
  if (n < 4 || b[0] !== 0xff || b[1] !== 0xd8) return bad('missing SOI');
  let i = 2;
  while (i < n) {
    if (b[i] !== 0xff) return bad('stray bytes between JPEG segments');
    while (i < n && b[i] === 0xff) i++;
    const m = b[i++];
    if (m === undefined) return bad('truncated JPEG');
    if (m === 0xd9) return i === n ? { ok: true } : bad('bytes after the JPEG end marker');
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) continue;
    if (i + 2 > n) return bad('truncated JPEG segment');
    const len = be16(b, i);
    if (len < 2 || i + len > n) return bad('JPEG segment overruns the file');
    const body = i + 2;
    if (m === 0xe0) {
      // only a plain JFIF header with no thumbnail
      if (len !== 16 || tag(b, body, 5) !== 'JFIF\0' || b[body + 12] !== 0 || b[body + 13] !== 0) return bad('JPEG APP0 is not a plain JFIF header');
    } else if (m === 0xe2) {
      if (tag(b, body, 12) !== 'ICC_PROFILE\0') return bad('JPEG APP2 is not an ICC profile');
    } else if (m === 0xee) {
      if (len !== 14 || tag(b, body, 5) !== 'Adobe') return bad('JPEG APP14 is not the standard Adobe marker');
    } else if (!JPEG_STRUCTURE.has(m)) return bad(`JPEG marker 0x${m.toString(16)} is not a known picture structure`);
    i += len;
    if (m === 0xda) {
      while (i < n) { // entropy-coded data up to the next real marker
        if (b[i] !== 0xff) { i++; continue; }
        const next = b[i + 1];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) { i += 2; continue; }
        if (next === 0xff) { i++; continue; }
        break;
      }
    }
  }
  return bad('JPEG end marker missing');
}

const PNG_ALLOWED = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'iCCP', 'sRGB', 'gAMA', 'cHRM', 'pHYs', 'tRNS', 'bKGD', 'sBIT', 'acTL', 'fcTL', 'fdAT']);

function checkPng(b: Uint8Array): CleanCheck {
  const n = b.length;
  if (n < 20 || tag(b, 1, 3) !== 'PNG') return bad('missing PNG signature');
  let i = 8;
  while (i + 12 <= n) {
    const len = be32(b, i);
    const type = tag(b, i + 4);
    const end = i + 12 + len;
    if (end > n) return bad('PNG chunk overruns the file');
    if (!PNG_ALLOWED.has(type)) return bad(`PNG chunk ${type} is not a known picture or colour chunk`);
    i = end;
    if (type === 'IEND') return i === n ? { ok: true } : bad('bytes after the PNG end chunk');
  }
  return bad('PNG end chunk missing');
}

const WEBP_TOP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
const WEBP_FRAME = new Set(['VP8 ', 'VP8L', 'ALPH']);

function walkRiff(b: Uint8Array, from: number, to: number, allowed: Set<string>, onChunk?: (type: string, at: number, len: number) => CleanCheck): CleanCheck {
  let i = from;
  while (i < to) {
    if (i + 8 > to) return bad('WebP chunk header overruns');
    const type = tag(b, i);
    const len = le32(b, i + 4);
    if (i + 8 + len > to) return bad('WebP chunk overruns');
    if (!allowed.has(type)) return bad(`WebP chunk "${type}" is not a known picture or colour chunk`);
    const r = onChunk?.(type, i + 8, len);
    if (r && !r.ok) return r;
    i += 8 + len + (len & 1);
  }
  return i === to ? { ok: true } : bad('WebP chunks do not fill the file exactly');
}

function checkWebp(b: Uint8Array): CleanCheck {
  const n = b.length;
  if (n < 20 || tag(b, 0) !== 'RIFF' || tag(b, 8) !== 'WEBP') return bad('missing RIFF/WEBP header');
  if (le32(b, 4) + 8 !== n) return bad('RIFF size does not match the file');
  return walkRiff(b, 12, n, WEBP_TOP, (type, at, len) => {
    if (type === 'VP8X') return len >= 10 && (b[at] & 0x0c) === 0 ? { ok: true } : bad('VP8X header is short or still flags EXIF or XMP');
    if (type === 'ANMF') return len >= 16 ? walkRiff(b, at + 16, at + len, WEBP_FRAME) : bad('ANMF frame is too short');
    return { ok: true };
  });
}

/** { ok: true } only when every structure in the image is a known pixel or colour structure and nothing follows the end marker. */
export function verifyClean(bytes: Uint8Array): CleanCheck {
  try {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return checkJpeg(bytes);
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return checkPng(bytes);
    if (tag(bytes, 0) === 'RIFF') return checkWebp(bytes);
    return bad('unknown image type');
  } catch {
    return bad('could not be read');
  }
}
