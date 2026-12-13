import { describe, it, expect } from 'vitest';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream, degrees } from 'pdf-lib';
import {
  parseRanges, selectPages, addRotation, placeNumber, numberLabels, PdfError, MAX_PAGES,
  inspectPdf, mergePdfs, extractPages, splitByRanges, rotatePdf, numberPdf,
} from '../src/lib/pdf-pages';

/** A PDF whose page i (1-based) is 200 + 10*i points wide, so the width names the original page after any reordering. */
async function makePdf(pages: number, first = 1, rotations: Record<number, number> = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const p = doc.addPage([200 + 10 * (first + i), 300]);
    if (rotations[i + 1]) p.setRotation(degrees(rotations[i + 1]));
  }
  return doc.save();
}
const ids = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => (p.getWidth() - 200) / 10);
const angles = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => p.getRotation().angle);

/** The text each page shows, read back from its content stream (standard-font text is written as a hex string). */
async function shownText(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const contents = page.node.Contents();
    const streams = contents instanceof PDFRawStream ? [contents] : contents ? [contents] : [];
    const refs = (page.node.get(PDFName.of('Contents')) as { asArray?: () => unknown[] } | undefined)?.asArray?.() ?? [];
    const all = (refs.length ? refs.map((r) => doc.context.lookup(r as never)) : streams) as PDFRawStream[];
    const text = all.map((s) => new TextDecoder('latin1').decode(decodePDFRawStream(s).decode())).join('\n');
    return [...text.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)].map((m) => String.fromCharCode(...(m[1].match(/../g) ?? []).map((h) => parseInt(h, 16)))).join('|');
  });
}

/** A minimal PDF that declares an Encrypt dictionary, which is all a reader needs to see to call it protected. */
async function encryptedPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  doc.context.trailerInfo.Encrypt = doc.context.register(doc.context.obj({ Filter: 'Standard', V: 1, R: 2, P: -4 }));
  return doc.save();
}

describe('parseRanges (AC-13)', () => {
  const pages = (t: string, n = 10) => { const r = parseRanges(t, n); return r.ok ? r.pages : r.error.kind; };
  it('reads ranges and single pages into zero-based indexes, in the order typed', () => {
    expect(pages('1-3,5')).toEqual([0, 1, 2, 4]);
    expect(pages(' 2 - 4 ')).toEqual([1, 2, 3]);
    expect(pages('5, 1-2')).toEqual([4, 0, 1]); // order is kept so an extract can reorder
  });
  it('keeps duplicates and overlaps, and reports each range separately', () => {
    expect(pages('1-3, 2')).toEqual([0, 1, 2, 1]);
    expect(pages('2, 2')).toEqual([1, 1]);
    const r = parseRanges('1-2, 5', 6);
    expect(r.ok && r.ranges).toEqual([{ from: 1, to: 2 }, { from: 5, to: 5 }]);
  });
  it('refuses a reversed range instead of flipping it', () => expect(pages('3-1')).toBe('reversed'));
  it('refuses page 0, text, and an empty entry, each with a typed error', () => {
    expect(pages('0')).toBe('out-of-range');
    expect(pages('a')).toBe('syntax');
    expect(pages('1,,2')).toBe('syntax');
    expect(pages('')).toBe('empty');
    expect(pages('   ')).toBe('empty');
  });
  it('AC-4: a page past the end is out of range and names the page and the count', () => {
    const r = parseRanges('7', 6);
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.error.kind).toBe('out-of-range'); expect(r.error.message).toMatch(/7/); expect(r.error.message).toMatch(/6 pages/); }
    expect(pages('5-9', 6)).toBe('out-of-range');
  });
});

describe('selectPages (rotate: all, odd, even or a range)', () => {
  const sel = (m: Parameters<typeof selectPages>[0], t = '') => { const r = selectPages(m, t, 5); return r.ok ? r.pages : r.error.kind; };
  it('picks pages by mode, counting from page 1', () => {
    expect(sel('all')).toEqual([0, 1, 2, 3, 4]);
    expect(sel('odd')).toEqual([0, 2, 4]);
    expect(sel('even')).toEqual([1, 3]);
    expect(sel('range', '2, 4-5')).toEqual([1, 3, 4]);
    expect(sel('range', '9')).toBe('out-of-range');
  });
  it('a range that repeats a page rotates it once', () => expect(sel('range', '2, 2')).toEqual([1]));
});

describe('addRotation (AC-5)', () => {
  it('adds to the existing angle and wraps at 360, including odd stored values', () => {
    expect(addRotation(90, 90)).toBe(180);
    expect(addRotation(270, 180)).toBe(90);
    expect(addRotation(0, 270)).toBe(270);
    expect(addRotation(-90, 90)).toBe(0);
    expect(addRotation(450, 90)).toBe(180);
  });
});

describe('rotatePdf (AC-5, AC-14)', () => {
  it('page 2 already at 90 rotated by 90 reports 180; the other pages are unchanged', async () => {
    const src = await makePdf(3, 1, { 2: 90 });
    const before = src.slice();
    const out = await rotatePdf(src, [1], 90);
    expect(await angles(out)).toEqual([0, 180, 0]);
    expect(await ids(out)).toEqual([1, 2, 3]);
    expect(src).toEqual(before); // the input bytes are never touched
  });
});

describe('extract, split and merge (AC-1 to AC-4, AC-14)', () => {
  it('AC-2: "2-4, 6" of 6 pages gives pages 2, 3, 4 and 6 in that order', async () => {
    const src = await makePdf(6);
    const r = parseRanges('2-4, 6', 6);
    if (!r.ok) throw new Error('parse');
    expect(await ids(await extractPages(src, r.pages))).toEqual([2, 3, 4, 6]);
  });
  it('extract can repeat and reorder pages', async () => {
    const r = parseRanges('3, 1-2, 3', 3);
    if (!r.ok) throw new Error('parse');
    expect(await ids(await extractPages(await makePdf(3), r.pages))).toEqual([3, 1, 2, 3]);
  });
  it('AC-3: "1-2, 5" as one file per range gives a 2-page and a 1-page PDF', async () => {
    const r = parseRanges('1-2, 5', 6);
    if (!r.ok) throw new Error('parse');
    const parts = await splitByRanges(await makePdf(6), r.ranges);
    expect(parts.length).toBe(2);
    expect(await ids(parts[0])).toEqual([1, 2]);
    expect(await ids(parts[1])).toEqual([5]);
  });
  it('AC-1: B (3 pages) then A (2 pages) gives 5 pages with B first, and a repeated file is allowed', async () => {
    const A = await makePdf(2, 1), B = await makePdf(3, 10);
    const out = await mergePdfs([{ name: 'b.pdf', bytes: B }, { name: 'a.pdf', bytes: A }]);
    expect(await ids(out)).toEqual([10, 11, 12, 1, 2]);
    expect((await mergePdfs([{ name: 'a.pdf', bytes: A }, { name: 'a.pdf', bytes: A }])).length).toBeGreaterThan(0);
  });
  it('a merge keeps each page its own size and rotation', async () => {
    const a = await makePdf(1, 1, { 1: 90 }), b = await makePdf(1, 5);
    const out = await mergePdfs([{ name: 'a.pdf', bytes: a }, { name: 'b.pdf', bytes: b }]);
    expect(await angles(out)).toEqual([90, 0]);
    expect(await ids(out)).toEqual([1, 5]);
  });
  it('outputs say SizeTune made them, not the library', async () => {
    const out = await extractPages(await makePdf(2), [0]);
    expect((await PDFDocument.load(out, { updateMetadata: false })).getProducer()).toBe('SizeTune');
  });
});

describe('numberLabels (AC-6)', () => {
  it('start page 2 and first number 1 on 5 pages: page 1 blank, pages 2 to 5 read 1 to 4', () => {
    expect(numberLabels(5, 2, 1)).toEqual([null, '1', '2', '3', '4']);
    expect(numberLabels(3, 1, 10)).toEqual(['10', '11', '12']);
  });
});

describe('numberPdf (AC-6)', () => {
  it('writes 1 to 4 on pages 2 to 5 and nothing on page 1', async () => {
    const out = await numberPdf(await makePdf(5), { startPage: 2, firstNumber: 1, position: 'bottom-center', fontSize: 12 });
    expect(await shownText(out)).toEqual(['', '1', '2', '3', '4']);
    expect(await ids(out)).toEqual([1, 2, 3, 4, 5]); // sizes unchanged
  });
});

describe('numberPdf on a page with a crop box', () => {
  it('places the number inside the crop box, not at the media box origin', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 400]).setCropBox(100, 150, 200, 200);
    const out = await numberPdf(await doc.save(), { startPage: 1, firstNumber: 1, position: 'bottom-left', fontSize: 12 });
    const page = (await PDFDocument.load(out)).getPage(0);
    const ops = page.node.Contents();
    const refs = (ops as unknown as { asArray?: () => unknown[] }).asArray?.() ?? [ops];
    const text = refs.map((r) => new TextDecoder('latin1').decode(decodePDFRawStream((r instanceof PDFRawStream ? r : page.doc.context.lookup(r as never)) as PDFRawStream).decode())).join('\n');
    const m = /1 0 0 1 ([\d.]+) ([\d.]+) Tm/.exec(text);
    expect(m, text).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(100); // inside the crop box (x 100 to 300, y 150 to 350)
    expect(Number(m![2])).toBeGreaterThanOrEqual(150);
    expect(Number(m![2])).toBeLessThan(250);
  });
});

describe('placeNumber: positions are relative to the page as it is shown', () => {
  const at = (rotation: number, position: Parameters<typeof placeNumber>[0]['position']) =>
    placeNumber({ pageW: 600, pageH: 800, rotation, position, textWidth: 20, fontSize: 12 });
  it('unrotated bottom centre sits near the bottom edge, centred', () => {
    const p = at(0, 'bottom-center');
    expect(p.x).toBeCloseTo(300 - 10); expect(p.y).toBeLessThan(40); expect(p.angle).toBe(0);
  });
  it('unrotated top right sits near the top right corner', () => {
    const p = at(0, 'top-right');
    expect(p.x).toBeGreaterThan(600 - 20 - 60); expect(p.y).toBeGreaterThan(800 - 60);
  });
  it('a page shown turned 90 degrees puts "bottom centre" on the visible bottom, which is the stored right edge', () => {
    const p = at(90, 'bottom-center');
    expect(p.angle).toBe(90);
    expect(p.x).toBeGreaterThan(600 - 40); // visible bottom is the stored right side
    expect(p.y).toBeCloseTo(400 - 10); // centred along the visible width, which is the stored height of 800
  });
  it('180 and 270 turns map to the opposite and the left stored edges', () => {
    const r180 = at(180, 'bottom-center');
    expect(r180.angle).toBe(180); expect(r180.y).toBeGreaterThan(800 - 40);
    const r270 = at(270, 'bottom-center');
    expect(r270.angle).toBe(270); expect(r270.x).toBeLessThan(40);
  });
});

describe('inspectPdf and the refusals (AC-11)', () => {
  it('reads the page count', async () => expect(await inspectPdf(await makePdf(4), 'a.pdf')).toEqual({ pageCount: 4 }));
  it('an encrypted PDF is refused, naming the file and saying why', async () => {
    const e = await inspectPdf(await encryptedPdf(), 'secret.pdf').catch((x) => x);
    expect(e).toBeInstanceOf(PdfError);
    expect(e.kind).toBe('encrypted');
    expect(e.message).toContain('secret.pdf');
    expect(e.message).toMatch(/password/i);
  });
  it('a file that is not a PDF is refused by name, before the library sees it', async () => {
    const e = await inspectPdf(new TextEncoder().encode('hello, not a pdf'), 'notes.pdf').catch((x) => x);
    expect(e).toBeInstanceOf(PdfError);
    expect(e.kind).toBe('unreadable');
    expect(e.message).toContain('notes.pdf');
  });
  it('a damaged PDF with a good header is refused as unreadable', async () => {
    const good = await makePdf(2);
    const e = await inspectPdf(good.slice(0, 40), 'cut.pdf').catch((x) => x);
    expect(e).toBeInstanceOf(PdfError);
    expect(e.kind).toBe('unreadable');
  });
  it('more pages than the cap is refused with the cap in the message', async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i <= MAX_PAGES; i++) doc.addPage([50, 50]);
    const e = await inspectPdf(await doc.save(), 'big.pdf').catch((x) => x);
    expect(e.kind).toBe('too-many-pages');
    expect(e.message).toContain(String(MAX_PAGES));
  });
  it('every operation refuses an encrypted source rather than writing a half result', async () => {
    const enc = await encryptedPdf();
    await expect(extractPages(enc, [0])).rejects.toBeInstanceOf(PdfError);
    await expect(mergePdfs([{ name: 'x.pdf', bytes: enc }])).rejects.toBeInstanceOf(PdfError);
  });
});
