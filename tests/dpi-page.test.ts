import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describeDpi, outputName, parseDpi, printSize, readFileDpi, setDpi, sniffDpiKind } from '../src/components/tool/dpi-page';
import { jpegWith } from './helpers/meta-fixtures';

// FEATURE-073: the DPI checker and converter page. The writers are read back with the checker's own reader and with sharp.
const base = { width: 64, height: 48, channels: 3 as const, background: '#c33' };
const jpeg = async () => new Uint8Array(await sharp({ create: base }).jpeg().toBuffer());
const png = async () => new Uint8Array(await sharp({ create: base }).png().toBuffer());
/** The PNG without its pHYs chunk (libvips writes one by default). */
const withoutPhys = (b: Uint8Array) => {
  const parts: Buffer[] = [Buffer.from(b.subarray(0, 8))];
  for (let o = 8; o < b.length;) {
    const len = Buffer.from(b).readUInt32BE(o);
    if (Buffer.from(b.subarray(o + 4, o + 8)).toString('ascii') !== 'pHYs') parts.push(Buffer.from(b.subarray(o, o + 12 + len)));
    o += 12 + len;
  }
  return new Uint8Array(Buffer.concat(parts));
};
const webp = async () => new Uint8Array(await sharp({ create: base }).webp().toBuffer());
const pixels = async (b: Uint8Array) => (await sharp(Buffer.from(b)).raw().toBuffer({ resolveWithObject: true }));

/** EXIF with only XResolution, YResolution and ResolutionUnit (2 = inch), little endian. */
function exifDensity(dpi: number): [number, Buffer] {
  const b = Buffer.alloc(8 + 2 + 36 + 4 + 16);
  b.write('II', 0); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4);
  b.writeUInt16LE(3, 8);
  const at = 8 + 2 + 36 + 4;
  b.writeUInt16LE(0x11a, 10); b.writeUInt16LE(5, 12); b.writeUInt32LE(1, 14); b.writeUInt32LE(at, 18);
  b.writeUInt16LE(0x11b, 22); b.writeUInt16LE(5, 24); b.writeUInt32LE(1, 26); b.writeUInt32LE(at + 8, 30);
  b.writeUInt16LE(0x128, 34); b.writeUInt16LE(3, 36); b.writeUInt32LE(1, 38); b.writeUInt16LE(2, 42);
  b.writeUInt32LE(dpi, at); b.writeUInt32LE(1, at + 4); b.writeUInt32LE(dpi, at + 8); b.writeUInt32LE(1, at + 12);
  return [0xe1, Buffer.concat([Buffer.from('Exif\0\0'), b])];
}

describe('setDpi writes the density and leaves the pixels alone', () => {
  it('AC-3: PNG at 600 DPI has a pHYs of 600 DPI and identical decoded pixels', async () => {
    const src = await png();
    expect(readFileDpi(src)?.x).not.toBe(600);
    const r = setDpi(src, 600);
    if (!r.ok) throw new Error(r.error);
    expect(readFileDpi(r.bytes)).toEqual({ x: 600, y: 600 });
    expect((await sharp(Buffer.from(r.bytes)).metadata()).density).toBe(600);
    const [a, b] = [await pixels(src), await pixels(r.bytes)];
    expect(b.info).toEqual(a.info);
    expect(Buffer.compare(a.data, b.data)).toBe(0);
  });

  it('JPEG at 300 DPI is read back as 300 and the decoded pixels are identical', async () => {
    const src = await jpeg();
    const r = setDpi(src, 300);
    if (!r.ok) throw new Error(r.error);
    expect(r.ext).toBe('jpg');
    expect(readFileDpi(r.bytes)).toEqual({ x: 300, y: 300 });
    expect(Buffer.compare((await pixels(src)).data, (await pixels(r.bytes)).data)).toBe(0);
  });

  it('AC-1 and AC-2: a stamped JPEG reads as 300 DPI, an unstamped one as not stored', async () => {
    const stamped = (setDpi(await jpeg(), 300) as { bytes: Uint8Array }).bytes;
    expect(describeDpi(readFileDpi(stamped))).toBe('300 DPI');
    expect(describeDpi(readFileDpi(withoutPhys(await png())))).toBe('not stored');
    expect(describeDpi(readFileDpi(await jpeg()))).toBe('not stored');
  });

  it('a JPEG whose density lives only in EXIF is read from there, then written as JFIF and in EXIF so no reader sees the old value', async () => {
    const src = new Uint8Array(jpegWith(Buffer.from(await jpeg()), [exifDensity(72)]));
    expect(readFileDpi(src)).toEqual({ x: 72, y: 72 });
    const r = setDpi(src, 300);
    if (!r.ok) throw new Error(r.error);
    expect(r.bytes[2]).toBe(0xff); expect(r.bytes[3]).toBe(0xe0); // JFIF first
    expect(readFileDpi(r.bytes)).toEqual({ x: 300, y: 300 });
    const exifOnly = new Uint8Array(Buffer.concat([r.bytes.subarray(0, 2), r.bytes.subarray(2 + 2 + 16)])); // drop the JFIF segment again
    expect(readFileDpi(exifOnly)).toEqual({ x: 300, y: 300 });
    expect(Buffer.compare((await pixels(src)).data, (await pixels(r.bytes)).data)).toBe(0);
  });

  it('shows both values when the file is not square, and a copy is square again', async () => {
    const src = new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.from([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0x01, 0x2c, 0, 0x96, 0, 0]), Buffer.from(await jpeg()).subarray(2)]));
    expect(describeDpi(readFileDpi(src))).toBe('300 x 150 DPI');
    const r = setDpi(src, 200);
    if (!r.ok) throw new Error(r.error);
    expect(describeDpi(readFileDpi(r.bytes))).toBe('200 DPI');
  });

  it('AC-6: WebP and non-image bytes are refused, with no output', async () => {
    expect(sniffDpiKind(await webp())).toBe('image/webp');
    const w = setDpi(await webp(), 300);
    expect(w.ok).toBe(false);
    expect(setDpi(new Uint8Array([1, 2, 3, 4, 5]), 300).ok).toBe(false);
  });
});

describe('input checks and wording', () => {
  it('AC-4: 0, 70000, decimals and text are rejected with a message; 1 and 65535 are accepted', () => {
    for (const bad of ['0', '70000', '65536', '12.5', 'abc', '', '-3']) {
      const r = parseDpi(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/DPI/);
    }
    expect(parseDpi(' 300 ')).toEqual({ ok: true, dpi: 300 });
    expect(parseDpi('1')).toEqual({ ok: true, dpi: 1 });
    expect(parseDpi('65535')).toEqual({ ok: true, dpi: 65535 });
  });

  it('AC-5: A4 at 300 DPI prints 21.0 x 29.7 cm', () => {
    expect(printSize(2480, 3508, 300)).toBe('21.0 x 29.7 cm (8.27 x 11.69 in)');
    expect(printSize(2480, 3508, 600)).toBe('10.5 x 14.9 cm (4.13 x 5.85 in)');
  });

  it('names the copy after the DPI and keeps the extension that matches the bytes', () => {
    expect(outputName('my.photo.jpeg', 300, 'jpg')).toBe('my.photo-300dpi.jpg');
    expect(outputName('', 200, 'png')).toBe('image-200dpi.png');
  });
});

describe.skipIf(!existsSync('dist/sitemap-0.xml'))('built page', () => {
  it('is in the sitemap once, with a canonical, an h1 and at least 300 words of copy', () => {
    const route = '/image-dpi-checker-converter/';
    expect(readFileSync('dist/sitemap-0.xml', 'utf8').split(`<loc>https://sizetune.com${route}</loc>`).length - 1).toBe(1);
    const html = readFileSync(`dist${route}index.html`, 'utf8');
    expect(html).toContain(`<link rel="canonical" href="https://sizetune.com${route}"`);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain('application/ld+json');
    const prose = html.slice(html.indexOf('<h2>How to check')).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    expect(prose.split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(300);
  });
});
