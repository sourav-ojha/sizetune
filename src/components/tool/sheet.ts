/** Canvas side of the paper clean-up: cuts the crop out of the picture and hands the pixels to lib/paper. */
import { whitenPaper } from '../../lib/paper';
import { MAX_CANVAS_PIXELS } from './engine';
import { fullRect, type Rect, type Size } from './crop';
import { canvasToBlob } from '../../lib/canvas-blob';

/** Above this many pixels the picture is decoded at a reduced size, as the engine does, so a phone does not run out of memory. */
const DECODE_PIXELS = 12_000_000;

const newCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
};

export const canvasBlob = (c: HTMLCanvasElement): Promise<Blob> => canvasToBlob(c, 'image/png').then((b) => { if (!b) throw new Error('no blob'); return b; });

/** The crop (in source pixels) drawn on its own canvas with at most `maxSide` pixels on the longer side. `img` may be a reduced copy of the source. */
export function cropCanvas(img: CanvasImageSource & Size, natural: Size, crop: Rect, maxSide = Infinity): HTMLCanvasElement {
  const sx = img.width / natural.width, sy = img.height / natural.height;
  // Never larger than the pixels that are really there, or than the biggest canvas every browser accepts.
  const k = Math.min(1, Math.max(sx, sy), maxSide / Math.max(crop.width, crop.height), Math.sqrt(MAX_CANVAS_PIXELS / (crop.width * crop.height)));
  const [c, ctx] = newCanvas(Math.max(1, Math.round(crop.width * k)), Math.max(1, Math.round(crop.height * k)));
  ctx.drawImage(img, crop.x * sx, crop.y * sy, crop.width * sx, crop.height * sy, 0, 0, c.width, c.height);
  return c;
}

/** How much smaller than the source cropFile decodes a picture (1 = every pixel). */
export const decodeScale = (natural: Size): number => Math.min(1, Math.sqrt(DECODE_PIXELS / (natural.width * natural.height)));

/** Same as cropCanvas, from the file itself instead of the reduced preview. `maxSide` decodes the whole picture at most that large. */
export async function cropFile(file: Blob, natural: Size, crop: Rect | null, maxSide = Infinity): Promise<HTMLCanvasElement> {
  const k = Math.min(decodeScale(natural), maxSide / Math.max(natural.width, natural.height));
  const bmp = await createImageBitmap(file, {
    imageOrientation: 'from-image',
    ...(k < 1 ? { resizeWidth: Math.round(natural.width * k), resizeHeight: Math.round(natural.height * k), resizeQuality: 'high' as const } : {}),
  });
  try { return cropCanvas(bmp, natural, crop ?? fullRect(natural)); } finally { bmp.close(); }
}

export function whitenCanvas(c: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  whitenPaper(img);
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Puts a picture on a white canvas at the given place and size. */
export function onWhite(src: HTMLCanvasElement, box: { width: number; height: number; x: number; y: number; w: number; h: number }): HTMLCanvasElement {
  const [c, ctx] = newCanvas(box.width, box.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.drawImage(src, box.x, box.y, box.w, box.h);
  return c;
}
