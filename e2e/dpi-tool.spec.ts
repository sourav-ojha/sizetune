import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import fs from 'node:fs';
import { makePng, watchNetwork } from './ui/helpers';

// FEATURE-073: DPI checker and converter page.
const SRC = { width: 100, height: 80, channels: 3 as const, background: '#36c' };
const A4 = { width: 1240, height: 1754, channels: 3 as const, background: '#36c' }; // A4 at 150 DPI, flat so the file is tiny

async function open(page: Page) {
  await page.goto('/image-dpi-checker-converter/');
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}
test('AC-1, 5: a JPG stamped at 300 DPI shows 300 DPI, its pixels, the label note and the print size', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  const buffer = await sharp({ create: A4 }).withMetadata({ density: 300 }).jpeg().toBuffer();
  await page.getByTestId('file').setInputFiles({ name: 'form.jpg', mimeType: 'image/jpeg', buffer });
  await expect(page.getByTestId('dpi-current')).toHaveText('300 DPI');
  await expect(page.getByTestId('dpi-pixels')).toContainText('1,240 × 1,754 px');
  await expect(page.getByTestId('dpi-label-note')).toContainText('does not add detail');
  await expect(page.getByTestId('dpi-print-new')).toContainText('10.5 x 14.9 cm'); // at the default 300 DPI
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});

test('AC-2, 3: a PNG with no DPI says "not stored"; saving at 600 offers a PNG named for it', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles({ name: 'scan.png', mimeType: 'image/png', buffer: makePng(100, 80, () => [200, 40, 40, 255]) });
  await expect(page.getByTestId('dpi-current')).toHaveText('not stored');
  await page.getByTestId('dpi-600').check();
  await page.getByTestId('make').click();
  await expect(page.getByTestId('dpi-download')).toHaveAttribute('download', 'scan-600dpi.png');
  await expect(page.getByTestId('dpi-result')).toContainText('600 DPI');
  // The written pHYs and the unchanged pixels are asserted on the bytes in tests/dpi-page.test.ts; Firefox emits no download event for PNG.
});

test('AC-4: a custom 0 or 70000 is rejected with a message and cannot be saved; a valid value can', async ({ page }) => {
  await open(page);
  const source = await sharp({ create: SRC }).jpeg().toBuffer();
  await page.getByTestId('file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: source });
  await page.getByTestId('dpi-custom').check();
  for (const bad of ['0', '70000']) {
    await page.getByTestId('dpi-custom-input').fill(bad);
    await expect(page.getByTestId('dpi-custom-error')).toContainText('between 1 and 65535');
    await expect(page.getByTestId('make')).toBeDisabled();
  }
  await page.getByTestId('dpi-custom-input').fill('250');
  await expect(page.getByTestId('dpi-custom-error')).toHaveCount(0);
  await page.getByTestId('make').click();
  await expect(page.getByTestId('dpi-download')).toHaveAttribute('download', 'a-250dpi.jpg');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('dpi-download').click()]);
  const out = fs.readFileSync((await dl.path())!);
  expect((await sharp(out).metadata()).density).toBe(250);
  expect(Buffer.compare(await sharp(out).raw().toBuffer(), await sharp(source).raw().toBuffer())).toBe(0);
});

test('AC-6: a WebP gets a message that DPI cannot be written, a conversion link and no download', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles({ name: 'x.webp', mimeType: 'image/webp', buffer: await sharp({ create: SRC }).webp().toBuffer() });
  await expect(page.getByTestId('dpi-error')).toContainText('DPI cannot be written to a WebP file');
  await expect(page.getByTestId('dpi-error').getByRole('link', { name: 'WebP to JPG' })).toHaveAttribute('href', '/webp-to-jpg/');
  await expect(page.getByTestId('make')).toHaveCount(0);
  await expect(page.getByTestId('dpi-download')).toHaveCount(0);
});
