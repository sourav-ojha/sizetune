/**
 * Finds the EXIF block of a picture by reading only the parts of the file that say where things are, never the pixel data:
 * JPEG segments up to the scan, PNG and WebP chunk headers, the `meta` box of HEIC and AVIF. Every loop is bounded and always moves
 * forward. exifr has its own finders, but they do not know WebP, they carry download code, and some of them can loop on a damaged file.
 */
import { readBytes, readHeader } from '../engine/header';
import type { Kind } from '../avif';

/** Why nothing can be said about a file. `damaged`: its structure ends early or makes no sense. */
export class ExifError extends Error { constructor(readonly code: 'damaged' | 'too-large') { super(code); } }

export interface Located { /** 0 when the file does not give a size that can be read. */ width: number; height: number; /** The TIFF block that holds the tags, or null when the file has none. */ tiff: Uint8Array | null }
export type ReadableKind = 'jpeg' | 'png' | 'webp' | 'heic' | 'avif' | 'avif-animated';
export const isReadable = (k: Kind): k is ReadableKind => k !== 'other';

/** Largest EXIF block that is read. In a JPEG it cannot pass 64 KB; real blocks in other formats are not much larger. */
export const MAX_BLOCK = 2 * 1024 * 1024;
const MAX_META = 4 * 1024 * 1024;
const WINDOW = 64 * 1024;
const MAX_PARTS = 100_000;

const damaged = () => new ExifError('damaged');
const text = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Reads exactly `n` bytes at `at`, or throws. Small reads come out of a 64 KB window, so walking many small parts stays quick. */
function reader(file: Blob) {
  let from = 0;
  let win: Uint8Array = new Uint8Array(0);
  return async (at: number, n: number): Promise<Uint8Array> => {
    if (at + n > file.size) throw damaged();
    if (at < from || at + n > from + win.length) {
      win = await readBytes(file, at, Math.min(file.size, at + Math.max(n, WINDOW)));
      from = at;
    }
    return win.subarray(at - from, at - from + n);
  };
}
type Read = ReturnType<typeof reader>;

const withoutPrefix = (b: Uint8Array) => (text(b, 0, 6) === 'Exif\0\0' ? b.subarray(6) : b);
async function block(read: Read, at: number, n: number) {
  if (n > MAX_BLOCK) throw new ExifError('too-large');
  return withoutPrefix(await read(at, n));
}

async function inJpeg(read: Read) {
  let at = 2;
  for (let i = 0; i < MAX_PARTS; i++) {
    const [ff, marker] = await read(at, 2);
    if (ff !== 0xff || marker === 0xff || marker === 0) { at++; continue; } // stray or fill bytes between segments
    if (marker === 0xda || marker === 0xd9) return null; // the picture itself starts here
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { at += 2; continue; }
    const size = viewOf(await read(at + 2, 2)).getUint16(0);
    if (size < 2) throw damaged();
    if (marker === 0xe1 && size >= 8 && text(await read(at + 4, 6), 0, 6) === 'Exif\0\0') return block(read, at + 4, size - 2);
    at += 2 + size;
  }
  throw damaged();
}

async function inPng(read: Read) {
  let at = 8;
  for (let i = 0; i < MAX_PARTS; i++) {
    const head = await read(at, 8);
    const size = viewOf(head).getUint32(0);
    const type = text(head, 4, 4);
    if (type === 'eXIf') return block(read, at + 8, size);
    if (type === 'IEND') return null;
    at += 12 + size;
  }
  throw damaged();
}

async function inWebp(read: Read) {
  const end = 8 + viewOf(await read(4, 4)).getUint32(0, true);
  let at = 12;
  for (let i = 0; i < MAX_PARTS; i++) {
    if (at + 8 > end) return null;
    const head = await read(at, 8);
    const size = viewOf(head).getUint32(4, true);
    if (text(head, 0, 4) === 'EXIF') return block(read, at + 8, size);
    at += 8 + size + (size & 1);
  }
  throw damaged();
}

interface Box { type: string; start: number; end: number }
/** The boxes inside [from, to) of an ISO file part. */
function boxes(v: DataView, from: number, to: number): Box[] {
  const out: Box[] = [];
  for (let at = from; at + 8 <= to;) {
    let size = v.getUint32(at);
    let start = at + 8;
    if (size === 1) { size = Number(v.getBigUint64(at + 8)); start += 8; } else if (size === 0) size = to - at;
    if (size < start - at || at + size > to) throw damaged();
    out.push({ type: String.fromCharCode(v.getUint8(at + 4), v.getUint8(at + 5), v.getUint8(at + 6), v.getUint8(at + 7)), start, end: at + size });
    at += size;
  }
  return out;
}

async function metaBox(read: Read, fileSize: number): Promise<Uint8Array> {
  let at = 0;
  for (let i = 0; i < 64; i++) {
    const v = viewOf(await read(at, Math.min(16, fileSize - at)));
    const size = v.getUint32(0) === 1 ? Number(v.getBigUint64(8)) : v.getUint32(0);
    if (size < 8) throw damaged();
    if (v.getUint32(4) === 0x6d657461) { // 'meta'
      if (size > MAX_META) throw new ExifError('too-large');
      return read(at, size);
    }
    at += size;
  }
  throw damaged();
}

/** Where the item with this id is stored: `[offset, length]` pieces, in the file or (`inside`) in the `idat` box. */
function itemPieces(v: DataView, iloc: Box, wanted: number) {
  let p = iloc.start;
  const take = (n: number) => { // the field widths the format allows: 0, 1, 2, 4 and 8 bytes
    p += n;
    return n === 0 ? 0 : n === 1 ? v.getUint8(p - 1) : n === 2 ? v.getUint16(p - 2) : n === 4 ? v.getUint32(p - 4) : Number(v.getBigUint64(p - 8));
  };
  const version = take(1); take(1); take(2);
  const sizes = take(1); const more = take(1);
  const idWidth = version === 2 ? 4 : 2;
  let listed = 0;
  for (let n = take(idWidth); n > 0; n--) {
    const id = take(idWidth);
    const inside = version > 0 && (take(2) & 15) === 1;
    take(2);
    const base = take(more >> 4);
    const count = take(2);
    const width = (version > 0 ? more & 15 : 0) + (sizes >> 4) + (sizes & 15);
    listed += count;
    if ((width === 0 && count > 1) || listed > MAX_PARTS) throw damaged(); // pieces that take no bytes would cost a small file nothing
    if (id !== wanted) { take(width * count); continue; }
    const pieces: Array<[number, number]> = [];
    for (let k = 0; k < count; k++) {
      if (version > 0) take(more & 15);
      const at = base + take(sizes >> 4);
      pieces.push([at, take(sizes & 15)]);
    }
    return { inside, pieces };
  }
  return null;
}

async function inHeif(read: Read, fileSize: number): Promise<Located> {
  const meta = await metaBox(read, fileSize);
  const v = viewOf(meta);
  const parts = boxes(v, (v.getUint32(0) === 1 ? 16 : 8) + 4, meta.length);
  const find = (list: Box[], type: string) => list.find((b) => b.type === type);

  // Several sizes are listed (tiles, a small preview); the whole picture is the largest.
  let size = [0, 0];
  const iprp = find(parts, 'iprp');
  const ipco = iprp && find(boxes(v, iprp.start, iprp.end), 'ipco');
  for (const b of ipco ? boxes(v, ipco.start, ipco.end) : []) {
    if (b.type !== 'ispe') continue;
    const wh = [v.getUint32(b.start + 4), v.getUint32(b.start + 8)];
    if (wh[0] * wh[1] > size[0] * size[1]) size = wh;
  }
  const [width, height] = size;

  let id = -1;
  const iinf = find(parts, 'iinf');
  for (const b of iinf ? boxes(v, iinf.start + (v.getUint8(iinf.start) === 0 ? 6 : 8), iinf.end) : []) {
    const version = v.getUint8(b.start);
    if (version < 2) continue;
    const wide = version === 3 ? 4 : 2;
    if (v.getUint32(b.start + 4 + wide + 2) !== 0x45786966) continue; // 'Exif'
    id = wide === 4 ? v.getUint32(b.start + 4) : v.getUint16(b.start + 4);
    break;
  }
  if (id < 0) return { width, height, tiff: null };

  const iloc = find(parts, 'iloc');
  const found = iloc && itemPieces(v, iloc, id);
  const idat = find(parts, 'idat');
  if (!found || !found.pieces.length || (found.inside && !idat)) throw damaged();
  const total = found.pieces.reduce((n, [, len]) => n + len, 0);
  if (total > MAX_BLOCK) throw new ExifError('too-large');
  if (total < 12) throw damaged();
  const all = new Uint8Array(total);
  let at = 0;
  for (const [from, len] of found.pieces) {
    const piece = found.inside && idat ? meta.subarray(idat.start + from, idat.start + from + len) : await read(from, len);
    if (piece.length !== len) throw damaged();
    all.set(piece, at);
    at += len;
  }
  const skip = 4 + viewOf(all).getUint32(0); // the item starts with the distance to the TIFF block
  if (skip + 8 > total) throw damaged();
  return { width, height, tiff: withoutPrefix(all.subarray(skip)) };
}

/** The stored size of a picture and its EXIF block. Throws ExifError when the file cannot be followed. */
export async function locateExif(file: Blob, kind: ReadableKind): Promise<Located> {
  const read = reader(file);
  try {
    if (kind === 'heic' || kind === 'avif' || kind === 'avif-animated') return await inHeif(read, file.size);
    const tiff = await (kind === 'jpeg' ? inJpeg : kind === 'png' ? inPng : inWebp)(read);
    const size = await readHeader(file).catch((e: unknown) => { if (tiff) return null; throw e; }); // tags that were found are worth showing without it
    return { width: size?.storedWidth ?? 0, height: size?.storedHeight ?? 0, tiff };
  } catch (e) {
    throw e instanceof ExifError ? e : damaged(); // a read past the end of a part, or a header the site's own reader refuses
  }
}
