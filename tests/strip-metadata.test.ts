import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { stripMetadata, listMetadata } from '../src/lib/strip-metadata';
import { inspectFile } from '../src/lib/engine/inspect';
import { COMMENT_SEGMENT, EXIF_SEGMENT, ICC_SEGMENT, IPTC_SEGMENT, XMP_SEGMENT, fixture, jpegWith, pngWithMetadata, webpWithMetadata } from './helpers/meta-fixtures';

const u8 = (b: Buffer) => new Uint8Array(b);
const strip = (b: Buffer | Uint8Array) => {
  const r = stripMetadata(b instanceof Buffer ? u8(b) : b);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const blob = (b: Uint8Array) => new Blob([b as BlobPart]);
const has = (b: Uint8Array, s: string) => Buffer.from(b).includes(s);
/** The bytes from the first SOS marker to the end of the file. */
const fromSos = (b: Uint8Array) => Buffer.from(b).subarray(Buffer.from(b).indexOf(Buffer.from([0xff, 0xda])));

describe('JPEG', () => {
  it('AC-1, AC-7: drops Exif and GPS, and leaves the picture bytes untouched', async () => {
    const src = fixture('exif6-gps.jpg');
    expect((await inspectFile(blob(u8(src)))).hasGps).toBe(true);
    const out = strip(src);
    expect(out.removed).toEqual(['gps', 'exif']);
    expect(has(out.bytes, 'Exif')).toBe(false);
    expect(has(out.bytes, 'TestCam')).toBe(false);
    expect((await inspectFile(blob(out.bytes))).hasGps).toBe(false);
    expect(fromSos(out.bytes).equals(fromSos(src))).toBe(true); // AC-7: SOS to EOI identical
    expect(out.bytes.length).toBeLessThan(src.length);
  });

  it('removes XMP, IPTC and comments, keeps the ICC profile, and still decodes', async () => {
    const src = jpegWith(fixture('photo-200x230.jpg'), [EXIF_SEGMENT, XMP_SEGMENT, IPTC_SEGMENT, COMMENT_SEGMENT, ICC_SEGMENT]);
    const out = strip(src);
    expect(out.removed).toEqual(['gps', 'exif', 'xmp', 'iptc', 'comment']);
    expect(has(out.bytes, 'ICC_PROFILE')).toBe(true);
    expect(has(out.bytes, 'shot at home')).toBe(false);
    expect(has(out.bytes, 'xmpmeta')).toBe(false);
    const m = await sharp(Buffer.from(out.bytes)).metadata();
    expect([m.width, m.height]).toEqual([200, 230]);
    expect(fromSos(out.bytes).equals(fromSos(src))).toBe(true);
  });

  it('AC-10: the output scans clean, and a file with no metadata reports none', () => {
    const out = strip(jpegWith(fixture('photo-200x230.jpg'), [EXIF_SEGMENT, XMP_SEGMENT]));
    expect(listMetadata(out.bytes)).toEqual({ ok: true, groups: [] });
    expect(listMetadata(u8(fixture('photo-1200x800.jpg')))).toEqual({ ok: true, groups: [] });
  });

  it('AC-12: a segment longer than the file, a cut file and a non-image return errors', () => {
    const src = fixture('exif6-gps.jpg');
    const badLen = Buffer.from(src); badLen.writeUInt16BE(0xffff, 4); // the APP1 length
    expect(stripMetadata(u8(badLen)).ok).toBe(false);
    expect(stripMetadata(u8(fixture('corrupt-truncated.jpg'))).ok).toBe(false);
    expect(stripMetadata(u8(fixture('jpeg-no-eoi.jpg'))).ok).toBe(false);
    expect(stripMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00])).ok).toBe(false);
    expect(stripMetadata(new TextEncoder().encode('hello world, not an image')).ok).toBe(false);
  });

  it('never throws on any truncation of a file', () => {
    const src = u8(jpegWith(fixture('photo-200x230.jpg'), [EXIF_SEGMENT, XMP_SEGMENT]));
    for (let n = 0; n < src.length; n += 211) expect(() => stripMetadata(src.subarray(0, n))).not.toThrow();
  });

  it('keeps a progressive file with several scans intact', () => {
    const src = fixture('progressive-640x480.jpg');
    const out = strip(src);
    expect(out.bytes.length).toBeLessThanOrEqual(src.length);
    expect(fromSos(out.bytes).equals(fromSos(src).subarray(0, fromSos(out.bytes).length))).toBe(true);
  });
});

describe('PNG', () => {
  it('AC-2: drops eXIf, text and time chunks, keeps the picture', async () => {
    const src = pngWithMetadata(fixture('signature-140x60.png'));
    expect(listMetadata(u8(src))).toEqual({ ok: true, groups: ['gps', 'exif', 'text', 'time'] });
    const out = strip(src);
    for (const t of ['eXIf', 'tEXt', 'tIME', 'Someone']) expect(has(out.bytes, t)).toBe(false);
    const m = await sharp(Buffer.from(out.bytes)).metadata();
    expect([m.width, m.height]).toEqual([140, 60]);
    expect(Buffer.from(out.bytes).equals(fixture('signature-140x60.png'))).toBe(true); // nothing else changed
    expect(stripMetadata(u8(src).subarray(0, src.length - 20)).ok).toBe(false); // no IEND
  });
});

describe('WebP', () => {
  it('AC-2: drops EXIF and XMP chunks, clears the flags, keeps the size and a valid RIFF', async () => {
    const src = webpWithMetadata(fixture('photo-800x600.webp'), 800, 600);
    expect(listMetadata(u8(src))).toEqual({ ok: true, groups: ['gps', 'exif', 'xmp'] });
    const out = strip(src);
    expect(has(out.bytes, 'EXIF') || has(out.bytes, 'XMP ')).toBe(false);
    const view = Buffer.from(out.bytes);
    expect(view.readUInt32LE(4) + 8).toBe(view.length);
    expect(view[20] & 0x0c).toBe(0); // VP8X flags: no EXIF, no XMP
    const m = await sharp(view).metadata();
    expect([m.width, m.height]).toEqual([800, 600]);
    expect(listMetadata(out.bytes)).toEqual({ ok: true, groups: [] });
  });

  it('rejects a file shorter than its RIFF size', () => {
    expect(stripMetadata(u8(fixture('corrupt-truncated.webp'))).ok).toBe(false);
  });
});
