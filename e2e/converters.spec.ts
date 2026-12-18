import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import { transparentPng } from './ui/helpers';

const FIX = path.join(import.meta.dirname, '..', 'tests', 'fixtures');
const WEBP = path.join(FIX, 'photo-800x600.webp');
const PNG = path.join(import.meta.dirname, 'noise.png');

async function convert(page: Page, url: string, f: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto(url);
  await expect(page.getByTestId('tool')).toBeVisible();
  await expect(page.getByTestId('format-jpeg')).toBeChecked(); // the converter opens with JPEG selected
  await expect(async () => {
    await page.getByTestId('file').setInputFiles(f);
    await expect(page.getByTestId('result')).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 40_000 });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()]);
  return fs.readFileSync((await dl.path())!);
}

test('AC-1: WebP to JPG downloads a JPEG that opens', async ({ page }) => {
  const buf = await convert(page, '/webp-to-jpg/', WEBP);
  const meta = await sharp(buf).metadata();
  expect(meta.format).toBe('jpeg');
  expect([meta.width, meta.height]).toEqual([800, 600]);
});

test('AC-2: PNG to JPG downloads a JPEG, with no size limit applied by default', async ({ page }) => {
  const buf = await convert(page, '/png-to-jpg/', PNG);
  expect((await sharp(buf).metadata()).format).toBe('jpeg');
  expect(await page.getByTestId('result-target').count()).toBe(0); // no KB target was set
});

test('a transparent PNG becomes a JPEG on a white background', async ({ page }) => {
  const buf = await convert(page, '/png-to-jpg/', { name: 't.png', mimeType: 'image/png', buffer: transparentPng() });
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBeGreaterThanOrEqual(3);
  expect(data[0]).toBeGreaterThan(235); // top-left pixel was transparent: now white
});

test('AC-3: nothing leaves the origin and no request carries the file', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const bad: string[] = [];
  context.on('request', (r) => {
    const u = new URL(r.url());
    if (!['blob:', 'data:'].includes(u.protocol) && u.origin !== origin) bad.push(r.url());
    if (r.method() !== 'GET') bad.push(`${r.method()} ${r.url()}`);
  });
  await convert(page, '/webp-to-jpg/', WEBP);
  expect(bad).toEqual([]);
});

test('AC-4: each converter page links into the KB resizer, visible before any file is chosen', async ({ page }) => {
  for (const url of ['/webp-to-jpg/', '/png-to-jpg/']) {
    await page.goto(url);
    const link = page.getByTestId('to-resizer');
    await expect(link).toHaveAttribute('href', '/');
    await expect(link).toBeVisible();
  }
});

// FEATURE-055: reverse and generic converter pages.
async function convertTo(page: Page, url: string, format: 'png' | 'jpeg', f: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto(url);
  await expect(page.getByTestId('tool').first()).toBeVisible();
  await expect(async () => {
    await page.getByTestId('file').first().setInputFiles(f);
    await expect(page.getByTestId('result')).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 40_000 });
  await expect(page.getByTestId(`format-${format}`)).toBeChecked(); // the converter opens with its target format selected
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()]);
  return { buf: fs.readFileSync((await dl.path())!), name: dl.suggestedFilename() };
}

test('FEATURE-055 AC-1: JPG to PNG downloads a PNG with the same dimensions', async ({ page }) => {
  const { buf, name } = await convertTo(page, '/jpg-to-png/', 'png', path.join(FIX, 'photo-1200x800.jpg'));
  const meta = await sharp(buf).metadata();
  expect(meta.format).toBe('png');
  expect([meta.width, meta.height]).toEqual([1200, 800]);
  expect(name).toMatch(/\.png$/);
});

test('FEATURE-055 AC-2: PNG to JPEG puts a transparent PNG on a white background', async ({ page }) => {
  const { buf } = await convertTo(page, '/png-to-jpeg/', 'jpeg', { name: 't.png', mimeType: 'image/png', buffer: transparentPng() });
  expect((await sharp(buf).metadata()).format).toBe('jpeg');
  const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  expect(data[0]).toBeGreaterThan(235); // top-left pixel was transparent: now white
});

test('FEATURE-055: WebP to PNG keeps transparency', async ({ page }) => {
  const { buf } = await convertTo(page, '/webp-to-png/', 'png', path.join(FIX, 'alpha-400x300.webp'));
  expect((await sharp(buf).metadata()).format).toBe('png');
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(Math.min(...Array.from({ length: info.width * info.height }, (_, i) => data[i * 4 + 3]))).toBeLessThan(40);
});

test('FEATURE-055: JPEG to JPG and any image to JPG produce a .jpg JPEG; a corrupt file shows an error and no download', async ({ page }) => {
  const a = await convertTo(page, '/jpeg-to-jpg/', 'jpeg', path.join(FIX, 'photo-1200x800.jpg'));
  expect((await sharp(a.buf).metadata()).format).toBe('jpeg');
  expect(a.name).toMatch(/\.jpg$/);
  const b = await convertTo(page, '/image-to-jpg/', 'jpeg', WEBP);
  expect((await sharp(b.buf).metadata()).format).toBe('jpeg');
  await page.reload();
  await page.getByTestId('file').first().setInputFiles(path.join(FIX, 'svg-renamed.png'));
  await expect(page.getByTestId('error')).toBeVisible();
  await expect(page.getByTestId('result')).toHaveCount(0);
});
