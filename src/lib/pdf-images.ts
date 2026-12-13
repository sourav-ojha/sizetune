// Pure page layout and the PDF builder for the image-to-PDF tool (FEATURE-058). Layout has no DOM so it is unit tested like join-layout.ts.
import { PDFDocument } from '@cantoo/pdf-lib';

export type PageSizeKey = 'a4' | 'letter' | 'fit';
export type Orientation = 'portrait' | 'landscape';
export type MarginKey = 'none' | 'small' | 'medium';

/** Page sizes in PDF points (1/72 inch), portrait. */
export const PAGE_SIZES = { a4: { w: 595.28, h: 841.89 }, letter: { w: 612, h: 792 } } as const;
export const MARGIN_PT: Record<MarginKey, number> = { none: 0, small: 18, medium: 36 };
/** Most images in one PDF, and the total size of the files, so a phone does not run out of memory. Starting values, to be confirmed on real phones. */
export const MAX_IMAGES = 12;
export const MAX_TOTAL_BYTES = 60 * 1024 * 1024;
/** Longest side of a page the PDF format allows (200 inches). */
const MAX_PAGE_PT = 14400;
/** "Fit to image" pages show a pixel as 1/96 inch, the CSS pixel. */
const PT_PER_PX = 0.75;

export interface PageIn { imageW: number; imageH: number; pageSize: PageSizeKey; orientation: Orientation; margin: MarginKey }
/** Page size and the image box in points; `y` counts from the bottom edge, as PDF does. */
export interface PageOut { pageW: number; pageH: number; box: { x: number; y: number; w: number; h: number } }

/** Where the image goes on its page: as large as fits inside the margins, centred, never cropped or stretched. */
export function layoutPage(i: PageIn): PageOut {
  const m = MARGIN_PT[i.margin];
  let pageW: number, pageH: number;
  if (i.pageSize === 'fit') {
    const k = Math.min(1, MAX_PAGE_PT / Math.max(i.imageW * PT_PER_PX + 2 * m, i.imageH * PT_PER_PX + 2 * m));
    pageW = (i.imageW * PT_PER_PX + 2 * m) * k;
    pageH = (i.imageH * PT_PER_PX + 2 * m) * k;
  } else {
    const { w, h } = PAGE_SIZES[i.pageSize];
    [pageW, pageH] = i.orientation === 'landscape' ? [h, w] : [w, h];
  }
  const availW = Math.max(1, pageW - 2 * m), availH = Math.max(1, pageH - 2 * m);
  const scale = Math.min(availW / i.imageW, availH / i.imageH);
  const w = Math.min(availW, i.imageW * scale), h = Math.min(availH, i.imageH * scale);
  return { pageW, pageH, box: { x: (pageW - w) / 2, y: (pageH - h) / 2, w, h } };
}

export interface PdfImage { jpeg: Uint8Array; width: number; height: number }
export type PdfOptions = Pick<PageIn, 'pageSize' | 'orientation' | 'margin'>;

/** One page per image, in list order. Images must already be JPEG (the tool converts PNG and WebP first). */
export async function buildPdf(images: PdfImage[], o: PdfOptions): Promise<Uint8Array> {
  if (images.length === 0) throw new Error('No images to put in the PDF.');
  const doc = await PDFDocument.create();
  doc.setProducer('SizeTune');
  doc.setCreator('SizeTune');
  for (const img of images) {
    const L = layoutPage({ imageW: img.width, imageH: img.height, ...o });
    const page = doc.addPage([L.pageW, L.pageH]);
    const emb = await doc.embedJpg(img.jpeg);
    page.drawImage(emb, { x: L.box.x, y: L.box.y, width: L.box.w, height: L.box.h });
  }
  return doc.save();
}
