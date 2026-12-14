import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  encodeBase64Text, decodeBase64Text, decodeImageBase64, splitDataUrl, parseHex, rgbaToHex, runJson, makeUuids, hashText, MAX_JSON_CHARS,
} from '../src/lib/devconv';

const PNG_1PX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';

describe('base64 text (AC-3)', () => {
  it('round-trips non-ASCII text', () => {
    const enc = encodeBase64Text('héllo ✓');
    expect(enc).toBe('aMOpbGxvIOKckw==');
    expect(decodeBase64Text(enc)).toEqual({ ok: true, value: 'héllo ✓' });
  });
  it('rejects !!! with a plain message', () => {
    const r = decodeBase64Text('!!!');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/not valid base64/);
  });
  it('accepts line breaks, URL-safe characters and missing padding', () => {
    const text = '??>>~~ ✓✓';
    const urlSafe = encodeBase64Text(text, true);
    expect(urlSafe).toMatch(/[-_]/);
    expect(urlSafe).not.toContain('=');
    expect(decodeBase64Text(urlSafe)).toEqual({ ok: true, value: text });
    const wrapped = encodeBase64Text(text).replace(/(.{6})/g, '$1\n');
    expect(decodeBase64Text(wrapped)).toEqual({ ok: true, value: text });
  });
  it('explains valid base64 that is not text, and a length that cannot be right', () => {
    const r = decodeBase64Text(PNG_1PX);
    expect(!r.ok && r.error).toMatch(/UTF-8/);
    expect(decodeBase64Text('QUJDR').ok).toBe(false);
  });
});

describe('base64 image (AC-4)', () => {
  it('decodes a data URL and bare base64, naming the type from the bytes', () => {
    for (const input of [`data:image/png;base64,${PNG_1PX}`, PNG_1PX]) {
      const r = decodeImageBase64(input);
      expect(r.ok && r.value.dataUrl).toBe(`data:image/png;base64,${PNG_1PX}`);
      expect(r.ok && r.value.filename).toBe('image.png');
    }
  });
  it('does not trust a wrong label, and refuses non-images and non-base64 data URLs', () => {
    const wrong = decodeImageBase64(`data:image/jpeg;base64,${PNG_1PX}`);
    expect(wrong.ok && wrong.value.mime).toBe('image/png');
    expect(decodeImageBase64(`data:text/plain;base64,${encodeBase64Text('hello world')}`).ok).toBe(false);
    expect(decodeImageBase64('data:image/png,abc').ok).toBe(false);
    expect(decodeImageBase64('').ok).toBe(false);
  });
  it('splits a FileReader data URL', () => {
    expect(splitDataUrl('data:image/png;base64,AAAA')).toEqual({ mime: 'image/png', base64: 'AAAA' });
  });
});

describe('hex and RGBA (AC-5)', () => {
  const css = (s: string) => { const r = parseHex(s); return r.ok ? r.value.css : r.error; };
  it('converts 3, 4, 6 and 8 digit hex with or without #', () => {
    expect(css('#ff8800')).toBe('rgb(255, 136, 0)');
    expect(css('f80')).toBe('rgb(255, 136, 0)');
    expect(css('#f80c')).toBe('rgba(255, 136, 0, 0.8)');
    expect(css('#ff880080')).toBe('rgba(255, 136, 0, 0.5)');
  });
  it('rejects a wrong length and non-hex characters', () => {
    expect(css('#12')).toMatch(/3, 4, 6 or 8/);
    expect(css('#gg0000')).toMatch(/0 to 9/);
  });
  it('converts back and validates the channels', () => {
    expect(rgbaToHex(255, 136, 0)).toEqual({ ok: true, value: '#ff8800' });
    expect(rgbaToHex(255, 136, 0, 0.8)).toEqual({ ok: true, value: '#ff8800cc' });
    expect(rgbaToHex(256, 0, 0).ok).toBe(false);
    expect(rgbaToHex(1.5, 0, 0).ok).toBe(false);
    expect(rgbaToHex(0, 0, 0, 2).ok).toBe(false);
  });
});

describe('JSON (AC-6)', () => {
  it('formats with 2 spaces, minifies, validates', () => {
    expect(runJson('{"a":1,"b":[2]}', 'format')).toEqual({ ok: true, value: { text: '{\n  "a": 1,\n  "b": [\n    2\n  ]\n}', warning: undefined } });
    expect(runJson('{ "a": 1,\n "b": [ 2 ] }', 'minify')).toEqual({ ok: true, value: { text: '{"a":1,"b":[2]}', warning: undefined } });
    expect(runJson('{"a":1}', 'validate')).toEqual({ ok: true, value: { text: 'Valid JSON.' } });
  });
  it('gives the parser message for invalid JSON and accepts bare values', () => {
    const r = runJson('{"a":', 'format');
    expect(!r.ok && r.error.length).toBeGreaterThan(5);
    expect(runJson('"hi"', 'format')).toMatchObject({ ok: true, value: { text: '"hi"' } });
    expect(runJson('42', 'minify')).toMatchObject({ ok: true, value: { text: '42' } });
  });
  it('warns about whole numbers that would be rounded, but not for strings or short numbers', () => {
    const big = runJson('{"id":12345678901234567890}', 'format');
    expect(big.ok && big.value.warning).toMatch(/16 or more digits/);
    expect(runJson('{"id":"12345678901234567890","n":1234567890123456}', 'format')).toMatchObject({ ok: true, value: { warning: expect.stringMatching(/16/) } });
    expect(runJson('{"id":"12345678901234567890","n":123456789012345,"f":1.5}', 'format')).toMatchObject({ ok: true, value: { warning: undefined } });
  });
  it('handles empty and oversized input without parsing', () => {
    expect(runJson('  ', 'format').ok).toBe(false);
    const big = runJson(`"${'a'.repeat(MAX_JSON_CHARS)}"`, 'format');
    expect(!big.ok && big.error).toMatch(/too large/);
  });
});

describe('UUID (AC-7)', () => {
  it('makes distinct v4 UUIDs and rejects 0, 51 and fractions', () => {
    const r = makeUuids(3);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(new Set(r.value).size).toBe(3);
      for (const u of r.value) expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
    expect(makeUuids(50).ok).toBe(true);
    for (const n of [0, 51, 1.5, NaN]) expect(makeUuids(n).ok).toBe(false);
  });
});

describe('hashes (AC-8)', () => {
  it('matches the known digests of abc, and of UTF-8 text', async () => {
    expect(await hashText('abc', 'SHA-256')).toEqual({ ok: true, value: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' });
    expect(await hashText('abc', 'SHA-1')).toEqual({ ok: true, value: 'a9993e364706816aba3e25717850c26c9cd0d89d' });
    const r384 = await hashText('abc', 'SHA-384');
    const r512 = await hashText('abc', 'SHA-512');
    expect(r384.ok && r384.value).toMatch(/^cb00753f45a35e8b/);
    expect(r512.ok && r512.value).toMatch(/^ddaf35a193617aba/);
  });
});

describe('missing browser features (spec section 12)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('hashes and UUIDs fail with a plain message instead of throwing', async () => {
    vi.stubGlobal('crypto', {});
    const h = await hashText('abc', 'SHA-256');
    expect(!h.ok && h.error).toBe('This browser cannot make hashes.');
    const u = makeUuids(2);
    expect(!u.ok && u.error).toMatch(/cannot make UUIDs/);
  });
});
