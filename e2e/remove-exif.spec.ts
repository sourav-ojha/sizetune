import { test, expect, type Download, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { watchNetwork } from './ui/helpers';
import { fixture, pngWithMetadata, webpWithMetadata } from '../tests/helpers/meta-fixtures';

async function open(page: Page) {
  await page.goto('/remove-exif-data/');
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}
const jpg = (name: string, buffer: Buffer) => ({ name, mimeType: 'image/jpeg', buffer });
async function clean(page: Page) {
  await page.getByTestId('make').click();
  await expect(page.getByTestId('exif-result')).toBeVisible();
  // Firefox saves a downloaded WebP and then opens the saved file in a new tab instead of emitting a 'download' event
  // (PNG and JPEG are fine). The app has done its job at that point (the link carries download=<name>), so accept either signal.
  const ctx = page.context();
  let onDownload!: (dl: Download) => void;
  let onTab!: (tab: Page) => void;
  const saved = new Promise<{ bytes: Buffer; name: string }>((resolve, reject) => {
    onDownload = (dl) => { dl.path().then((p) => resolve({ bytes: fs.readFileSync(p!), name: dl.suggestedFilename() }), reject); };
    onTab = (tab) => {
      expect.poll(() => tab.url(), { timeout: 20_000 }).toMatch(/^file:/) // the URL is about:blank for a moment
        .then(async () => {
          const file = fileURLToPath(tab.url());
          const bytes = fs.readFileSync(file);
          await tab.close();
          resolve({ bytes, name: path.basename(file) });
        }, reject);
    };
    page.once('download', onDownload);
    ctx.once('page', onTab);
  });
  await page.getByTestId('exif-download').click({ noWaitAfter: true }); // Firefox treats the WebP click as a navigation that never settles
  try { return await saved; } finally { page.off('download', onDownload); ctx.off('page', onTab); }
}

test('AC-3, 4, 8, 9, 10: a sideways photo with GPS is listed, turned upright, cleaned, and verified, with no request carrying it', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  const original = fixture('exif6-gps.jpg'); // stored 400x300, orientation 6, GPS and camera make
  await page.getByTestId('file').setInputFiles(jpg('holiday.jpg', original));
  await expect(page.getByTestId('found-list')).toContainText('Location (GPS): found');
  await expect(page.getByTestId('found-list')).toContainText('Camera and photo details (EXIF): found');
  const { bytes, name } = await clean(page);
  expect(name).toBe('holiday.jpg');
  const meta = await sharp(bytes).metadata();
  expect([meta.width, meta.height]).toEqual([300, 400]); // the displayed shape: upright
  expect(meta.orientation ?? 1).toBe(1);
  expect(meta.exif).toBeUndefined();
  await expect(page.getByTestId('exif-verdict')).toHaveText('No metadata found in the output.');
  await expect(page.getByTestId('size-before')).toBeVisible();
  await expect(page.getByTestId('size-after')).toBeVisible();
  await expect(page.getByTestId('resizer-link')).toHaveAttribute('href', '/');
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});

test('AC-2: a PNG and a WebP lose their metadata chunks and keep their size', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: pngWithMetadata(fixture('signature-140x60.png')) });
  await expect(page.getByTestId('found-list')).toContainText('Location (GPS): found');
  let out = await clean(page);
  expect(out.bytes.includes('eXIf')).toBe(false);
  expect((await sharp(out.bytes).metadata()).width).toBe(140);
  await page.getByTestId('reset').click();
  await page.getByTestId('file').setInputFiles({ name: 'b.webp', mimeType: 'image/webp', buffer: webpWithMetadata(fixture('photo-800x600.webp'), 800, 600) });
  await expect(page.getByTestId('found-list')).toContainText('Editing and rights data (XMP): found');
  out = await clean(page);
  expect(out.bytes.includes('EXIF')).toBe(false);
  expect((await sharp(out.bytes).metadata()).height).toBe(600);
});

test('a file with no metadata says so and still offers a copy', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(jpg('plain.jpg', fixture('photo-1200x800.jpg')));
  await expect(page.getByTestId('found-none')).toBeVisible();
  await clean(page);
  await expect(page.getByTestId('exif-verdict')).toHaveText('No metadata found in the output.');
});

test('AC-11: a truncated file and an unsupported one give an error and no output', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(jpg('cut.jpg', fixture('corrupt-truncated.jpg')));
  await expect(page.getByTestId('exif-error')).toContainText('incomplete or damaged');
  await expect(page.getByTestId('make')).toHaveCount(0);
  await page.getByTestId('file').setInputFiles({ name: 'x.heic', mimeType: 'image/heic', buffer: fixture('heic-header.heic') });
  await expect(page.getByTestId('exif-error')).toContainText('Most Compatible'); // the converter page cannot open HEIC either, so no link to it
  await expect(page.getByTestId('exif-error').getByRole('link')).toHaveCount(0);
  await page.getByTestId('file').setInputFiles({ name: 'x.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a and some more bytes') });
  await expect(page.getByTestId('exif-error')).toContainText('This tool handles JPEG, PNG and WebP.');
  await expect(page.getByTestId('exif-error').getByRole('link')).toHaveAttribute('href', '/avif-jfif-to-jpg/');
  await expect(page.getByTestId('exif-download')).toHaveCount(0);
});
