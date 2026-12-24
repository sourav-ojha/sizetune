import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { file, watchNetwork } from './ui/helpers';

const jpeg = async (name: string, w: number, h: number) =>
  file(name, await sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 40, b: 40 } } }).jpeg().toBuffer(), 'image/jpeg');

async function open(page: Page) {
  await page.goto('/image-to-pdf/');
  await expect(page.getByTestId('tool')).toBeVisible();
  // Server-rendered, so visible before the island hydrates; clicks before then are lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}

/** Presses Make PDF, waits for the result and reads the downloaded file with an independent PDF reader. */
async function makePdf(page: Page) {
  await page.getByTestId('make').click();
  await expect(page.getByTestId('pdf-result')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pdf-download').click()]);
  const bytes = fs.readFileSync((await dl.path())!);
  return { bytes, doc: await PDFDocument.load(bytes), name: dl.suggestedFilename() };
}
const shapes = (doc: PDFDocument) => doc.getPages().map((p) => Math.round((p.getSize().width / p.getSize().height) * 100) / 100);

/** The stored pictures, byte for byte. Whole files made at different times differ by a few bytes: the creation time is stored compressed. */
const pictures = (doc: PDFDocument) => doc.context.enumerateIndirectObjects().map(([, o]) => o)
  .filter((o): o is PDFRawStream => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'))
  .map((o) => Buffer.from(o.contents).toString('base64'));

test('AC-1, AC-2, NFR-3: pages follow the list order after a keyboard-only move, and a removed image is absent', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('make')).toBeDisabled(); // zero images: nothing to make
  await page.getByTestId('size-fit').click();
  await page.getByTestId('margin').selectOption('none'); // each page takes its image's shape, so page shape identifies the image
  const A = await jpeg('a-wide.jpg', 400, 200), B = await jpeg('b-tall.jpg', 200, 400), C = await jpeg('c-square.jpg', 300, 300);
  await page.getByTestId('file').setInputFiles([A, B, C]);
  await expect(page.getByTestId('pic')).toHaveCount(3);

  // C earlier twice, using only the keyboard
  const earlier = page.getByRole('button', { name: 'Move c-square.jpg earlier' });
  await earlier.focus(); await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Move c-square.jpg earlier' }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByTestId('pic').first()).toContainText('c-square.jpg');
  const first = await makePdf(page);
  expect(shapes(first.doc)).toEqual([1, 2, 0.5]); // C, A, B
  expect(first.name).toBe('images.pdf');

  await page.getByRole('button', { name: 'Remove a-wide.jpg' }).click();
  await expect(page.getByTestId('pdf-result')).toHaveCount(0); // a stale PDF is never offered after a change
  const second = await makePdf(page);
  expect(shapes(second.doc)).toEqual([1, 0.5]);
  await expect(page.getByTestId('pdf-pages')).toHaveText('2 pages');
});

test('AC-3: making a PDF sends nothing out and makes no non-GET request', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  await page.getByTestId('file').setInputFiles([await jpeg('one.jpg', 300, 200)]);
  await makePdf(page);
  expect(net.external, 'no request leaves this site').toEqual([]);
  expect(net.nonGet, 'no POST or PUT that could carry file bytes').toEqual([]);
});

test('AC-4, AC-6, AC-10: a 4 MB photo gives a smaller PDF, on an A4 portrait page, with the resizer link and quality note', async ({ page }) => {
  // a photo-like 4 MB JPEG: smooth gradient plus fine noise at 12 MP
  const w = 4000, h = 3000, raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3, n = ((x * 7919 + y * 104729) % 47); raw[i] = (x / w) * 200 + n; raw[i + 1] = (y / h) * 200 + n; raw[i + 2] = 120 + n; }
  const big = await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
  expect(big.length, 'source is a few MB').toBeGreaterThan(3_800_000);
  await open(page);
  await page.getByTestId('file').setInputFiles([file('photo.jpg', big, 'image/jpeg')]);
  const { bytes, doc } = await makePdf(page);
  expect(bytes.length).toBeLessThan(big.length);
  expect(Number(await page.getByTestId('pdf-size').getAttribute('data-bytes'))).toBe(bytes.length);
  const { width, height } = doc.getPage(0).getSize();
  expect([Math.round(width), Math.round(height)]).toEqual([595, 842]); // A4 portrait by default
  await expect(page.getByTestId('pdf-result').getByTestId('resizer-link')).toHaveAttribute('href', '/');
  await expect(page.getByTestId('pdf-result')).toContainText('depends on image quality');
});

test('AC-7: the 13th image is left out and named, and a bad file is skipped by name while the others continue', async ({ page }) => {
  await open(page);
  const twelve = await Promise.all(Array.from({ length: 12 }, (_, i) => jpeg(`img-${String(i + 1).padStart(2, '0')}.jpg`, 60, 40)));
  await page.getByTestId('file').setInputFiles(twelve);
  await expect(page.getByTestId('pic')).toHaveCount(12);
  await page.getByTestId('file').setInputFiles([await jpeg('thirteen.jpg', 60, 40)]);
  await expect(page.getByTestId('messages')).toContainText('thirteen.jpg');
  await expect(page.getByTestId('pic')).toHaveCount(12);

  await page.getByRole('button', { name: 'Remove img-01.jpg' }).click();
  await page.getByTestId('file').setInputFiles([file('notes.txt', Buffer.from('hello'), 'text/plain'), await jpeg('ok.jpg', 60, 40)]);
  await expect(page.getByTestId('messages')).toContainText('notes.txt');
  await expect(page.getByTestId('pic')).toHaveCount(12); // ok.jpg took the freed place
  await expect(page.getByTestId('pic').last()).toContainText('ok.jpg');
});

/** Random pixels: the hardest thing to compress, so a KB limit has real work to do. */
const noisy = async (name: string, w: number, h: number) => {
  const raw = Buffer.alloc(w * h * 3); let s = 1;
  for (let i = 0; i < raw.length; i++) { s = (s * 48271) % 2147483647; raw[i] = s & 255; }
  return file(name, await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 90 }).toBuffer(), 'image/jpeg');
};
const rough = (doc: PDFDocument) => doc.getPages().map((p) => Math.round((p.getSize().width / p.getSize().height) * 10) / 10);

test('FEATURE-021 AC-1, AC-2, AC-3, AC-4: two images fit a 100 KB limit, in list order and shape, and nothing is sent out', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  await page.getByTestId('size-fit').click();
  await page.getByTestId('margin').selectOption('none');
  await page.getByTestId('file').setInputFiles([await noisy('wide.jpg', 1200, 600), await noisy('tall.jpg', 500, 1000)]);
  await page.getByRole('button', { name: 'Move tall.jpg earlier' }).click();
  await page.getByTestId('limit-100').click();
  await expect(page.getByTestId('limit-100')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('limit')).toHaveValue('100');
  const { bytes, doc } = await makePdf(page);
  expect(bytes.length).toBeLessThanOrEqual(100_000);
  expect(bytes.length, 'not shrunk far below the limit').toBeGreaterThan(60_000);
  expect(rough(doc)).toEqual([0.5, 2]);
  await expect(page.getByTestId('pdf-limit-result')).toContainText('Within your 100 KB limit');
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});

test('FEATURE-021 AC-1, AC-5: with a limit that is easy to meet the tool keeps high quality, says it chose it, and changing the limit clears the result', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles([await jpeg('one.jpg', 600, 400)]);
  const quality = page.getByTestId('quality');
  await quality.selectOption('90');
  const high = pictures((await makePdf(page)).doc);
  expect(high).toHaveLength(1);
  await quality.selectOption('60');
  expect(pictures((await makePdf(page)).doc), 'quality 60 stores a different picture, so the comparison below means something').not.toEqual(high);
  await page.getByTestId('limit').fill('500');
  await expect(quality).toBeDisabled();
  await expect(quality.locator('option:checked')).toHaveText('Chosen to fit your limit');
  await expect(page.getByTestId('pdf-result')).toHaveCount(0);
  expect(pictures((await makePdf(page)).doc), 'same picture as quality 90').toEqual(high);
  await page.getByTestId('limit-none').click();
  await expect(page.getByTestId('pdf-result')).toHaveCount(0);
  await expect(page.getByTestId('limit')).toHaveValue('');
  await expect(quality).toBeEnabled();
  await expect(quality).toHaveValue('60'); // the person's own choice is back
});

test('FEATURE-021 AC-1: a limit that cannot be met states the smallest size, warns, and still allows the download', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles([await noisy('a.jpg', 800, 600), await noisy('b.jpg', 800, 600)]);
  await page.getByTestId('limit').fill('1');
  const { bytes, doc } = await makePdf(page);
  expect(bytes.length).toBeGreaterThan(1000);
  expect(doc.getPageCount()).toBe(2);
  const result = page.getByTestId('pdf-result');
  await expect(result.getByTestId('pdf-limit-result')).toContainText(`smallest size reached is ${bytes.length.toLocaleString('en-US')} bytes`);
  await expect(result).toContainText('over the limit');
  await expect(result).not.toContainText('ready');
  await expect(page.getByTestId('status')).toContainText('not reached');
  await expect(result).toHaveClass(/bg-amber-50/);
});

test('FEATURE-021 AC-1: a bad limit is flagged on the field and no PDF is made', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles([await jpeg('one.jpg', 300, 200)]);
  const input = page.getByLabel('Or type your own limit, in KB');
  await input.fill('abc');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription(/between 1 and 50,000 KB/);
  await page.getByTestId('make').click();
  await expect(input).toBeFocused();
  await expect(page.getByTestId('pdf-result')).toHaveCount(0);
  for (const id of ['limit', 'limit-50', 'limit-none']) expect((await page.getByTestId(id).boundingBox())!.height, id).toBeGreaterThanOrEqual(44);
});
