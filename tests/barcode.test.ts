import { describe, it, expect } from 'vitest';
import { encodeBarcode, ean13CheckDigit, barcodeSvg, CODE128_PATTERNS, MAX_CODE128_CHARS } from '../src/lib/barcode';

const bits = (m: boolean[]) => m.map((b) => (b ? '1' : '0')).join('');

describe('Code 128 tables and encoding (FEATURE-066 AC-7)', () => {
  it('the pattern table is internally consistent: 107 distinct symbols of 11 modules (stop 13) with an even bar total', () => {
    expect(CODE128_PATTERNS).toHaveLength(107);
    expect(new Set(CODE128_PATTERNS).size).toBe(107);
    CODE128_PATTERNS.forEach((p, i) => {
      const w = [...p].map(Number);
      expect(w.reduce((a, b) => a + b, 0), `symbol ${i}`).toBe(i === 106 ? 13 : 11);
      if (i < 106) expect((w[0] + w[2] + w[4]) % 2, `bar total of symbol ${i}`).toBe(0);
    });
  });
  it('known start and stop symbols render as the published module patterns', () => {
    const r = encodeBarcode('code128', 'A');
    if (!r.ok) throw new Error(r.error);
    const s = bits(r.modules);
    expect(s.startsWith('11010010000')).toBe(true); // Start B
    expect(s.endsWith('1100011101011')).toBe(true); // Stop + termination bar
    const c = encodeBarcode('code128', '1234');
    if (!c.ok) throw new Error(c.error);
    expect(bits(c.modules).startsWith('11010011100')).toBe(true); // Start C for an even run of digits
  });
  it('checksum: "A" in subset B is (104 + 1*33) mod 103 = 34', () => {
    const r = encodeBarcode('code128', 'A');
    if (!r.ok) throw new Error(r.error);
    const s = bits(r.modules);
    // Start B (11) + 'A' (value 33) + check (34) + stop (13)
    expect(s.length).toBe(11 + 11 + 11 + 13);
    expect(s.slice(22, 33)).toBe([...CODE128_PATTERNS[34]].map((w, i) => (i % 2 === 0 ? '1' : '0').repeat(Number(w))).join(''));
  });
  it('refuses a value too long to print, naming the format', () => {
    expect(encodeBarcode('code128', 'A'.repeat(MAX_CODE128_CHARS))).toMatchObject({ ok: true });
    expect(encodeBarcode('code128', 'A'.repeat(MAX_CODE128_CHARS + 1))).toMatchObject({ ok: false, error: expect.stringContaining('Code 128') });
  });
  it('refuses characters Code 128 (subset B) cannot hold, naming the format', () => {
    const r = encodeBarcode('code128', 'naïve');
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('Code 128') });
    expect(encodeBarcode('code128', '')).toMatchObject({ ok: false });
  });
});

describe('EAN-13 (FEATURE-066 AC-6)', () => {
  it('computes the check digit: 590123412345 gets 7', () => {
    expect(ean13CheckDigit('590123412345')).toBe(7);
    const r = encodeBarcode('ean13', '590123412345');
    if (!r.ok) throw new Error(r.error);
    expect(r.text).toBe('5901234123457');
    expect(r.modules).toHaveLength(95);
    const s = bits(r.modules);
    expect(s.slice(0, 3)).toBe('101');
    expect(s.slice(45, 50)).toBe('01010');
    expect(s.slice(92)).toBe('101');
    // 5901234123457: first digit 5 selects LGGLLG for digits 2-7; digit 9 in L is 0001011, 0 in G is 0100111
    expect(s.slice(3, 10)).toBe('0001011'); // '9' coded with the L set
  });
  it('accepts a correct 13th digit and names the right one when it is wrong', () => {
    expect(encodeBarcode('ean13', '5901234123457')).toMatchObject({ ok: true, text: '5901234123457' });
    expect(encodeBarcode('ean13', '5901234123450')).toMatchObject({ ok: false, error: expect.stringContaining('7') });
  });
  it('rejects non-digits and wrong lengths', () => {
    for (const v of ['59012341234', '59012341234a', '590123412345712']) expect(encodeBarcode('ean13', v), v).toMatchObject({ ok: false });
  });
});

describe('SVG output (AC-7)', () => {
  it('is self-contained with no external reference', () => {
    const r = encodeBarcode('code128', 'SKU-0042');
    if (!r.ok) throw new Error(r.error);
    const svg = barcodeSvg(r.modules, r.text);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).not.toMatch(/(href|src)=|url\(|<image|<script|https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
    expect(svg).toContain('SKU-0042');
  });
  it('escapes markup in the human-readable text', () => {
    const r = encodeBarcode('code128', '<a&b>');
    if (!r.ok) throw new Error(r.error);
    expect(barcodeSvg(r.modules, r.text)).toContain('&lt;a&amp;b&gt;');
  });
});
