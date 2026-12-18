// PDF page tools (FEATURE-059): merge, split and extract, rotate, page numbers. The range, rotation and number-placement maths is pure so
// it is unit tested without a browser; the byte work is a thin layer over pdf-lib. Inputs are never modified: every result is new bytes.
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

/** Starting caps, to be confirmed on real phones (FEATURE-059 FR-10). */
export const MAX_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
export const MAX_PAGES = 500;

export type PdfErrorKind = 'encrypted' | 'unreadable' | 'too-many-pages' | 'too-large';
/** A refusal with a message that is safe to show as it is, and that names the file. */
export class PdfError extends Error {
  constructor(readonly kind: PdfErrorKind, message: string) { super(message); this.name = 'PdfError'; }
}
export const PROCESS_FAILED = 'Could not process this PDF on this device. Try a smaller file.';

// ---------- page ranges ----------

export type RangeErrorKind = 'empty' | 'syntax' | 'reversed' | 'out-of-range';
export interface RangeError { kind: RangeErrorKind; message: string }
/** `from` and `to` are 1-based and inclusive; `pages` are the 0-based indexes in the order typed (repeats kept). */
export interface PageRange { from: number; to: number }
export type RangeResult = { ok: true; ranges: PageRange[]; pages: number[] } | { ok: false; error: RangeError };

const fail = (kind: RangeErrorKind, message: string): RangeResult => ({ ok: false, error: { kind, message } });
const plural = (n: number) => `${n} page${n === 1 ? '' : 's'}`;

/** Reads text such as "1-3, 5" for a PDF of `pageCount` pages. A reversed range is refused, never flipped. */
export function parseRanges(text: string, pageCount: number): RangeResult {
  if (!text.trim()) return fail('empty', 'Type the pages you want, for example 1-3, 5.');
  const ranges: PageRange[] = [];
  for (const raw of text.split(',')) {
    const part = raw.trim();
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!m) return fail('syntax', part ? `"${part}" is not a page or a range. Use numbers like 1-3, 5.` : 'There is an empty entry between commas. Use numbers like 1-3, 5.');
    const from = Number(m[1]), to = m[2] === undefined ? from : Number(m[2]);
    if (to < from) return fail('reversed', `The range ${part} runs backwards. Write it as ${to}-${from}.`);
    if (from < 1) return fail('out-of-range', `Page ${from} is out of range. Pages start at 1; this PDF has ${plural(pageCount)}.`);
    if (to > pageCount) return fail('out-of-range', `Page ${to} is out of range. This PDF has ${plural(pageCount)}.`);
    ranges.push({ from, to });
  }
  const pages = ranges.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from - 1 + i));
  return { ok: true, ranges, pages };
}

export type PageMode = 'all' | 'odd' | 'even' | 'range';
/** Pages to rotate: all, odd (1, 3, ...), even (2, 4, ...) or a typed range; each page once, in page order. */
export function selectPages(mode: PageMode, text: string, pageCount: number): RangeResult {
  if (mode === 'range') {
    const r = parseRanges(text, pageCount);
    return r.ok ? { ...r, pages: [...new Set(r.pages)].sort((a, b) => a - b) } : r;
  }
  const pages = Array.from({ length: pageCount }, (_, i) => i).filter((i) => mode === 'all' || (mode === 'odd') === (i % 2 === 0));
  return { ok: true, ranges: [], pages };
}

// ---------- rotation ----------

/** Existing /Rotate plus a turn, kept in 0, 90, 180 or 270. A stored value that is not a multiple of 90 is snapped first, as readers do. */
export function addRotation(existing: number, delta: number): number {
  const snapped = Math.round(existing / 90) * 90;
  return (((snapped + delta) % 360) + 360) % 360;
}

// ---------- page numbers ----------

export type NumberPosition = 'bottom-left' | 'bottom-center' | 'bottom-right' | 'top-left' | 'top-center' | 'top-right';
const EDGE_PT = 28;

/** The label for each page: null before the start page, then first, first+1, ... */
export function numberLabels(pageCount: number, startPage: number, firstNumber: number): Array<string | null> {
  return Array.from({ length: pageCount }, (_, i) => (i + 1 < startPage ? null : String(firstNumber + (i + 1 - startPage))));
}

export interface PlaceIn { pageW: number; pageH: number; rotation: number; position: NumberPosition; textWidth: number; fontSize: number }
/**
 * Where to draw the text in the page's stored coordinates so it sits at `position` on the page as the reader shows it. A page turned 90,
 * 180 or 270 degrees is stored sideways, so the text is drawn turned the opposite way. `x`, `y` is the left end of the baseline.
 */
export function placeNumber(i: PlaceIn): { x: number; y: number; angle: number } {
  const rot = ((Math.round(i.rotation / 90) * 90) % 360 + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const vw = swap ? i.pageH : i.pageW, vh = swap ? i.pageW : i.pageH; // the shown page
  const [v, h] = i.position.split('-') as ['bottom' | 'top', 'left' | 'center' | 'right'];
  const u = h === 'left' ? EDGE_PT : h === 'right' ? vw - EDGE_PT - i.textWidth : (vw - i.textWidth) / 2;
  const w = v === 'bottom' ? EDGE_PT : vh - EDGE_PT - i.fontSize * 0.72;
  // (u, w) is on the shown page; map back to the stored page.
  if (rot === 90) return { x: i.pageW - w, y: u, angle: 90 };
  if (rot === 180) return { x: i.pageW - u, y: i.pageH - w, angle: 180 };
  if (rot === 270) return { x: w, y: i.pageH - u, angle: 270 };
  return { x: u, y: w, angle: 0 };
}

// ---------- bytes ----------

const HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const hasHeader = (b: Uint8Array) => { const s = b.subarray(0, 1024); for (let i = 0; i + 5 <= s.length; i++) if (HEADER.every((c, k) => s[i + k] === c)) return true; return false; };
const unreadable = (name: string) => new PdfError('unreadable', `${name}: this is not a PDF that can be read. It may be damaged.`);

async function open(bytes: Uint8Array, name: string): Promise<PDFDocument> {
  if (!hasHeader(bytes)) throw unreadable(name);
  let doc: PDFDocument;
  try { doc = await PDFDocument.load(bytes, { updateMetadata: false }); }
  catch (e) {
    // pdf-lib 1.17.1 throws a plain Error here whose message says the document is encrypted (an `instanceof EncryptedPDFError` check did not match), so it is recognised by that text.
    if (e instanceof Error && /is encrypted/.test(e.message)) throw new PdfError('encrypted', `${name}: this PDF is password protected. Remove the password first; this tool does not open protected files.`);
    throw unreadable(name);
  }
  if (doc.getPageCount() > MAX_PAGES) throw new PdfError('too-many-pages', `${name}: more than ${MAX_PAGES} pages. Split it somewhere else first.`);
  return doc;
}

async function fresh(): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  doc.setProducer('SizeTune');
  doc.setCreator('SizeTune');
  return doc;
}

const finish = (doc: PDFDocument) => { doc.setProducer('SizeTune'); return doc.save(); };

/** Reads a PDF only to count its pages; throws a `PdfError` that names the file when it cannot be used. */
export async function inspectPdf(bytes: Uint8Array, name: string): Promise<{ pageCount: number }> {
  return { pageCount: (await open(bytes, name)).getPageCount() };
}

/** One PDF holding the pages (0-based, in order, repeats allowed) of `source`. */
export async function extractPages(source: Uint8Array, pages: number[], name = 'This PDF'): Promise<Uint8Array> {
  const src = await open(source, name);
  const out = await fresh();
  for (const p of await out.copyPages(src, pages)) out.addPage(p);
  return finish(out);
}

/** One PDF per range, each holding that range's pages. */
export async function splitByRanges(source: Uint8Array, ranges: PageRange[], name = 'This PDF'): Promise<Uint8Array[]> {
  const src = await open(source, name);
  const parts: Uint8Array[] = [];
  for (const r of ranges) {
    const out = await fresh();
    for (const p of await out.copyPages(src, Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from - 1 + i))) out.addPage(p);
    parts.push(await finish(out));
  }
  return parts;
}

/** All pages of each PDF, in the order given. */
export async function mergePdfs(sources: Array<{ name: string; bytes: Uint8Array }>): Promise<Uint8Array> {
  const out = await fresh();
  let total = 0;
  for (const s of sources) {
    const doc = await open(s.bytes, s.name);
    total += doc.getPageCount();
    if (total > MAX_PAGES) throw new PdfError('too-many-pages', `The PDFs together have more than ${MAX_PAGES} pages.`);
    for (const p of await out.copyPages(doc, doc.getPageIndices())) out.addPage(p);
  }
  return finish(out);
}

/** Turns the chosen pages (0-based) by `delta` degrees on top of whatever turn they already have. */
export async function rotatePdf(source: Uint8Array, pages: number[], delta: number, name = 'This PDF'): Promise<Uint8Array> {
  const doc = await open(source, name);
  for (const i of pages) { const p = doc.getPage(i); p.setRotation(degrees(addRotation(p.getRotation().angle, delta))); }
  return finish(doc);
}

export interface NumberOptions { startPage: number; firstNumber: number; position: NumberPosition; fontSize: number }
/** Writes a page number on each page from `startPage`, in Helvetica (a built-in font, nothing is downloaded). */
export async function numberPdf(source: Uint8Array, o: NumberOptions, name = 'This PDF'): Promise<Uint8Array> {
  const doc = await open(source, name);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const labels = numberLabels(doc.getPageCount(), o.startPage, o.firstNumber);
  doc.getPages().forEach((page, i) => {
    const label = labels[i];
    if (label === null) return;
    const box = page.getCropBox(); // the part of the page a reader shows; the media box when there is no crop box
    const at = placeNumber({ pageW: box.width, pageH: box.height, rotation: page.getRotation().angle, position: o.position, textWidth: font.widthOfTextAtSize(label, o.fontSize), fontSize: o.fontSize });
    page.drawText(label, { x: box.x + at.x, y: box.y + at.y, size: o.fontSize, font, color: rgb(0, 0, 0), rotate: degrees(at.angle) });
  });
  return finish(doc);
}
