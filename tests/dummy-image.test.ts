import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import zlib from 'node:zlib';
import sharp from 'sharp';
import { COMMON_SIZES, DUMMY_LIMITS, MIN_TEXT_PX, addSize, dummyName, exactProblem, hexColour, imageSet, layoutText, parseExact, parseSize, toExactSize, zipTotalError, type Format, type Size } from '../src/lib/dummy-image';
import { joinParts, zipParts } from '../src/lib/zip';
import { unzipSync } from 'fflate';
import { jpgSegments, pngChunks } from './helpers/image-structure';

const MB = 1024 * 1024;
const base = sharp({ create: { width: 120, height: 63, channels: 3, background: '#336699' } }).composite([{ input: await sharp({ create: { width: 40, height: 20, channels: 3, background: '#ffcc00' } }).png().toBuffer(), left: 30, top: 20 }]);
const png = new Uint8Array(await base.clone().png().toBuffer());
const bare = await base.clone().jpeg().toBuffer();
/** With the JFIF header browsers write and sharp leaves out. */
const jpg = new Uint8Array(Buffer.concat([bare.subarray(0, 2), Buffer.from('ffe000104a46494600010100000100010000', 'hex'), bare.subarray(2)]));
const jpgExif = new Uint8Array(await base.clone().jpeg({ progressive: true }).withExif({ IFD0: { Copyright: 'x' } }).toBuffer());
const pixels = (b: Uint8Array) => sharp(b).raw().toBuffer();
const made = (file: Uint8Array, format: Format, target: number) => {
  const r = toExactSize(file, format, target);
  if (!r.ok) throw new Error(`${target}: ${r.reason}`);
  return joinParts(r.parts);
};
/** The file with its filler taken out again, using only the independent reader. */
const structure = (format: Format, b: Uint8Array) => {
  const all = format === 'png' ? pngChunks(b) : jpgSegments(b);
  const isFiller = (t: string) => t === (format === 'png' ? 'fiLl' : 'fe');
  return { filler: all.filter((c) => isFiller(c.type)), picture: all.filter((c) => !isFiller(c.type)).map((c) => [c.type, c.data.toString('base64')]), order: all.map((c) => c.type) };
};

describe('sizes and limits (FEATURE-082)', () => {
  it('AC-14: refuses a side of 0, 16,385, 12.5 or anything that is not a whole number, and marks that field', () => {
    for (const bad of ['0', '16385', '12.5', '', ' ', '-5', '+5', '1e3', '0x10', '5px', '٣٠٠', '9'.repeat(400)]) {
      expect(parseSize(bad, '100'), bad).toMatchObject({ error: expect.stringContaining('1 to 16,384'), bad: { w: true, h: false } });
      expect(parseSize('100', bad), bad).toMatchObject({ bad: { w: false, h: true } });
    }
    expect(parseSize('1', '16384')).toEqual({ size: { w: 1, h: 16384 } });
    expect(parseSize(' 0300 ', '250')).toEqual({ size: { w: 300, h: 250 } });
  });

  it('AC-14: refuses more than 16,000,000 pixels and accepts exactly that many', () => {
    expect(parseSize('5000', '5000')).toMatchObject({ error: expect.stringMatching(/25,000,000 pixels.*16,000,000/), bad: { w: true, h: true } });
    expect(parseSize('4000', '4000')).toEqual({ size: { w: 4000, h: 4000 } });
    expect(parseSize('4001', '4000')).toHaveProperty('error');
  });

  it('AC-15: an exact size may be 50 MB and not a byte more; EC-8: decimals are rounded to whole bytes', () => {
    expect(parseExact('50', 'MB')).toEqual({ bytes: 52_428_800 });
    for (const [v, u] of [['51', 'MB'], ['52428801', 'bytes'], ['51200.001', 'KB']] as const) expect(parseExact(v, u), v).toMatchObject({ error: expect.stringContaining('50 MB') });
    expect(parseExact('1.5', 'MB')).toEqual({ bytes: 1_572_864 });
    expect(parseExact('0.3', 'KB')).toEqual({ bytes: 307 });
    expect(parseExact('.5', 'KB')).toEqual({ bytes: 512 });
    for (const bad of ['', '0', '0.0001', '-1', '1,5', 'abc', '.', '1e3', 'Infinity']) expect(parseExact(bad, 'KB'), bad).toMatchObject({ error: expect.stringContaining('above zero') });
  });

  it('AC-15: the images of one ZIP may be 100 MB in all, so two of 50 MB pass and three of 40 MB do not', () => {
    expect(zipTotalError(2, 2 * 50 * MB)).toBeNull();
    expect(zipTotalError(2, 2 * 50 * MB + 1)).toContain('100 MB');
    expect(zipTotalError(3, 3 * 40 * MB)).toContain('100 MB');
  });

  it('AC-8, EC-4: a set takes 20 images, no more, and no size twice', () => {
    const main = { w: 300, h: 250 };
    let extras: Size[] = [];
    for (let i = 1; i <= 19; i++) { const r = addSize(main, extras, { w: 100, h: i }); if ('error' in r) throw new Error(r.error); extras = r.extras; }
    expect(imageSet(main, extras)).toHaveLength(DUMMY_LIMITS.maxImages);
    expect(addSize(main, extras, { w: 100, h: 99 })).toEqual({ error: expect.stringContaining('20 images is the most') });
    expect(addSize(main, [{ w: 1, h: 2 }], { w: 1, h: 2 })).toEqual({ error: expect.stringContaining('already in the set') });
    expect(addSize(main, [], { ...main })).toEqual({ error: expect.stringContaining('already in the set') });
    expect(addSize(main, [], { w: 250, h: 300 })).toHaveProperty('extras'); // turned round is another size
  });

  it('a size that repeats the main one does not take a place in a full set', () => {
    const extras = Array.from({ length: 19 }, (_, i) => ({ w: 100, h: i + 1 }));
    const r = addSize({ w: 100, h: 1 }, extras, { w: 7, h: 7 }); // 19 images, so one more fits
    if ('error' in r) throw new Error(r.error);
    expect(r.extras).toHaveLength(19); // and no later main size can make it 21
    expect(imageSet({ w: 100, h: 1 }, r.extras)).toHaveLength(20);
  });

  it('a main size changed to one that was added before is saved once', () => {
    expect(imageSet({ w: 1, h: 2 }, [{ w: 3, h: 4 }, { w: 1, h: 2 }])).toEqual([{ w: 1, h: 2 }, { w: 3, h: 4 }]);
  });

  it('a colour may be typed as three or six hex digits, and nothing else', () => {
    expect([hexColour('#336699'), hexColour(' ABC '), hexColour('#0f172A')]).toEqual(['#336699', '#aabbcc', '#0f172a']);
    for (const bad of ['', '#', 'red', '#12345', '#1234567', '#33669g', 'rgba(0,0,0,0)']) expect(hexColour(bad), bad).toBeNull();
  });

  it('names come from the size, and every common size is one the page accepts', () => {
    expect(dummyName({ w: 1200, h: 630 }, 'jpg')).toBe('dummy-1200x630.jpg');
    for (const s of COMMON_SIZES) expect(parseSize(String(s.w), String(s.h))).toEqual({ size: { w: s.w, h: s.h } });
    expect(COMMON_SIZES.map((s) => `${s.w}x${s.h}`)).toEqual(['300x250', '728x90', '160x600', '300x600', '320x50', '1200x630', '1080x1080', '1080x1920', '1280x720', '1920x1080', '400x400']);
  });
});

describe('exact file size (FEATURE-082)', () => {
  const blocks = { png: { min: 12, max: MB }, jpg: { min: 4, max: 65_537 } };
  for (const [name, format, file] of [['PNG', 'png', png], ['JPG', 'jpg', jpg], ['progressive JPG with EXIF', 'jpg', jpgExif]] as const) {
    const { min, max } = blocks[format];
    it(`${name}: every gap from the smallest block to 300 bytes, and all around one and two full blocks, gives a valid file of exactly that size with the picture data untouched`, () => {
      const before = structure(format, file).picture;
      const gaps = Array.from({ length: 300 - min + 1 }, (_, i) => min + i);
      for (const k of [1, 2]) for (let d = -min - 2; d <= 2 * min + 2; d++) gaps.push(k * max + d);
      for (const gap of gaps) {
        const out = made(file, format, file.length + gap);
        expect(out.length, `gap ${gap}`).toBe(file.length + gap);
        const s = structure(format, out);
        expect(s.filler.reduce((sum, c) => sum + c.size, 0), `gap ${gap}`).toBe(gap);
        expect(s.picture, `gap ${gap}`).toEqual(before);
      }
    });

    it(`${name}: a gap too small for a block is refused with the sizes on both sides, which both work (EC-7)`, () => {
      for (let gap = 1; gap < min; gap++) {
        const r = toExactSize(file, format, file.length + gap);
        expect(r, `gap ${gap}`).toEqual({ ok: false, reason: 'gap', nearest: [file.length, file.length + min] });
      }
      expect(made(file, format, file.length)).toEqual(file); // EC-6: no filler
      expect(made(file, format, file.length + min).length).toBe(file.length + min);
    });

    it(`${name}: the picture decodes to the same pixels with filler of a few bytes, a few blocks and 5 MB`, async () => {
      const want = await pixels(file);
      for (const target of [file.length + min, file.length + 3 * max + 1, 5 * MB]) {
        const out = made(file, format, target);
        expect(out.length).toBe(target);
        expect((await pixels(out)).equals(want), String(target)).toBe(true);
      }
    });
  }

  it('AC-12: a size below the picture without filler is refused, and the message names the image and the smallest size', () => {
    const r = toExactSize(png, 'png', png.length - 1);
    expect(r).toEqual({ ok: false, reason: 'too-small', smallest: png.length });
    if (!r.ok) expect(exactProblem({ w: 120, h: 63 }, r)).toMatch(new RegExp(`120 × 63.*${png.length.toLocaleString('en-US')} bytes`));
  });

  it('a JPG keeps its header first and a PNG keeps its end chunk last', () => {
    expect(structure('jpg', made(jpg, 'jpg', jpg.length + 10)).order.slice(0, 2)).toEqual(['e0', 'fe']);
    expect(structure('jpg', made(jpgExif, 'jpg', jpgExif.length + 10)).order.slice(0, 2)).toEqual(['e1', 'fe']);
    expect(structure('png', made(png, 'png', png.length + 20)).order.slice(-2)).toEqual(['fiLl', 'IEND']);
  });

  it('a 50 MB filler repeats one block, so it needs little memory of its own', () => {
    for (const [format, file] of [['png', png], ['jpg', jpg]] as const) {
      const r = toExactSize(file, format, 50 * MB);
      if (!r.ok) throw new Error(r.reason);
      expect(r.parts.reduce((s, p) => s + p.length, 0)).toBe(50 * MB);
      expect([...new Set(r.parts.map((p) => p.buffer))].reduce((s, b) => s + b.byteLength, 0)).toBeLessThan(3 * MB);
    }
  });

  it('a ZIP of two 50 MB images needs little memory of its own too, and unpacks to the same files', () => {
    const files = [['a.png', png, 'png'], ['b.jpg', jpg, 'jpg']] as const;
    const list = files.map(([name, file, format]) => { const r = toExactSize(file, format, 50 * MB); if (!r.ok) throw new Error(r.reason); return { name, parts: r.parts }; });
    const parts = zipParts(list);
    expect([...new Set(parts.map((p) => p.buffer))].reduce((s, b) => s + b.byteLength, 0)).toBeLessThan(5 * MB);
    const zip = Buffer.from(joinParts(parts).buffer);
    const out = unzipSync(zip);
    expect(Object.keys(out)).toEqual(['a.png', 'b.jpg']);
    let at = 0;
    for (const { name, parts: p } of list) {
      const want = Buffer.from(joinParts(p).buffer);
      expect(want.equals(out[name]), name).toBe(true);
      expect(zip.readUInt32LE(at + 14), name).toBe(zlib.crc32(want)); // unzipSync does not compare checksums
      at += 30 + name.length + want.length;
    }
  });

  it('bytes that are not the expected format are refused, never padded', () => {
    expect(() => toExactSize(jpg, 'png', jpg.length + 100)).toThrow('not a PNG');
    expect(() => toExactSize(png, 'jpg', png.length + 100)).toThrow('not a JPG');
    expect(() => toExactSize(png.subarray(0, png.length - 12), 'png', png.length + 100)).toThrow('not a PNG');
  });
});

describe('text in the picture (FEATURE-082)', () => {
  /** A font whose letters are 0.6 em wide, with capitals 0.7 em tall. */
  const ink = (px: number) => (s: string) => ({ width: [...s].length * px * 0.6, ascent: px * 0.7, descent: px * 0.2 });
  const check = (text: string, size: Size, oneLine = false) => {
    const l = layoutText(text, size, ink, oneLine);
    if (l) for (const line of l.lines) {
      const k = ink(l.px)(line.text);
      expect(k.width).toBeLessThan(size.w);
      expect(line.y - k.ascent).toBeGreaterThan(0);
      expect(line.y + k.descent).toBeLessThan(size.h);
    }
    return l;
  };

  it('AC-2: the size stays on one line in every common size, in the middle', () => {
    for (const s of COMMON_SIZES) {
      const l = check(`${s.w} × ${s.h}`, s, true)!;
      expect(l.lines.map((x) => x.text)).toEqual([`${s.w} × ${s.h}`]);
      expect(l.lines[0].y - (l.px * 0.7) / 2).toBeCloseTo(s.h / 2, 5);
    }
  });

  it('EC-1: a picture too small for readable text gets none', () => {
    for (const s of [{ w: 1, h: 1 }, { w: 20, h: 10 }, { w: 1000, h: 9 }, { w: 4, h: 1000 }]) {
      expect(layoutText(`${s.w} × ${s.h}`, s, ink, true), `${s.w}x${s.h}`).toBeNull();
      expect(layoutText('Hi', s, ink, false), `${s.w}x${s.h}`).toBeNull();
    }
  });

  it('EC-2: long text wraps between words without losing any, and one very long word shrinks before it is cut', () => {
    const long = 'A hundred characters of words that have to wrap onto a few lines to stay inside this small picture ok';
    const l = check(long, { w: 300, h: 250 })!;
    expect(l.lines.length).toBeGreaterThan(1);
    expect(l.lines.map((x) => x.text).join(' ')).toBe(long);
    expect(check('Pneumonoultramicroscopic', { w: 300, h: 250 })!.lines).toHaveLength(1);
    const cut = check('W'.repeat(100), { w: 300, h: 250 })!;
    expect(cut.px).toBeGreaterThanOrEqual(MIN_TEXT_PX);
    expect(cut.lines.map((x) => x.text).join('')).toBe('W'.repeat(100));
    expect(check('W'.repeat(100), { w: 60, h: 30 })).toBeNull(); // no part of the text is silently left out
  });

  it('text whose ink is far taller than its line, such as stacked accents, is shrunk or left out, never cut off', () => {
    const tall = (px: number) => (s: string) => ({ ...ink(px)(s), ascent: s === '0' ? px * 0.7 : px * 4 });
    const l = layoutText('Hi', { w: 300, h: 250 }, tall, false)!;
    expect(l.lines[0].y - l.px * 4).toBeGreaterThanOrEqual(0);
    expect(layoutText('Hi', { w: 300, h: 40 }, tall, false)).toBeNull();
  });
});

describe('the padding rule (FEATURE-082 AC-19)', () => {
  // That the engine refuses padding is tested in tests/engine/pipeline.test.ts and tests/engine/window-dims-options.test.ts.
  it('README names generated dummy images as the only exception', () => {
    const readme = readFileSync('README.md', 'utf8');
    expect(readme).toMatch(/No metadata padding to reach minimum sizes\. The only exception is generated dummy images/);
    expect(readme).toContain('the compression engine still refuses padding');
  });
});
