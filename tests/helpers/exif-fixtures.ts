/** Pictures with known EXIF for the viewer's tests (FEATURE-048). Ordinary files are written by sharp, so another program's EXIF is read; hostile ones are built here byte by byte. */
import sharp from 'sharp';
import { EXIF_SEGMENT, fixture, jpegWith } from './meta-fixtures';

const CAMERA = {
  IFD0: { Make: 'TestCam', Model: 'T-1000', Software: 'Editor 2.1' },
  IFD2: { DateTimeOriginal: '2024:05:01 10:20:30', ExposureTime: '1/125', FNumber: '28/10', ISOSpeedRatings: '200', FocalLength: '35/1', LensModel: 'Prime 35' },
};
const LONDON = { IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 30/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '0/1 7/1 3000/100' } };
export type Format = 'jpeg' | 'png' | 'webp' | 'avif';
/** 64 x 48 pixels. */
export const photo = (format: Format, { exif = true, gps = false } = {}): Promise<Buffer> => {
  const img = sharp({ create: { width: 64, height: 48, channels: 3, background: '#4a7' } });
  return (exif || gps ? img.withExif({ ...(exif ? CAMERA : {}), ...(gps ? LONDON : {}) }) : img).toFormat(format).toBuffer();
};
/** The same boxes as an AVIF, named as an iPhone photo: HEIC and AVIF keep EXIF in the same way, and nothing here decodes the picture. */
export async function heicPhoto(): Promise<Buffer> {
  const b = Buffer.from(await photo('avif', { gps: true }));
  const end = b.readUInt32BE(0);
  for (let at = 8; at < end; at += 4) if (at !== 12 && b.toString('latin1', at, at + 4) === 'avif') b.write('heic', at, 'latin1');
  return b;
}

export interface Entry { tag: number; type: number; count: number; /** The 4 value bytes, or longer data that is stored after the entries. */ data: Buffer; /** Replaces the real position of the data. */ offset?: number }
export const ascii = (tag: number, s: string): Entry => ({ tag, type: 2, count: Buffer.byteLength(s) + 1, data: Buffer.from(`${s}\0`) });
export const rationals = (tag: number, ...pairs: Array<[number, number]>): Entry => ({ tag, type: 5, count: pairs.length, data: Buffer.concat(pairs.map(([a, b]) => { const d = Buffer.alloc(8); d.writeUInt32LE(a, 0); d.writeUInt32LE(b, 4); return d; })) });
const u32 = (n: number) => { const d = Buffer.alloc(4); d.writeUInt32LE(n >>> 0); return d; };

/** A little-endian TIFF block: a first section and, optionally, a GPS section. */
export function tiffBlock(first: Entry[], gps?: Entry[]): Buffer {
  const section = (entries: Entry[], at: number) => {
    const head = Buffer.alloc(2); head.writeUInt16LE(entries.length);
    let free = at + 2 + 12 * entries.length + 4;
    const rows: Buffer[] = [], tail: Buffer[] = [];
    for (const e of entries) {
      const row = Buffer.alloc(8); row.writeUInt16LE(e.tag, 0); row.writeUInt16LE(e.type, 2); row.writeUInt32LE(e.count, 4);
      rows.push(row);
      if (e.offset !== undefined || e.data.length > 4) { rows.push(u32(e.offset ?? free)); tail.push(e.data); free += e.data.length; } else rows.push(Buffer.concat([e.data, Buffer.alloc(4)], 4));
    }
    return Buffer.concat([head, ...rows, Buffer.alloc(4), ...tail]);
  };
  const header = Buffer.concat([Buffer.from('II*\0'), u32(8)]);
  if (!gps) return Buffer.concat([header, section(first, 8)]);
  const pointer = (to: number): Entry => ({ tag: 0x8825, type: 4, count: 1, data: u32(to) });
  const at = 8 + section([...first, pointer(0)], 8).length;
  return Buffer.concat([header, section([...first, pointer(at)], 8), section(gps, at)]);
}
/** The same block with the bytes of every number turned round, as iPhones and many cameras store it. */
export function bigEndian(block: Buffer): Buffer {
  const out = Buffer.from(block);
  const turn = (at: number, n: number) => { out.subarray(at, at + n).reverse(); };
  out.write('MM', 0); turn(2, 2); turn(4, 4);
  const section = (at: number) => {
    const count = block.readUInt16LE(at);
    turn(at, 2);
    for (let e = at + 2; e < at + 2 + 12 * count; e += 12) {
      const tag = block.readUInt16LE(e), type = block.readUInt16LE(e + 2), n = block.readUInt32LE(e + 4), value = block.readUInt32LE(e + 8);
      turn(e, 2); turn(e + 2, 2); turn(e + 4, 4);
      const unit = type === 3 ? 2 : type === 4 || type === 5 ? 4 : 1;
      const size = n * (type === 5 ? 8 : unit);
      if (size > 4) turn(e + 8, 4);
      for (let k = 0; k < size; k += unit) turn((size > 4 ? value : e + 8) + k, unit);
      if (tag === 0x8825) section(value);
    }
  };
  section(block.readUInt32LE(4));
  return out;
}
export const jpegWithTiff = (tiff: Buffer) => jpegWith(fixture('photo-200x230.jpg'), [[0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff])]]);
/** Latitude and longitude tags with the given degrees, minutes and seconds. */
export const gpsTags = (lat: Array<[number, number]>, lon: Array<[number, number]>, refs = true): Entry[] => [...(refs ? [ascii(1, 'S')] : []), rationals(2, ...lat), ...(refs ? [ascii(3, 'E')] : []), rationals(4, ...lon)];
export { EXIF_SEGMENT, fixture, jpegWith };

/** A HEIC whose location table lists `items` items of 65,535 pieces each and gives the pieces no bytes at all. */
export function heicWithEmptyPieces(items: number): Buffer {
  const box = (type: string, ...data: Buffer[]) => { const d = Buffer.concat(data); const h = Buffer.alloc(8); h.writeUInt32BE(d.length + 8); h.write(type, 4, 'latin1'); return Buffer.concat([h, d]); };
  const u16 = (...n: number[]) => { const d = Buffer.alloc(2 * n.length); n.forEach((x, i) => d.writeUInt16BE(x, 2 * i)); return d; };
  const version = (n: number) => Buffer.from([n, 0, 0, 0]);
  const infe = box('infe', version(2), u16(1, 0), Buffer.from('Exif\0'));
  const rows = Array.from({ length: items }, () => u16(2, 0, 0xffff)); // id, data reference, number of pieces
  return Buffer.concat([
    box('ftyp', Buffer.from('heic\0\0\0\0heic')),
    box('meta', version(0), box('iinf', version(0), u16(1), infe), box('iloc', version(0), Buffer.from([0, 0]), u16(items), ...rows)),
  ]);
}
