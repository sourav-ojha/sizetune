/** Builds image files that carry metadata, in code, from the committed plain fixtures. Shared by the unit and browser tests. */
import fs from 'node:fs';
import path from 'node:path';

const FIX = path.join(import.meta.dirname, '../fixtures');
export const fixture = (name: string): Buffer => fs.readFileSync(path.join(FIX, name));

const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A little-endian TIFF block with a Make tag, and (optionally) a GPS IFD holding one tag. */
export function tiff(withGps = true): Buffer {
  const make = Buffer.from('TestCam\0');
  const b = Buffer.alloc(8 + 2 + 12 * (withGps ? 2 : 1) + 4 + make.length + (withGps ? 2 + 12 + 4 : 0));
  b.write('II', 0); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4);
  const count = withGps ? 2 : 1;
  b.writeUInt16LE(count, 8);
  const makeAt = 10 + 12 * count + 4;
  b.writeUInt16LE(0x010f, 10); b.writeUInt16LE(2, 12); b.writeUInt32LE(make.length, 14); b.writeUInt32LE(makeAt, 18);
  make.copy(b, makeAt);
  if (withGps) {
    const gpsAt = makeAt + make.length;
    b.writeUInt16LE(0x8825, 22); b.writeUInt16LE(4, 24); b.writeUInt32LE(1, 26); b.writeUInt32LE(gpsAt, 30);
    b.writeUInt16LE(1, gpsAt); b.writeUInt16LE(1, gpsAt + 2); b.writeUInt16LE(2, gpsAt + 4); b.writeUInt32LE(2, gpsAt + 6); b.write('N\0', gpsAt + 10);
  }
  return b;
}

const jpegSeg = (marker: number, data: Buffer) => { const h = Buffer.from([0xff, marker, 0, 0]); h.writeUInt16BE(data.length + 2, 2); return Buffer.concat([h, data]); };

/** Inserts segments right after the SOI of a JPEG. */
export function jpegWith(base: Buffer, segments: Array<[number, Buffer]>): Buffer {
  return Buffer.concat([base.subarray(0, 2), ...segments.map(([m, d]) => jpegSeg(m, d)), base.subarray(2)]);
}
export const EXIF_SEGMENT: [number, Buffer] = [0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff(true)])];
export const XMP_SEGMENT: [number, Buffer] = [0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>')];
export const IPTC_SEGMENT: [number, Buffer] = [0xed, Buffer.from('Photoshop 3.0\0')];
export const COMMENT_SEGMENT: [number, Buffer] = [0xfe, Buffer.from('shot at home')];
export const ICC_SEGMENT: [number, Buffer] = [0xe2, Buffer.concat([Buffer.from('ICC_PROFILE\0'), Buffer.from([1, 1]), Buffer.alloc(32, 7)])];

export const JFXX_SEGMENT: [number, Buffer] = [0xe0, Buffer.concat([Buffer.from('JFXX\0'), Buffer.from([0x10]), Buffer.from('JFXXTHUMBNAILBYTES')])];
/** A JFIF header that declares a 2x2 RGB thumbnail (12 secret bytes). */
export const JFIF_THUMB_SEGMENT: [number, Buffer] = [0xe0, Buffer.concat([Buffer.from('JFIF\0'), Buffer.from([1, 1, 0, 0, 72, 0, 72, 2, 2]), Buffer.from('JFIFTHUMBPIX')])];
export const JFIF_PLAIN_SEGMENT: [number, Buffer] = [0xe0, Buffer.concat([Buffer.from('JFIF\0'), Buffer.from([1, 1, 0, 0, 72, 0, 72, 0, 0])])];
/** An Exif segment whose TIFF block is followed by an embedded JPEG thumbnail. */
export const EXIF_THUMB_SEGMENT: [number, Buffer] = [0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff(true), Buffer.from([0xff, 0xd8, 0xff, 0xdb]), Buffer.from('EXIFTHUMBNAIL'), Buffer.from([0xff, 0xd9])])];
export const UNKNOWN_APP_SEGMENT: [number, Buffer] = [0xe5, Buffer.from('VendorX\0secret-owner-name')];
export const UNKNOWN_APP15_SEGMENT: [number, Buffer] = [0xef, Buffer.from('private-app15-data')];
export const ADOBE_SEGMENT: [number, Buffer] = [0xee, Buffer.concat([Buffer.from('Adobe'), Buffer.from([0, 100, 0, 0, 0, 0, 1])])];
export const ADOBE_LONG_SEGMENT: [number, Buffer] = [0xee, Buffer.concat([Buffer.from('Adobe'), Buffer.from([0, 100, 0, 0, 0, 0, 1]), Buffer.from('hidden-extra')])];
export const MPF_SEGMENT: [number, Buffer] = [0xe2, Buffer.from('MPF\0second-image-index')];

const pngChunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

/** Puts eXIf, tEXt and tIME chunks in front of the first IDAT of a PNG. */
export function pngWithMetadata(base: Buffer): Buffer {
  const at = base.indexOf('IDAT') - 4;
  const time = Buffer.from([0x07, 0xea, 1, 2, 3, 4, 5]);
  return Buffer.concat([base.subarray(0, at), pngChunk('eXIf', tiff(true)), pngChunk('tEXt', Buffer.from('Author\0Someone')), pngChunk('tIME', time), base.subarray(at)]);
}

/** Adds a private ancillary chunk (and, optionally, a standard safe one) before the first IDAT of a PNG. */
export function pngWithChunks(base: Buffer, chunks: Array<[string, Buffer]>): Buffer {
  const at = base.indexOf('IDAT') - 4;
  return Buffer.concat([base.subarray(0, at), ...chunks.map(([t, d]) => pngChunk(t, d)), base.subarray(at)]);
}

const riff = (type: string, data: Buffer) => {
  const h = Buffer.alloc(8); h.write(type, 0, 'ascii'); h.writeUInt32LE(data.length, 4);
  return Buffer.concat([h, data, data.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]);
};

/** Wraps a simple lossy WebP (one VP8 chunk) in an extended file that also carries EXIF and XMP chunks. */
export function webpWithMetadata(base: Buffer, width: number, height: number): Buffer {
  const vp8 = base.subarray(12);
  const flags = Buffer.alloc(10);
  flags[0] = 0x08 | 0x04; flags.writeUIntLE(width - 1, 4, 3); flags.writeUIntLE(height - 1, 7, 3);
  const body = Buffer.concat([Buffer.from('WEBP'), riff('VP8X', flags), vp8, riff('EXIF', tiff(true)), riff('XMP ', Buffer.from('<x:xmpmeta/>'))]);
  const head = Buffer.alloc(8); head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/** A WebP (see webpWithMetadata) with an unknown chunk added, and with no EXIF or XMP flags set. */
export function webpWithUnknownChunk(base: Buffer, width: number, height: number): Buffer {
  const vp8 = base.subarray(12);
  const flags = Buffer.alloc(10);
  flags.writeUIntLE(width - 1, 4, 3); flags.writeUIntLE(height - 1, 7, 3);
  const body = Buffer.concat([Buffer.from('WEBP'), riff('VP8X', flags), vp8, riff('PRVT', Buffer.from('private-owner-data')), riff('C2PA', Buffer.from('provenance-claim'))]);
  const head = Buffer.alloc(8); head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/** An animated-style WebP whose single ANMF frame carries an unknown sub-chunk next to the VP8 data. */
export function webpAnimatedWithHiddenChunk(base: Buffer, width: number, height: number): Buffer {
  const vp8 = base.subarray(12);
  const flags = Buffer.alloc(10);
  flags[0] = 0x02; flags.writeUIntLE(width - 1, 4, 3); flags.writeUIntLE(height - 1, 7, 3);
  const anim = Buffer.alloc(6);
  const frameHead = Buffer.alloc(16);
  frameHead.writeUIntLE(width - 1, 6, 3); frameHead.writeUIntLE(height - 1, 9, 3); frameHead.writeUIntLE(100, 12, 3);
  const frame = Buffer.concat([frameHead, vp8, riff('HIDN', Buffer.from('hidden-in-frame'))]);
  const body = Buffer.concat([Buffer.from('WEBP'), riff('VP8X', flags), riff('ANIM', anim), riff('ANMF', frame)]);
  const head = Buffer.alloc(8); head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
