import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
import { bombPng, file, isJpeg, isPng, makePng, transparentPng, watchNetwork } from './ui/helpers';
import { logoBox } from '../src/lib/effects';

const DARK = [30, 30, 30, 255] as [number, number, number, number], GREEN = [20, 200, 20, 255] as [number, number, number, number];
const photo = () => file('holiday.png', makePng(400, 300, () => DARK));
const logo = () => file('logo.png', makePng(100, 50, () => GREEN));
const PREVIEW = 'wm-preview';

test.beforeEach(async ({ page }) => {
  await page.goto('/add-watermark-to-photo/');
  await expect(page.getByTestId('tool').first()).toBeVisible();
  // Server-rendered, so visible before the island hydrates; clicks and typing before then are lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

async function open(page: Page, f = photo(), width = 400) {
  await page.getByTestId('slot-photo').getByTestId('file').setInputFiles(f);
  await expect(page.getByTestId(PREVIEW)).toBeVisible();
  await expect.poll(async () => (await dims(page)).w).toBe(width); // the canvas is drawn after it appears; wait for it
}
const dims = (page: Page) => page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement) => ({ w: c.width, h: c.height }));
/** Pixels of the preview that differ from the flat dark photo, as a list of [x, y, brightest channel]. Computed in the page. */
const ink = (page: Page) => page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement) => {
  const { width, height } = c, d = c.getContext('2d')!.getImageData(0, 0, width, height).data, out: number[][] = [];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 30) + Math.abs(d[i + 1] - 30) + Math.abs(d[i + 2] - 30) > 24) out.push([(i / 4) % width, Math.floor(i / 4 / width), Math.max(d[i], d[i + 1], d[i + 2])]);
  return out;
});
const quadrants = (px: number[][], w: number, h: number) => [0, 1, 2, 3].map((q) => px.filter(([x, y]) => (x < w / 2 ? 0 : 1) + (y < h / 2 ? 0 : 2) === q).length);
/** The same count for a saved file, decoded in Node. */
async function fileInk(bytes: Buffer) {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px: number[][] = [];
  for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - 30) + Math.abs(data[i + 1] - 30) + Math.abs(data[i + 2] - 30) > 60) px.push([(i / 4) % info.width, Math.floor(i / 4 / info.width)]);
  return { px, w: info.width, h: info.height };
}
async function save(page: Page) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()]);
  return { bytes: fs.readFileSync((await dl.path())!), name: dl.suggestedFilename() };
}

test('AC-1: three tools, each with its own guidance, and nothing else to choose', async ({ page }) => {
  await expect(page.locator('[data-testid^="mode-"]:not([data-testid="mode-guide"])')).toHaveCount(3);
  const seen: string[] = [];
  for (const m of ['watermark', 'text', 'logo']) {
    await page.getByTestId(`mode-${m}`).click();
    await expect(page.getByTestId(`mode-${m}`)).toHaveAttribute('aria-pressed', 'true');
    seen.push((await page.getByTestId('mode-guide').textContent())!);
  }
  expect(new Set(seen).size).toBe(3);
});

test('AC-2: repeated tiles at 40 percent opacity show the text all over the preview and the saved PNG, at the input size', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  await page.getByTestId('wm-text').fill('Studio');
  await page.getByTestId('wm-opacity').fill('40');
  await page.getByTestId('format').selectOption('png');
  await expect.poll(async () => (await ink(page)).length).toBeGreaterThan(300);
  expect(await dims(page)).toEqual({ w: 400, h: 300 });
  const px = await ink(page);
  expect(quadrants(px, 400, 300).every((n) => n > 40), 'text in every quarter of the preview').toBe(true);
  expect(Math.max(...px.map((p) => p[2])), 'white at 40 percent over dark grey is far from pure white').toBeLessThan(150);
  const { bytes, name } = await save(page);
  expect(name).toBe('holiday-watermarked.png');
  expect(isPng(bytes)).toBe(true);
  const out = await fileInk(bytes);
  expect([out.w, out.h]).toEqual([400, 300]);
  expect(quadrants(out.px, 400, 300).every((n) => n > 20), 'text in every quarter of the saved file').toBe(true);
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});

test('a single watermark stays in the middle, and empty text leaves the photo unchanged with the download disabled', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('download')).toBeDisabled();
  await expect(page.getByTestId('empty-hint')).toBeVisible();
  expect(await ink(page)).toEqual([]);
  await page.getByTestId('wm-text').fill('Studio');
  await page.getByTestId('wm-place').selectOption('single');
  await expect.poll(async () => (await ink(page)).length).toBeGreaterThan(100);
  const px = await ink(page);
  expect(px.every(([x, y]) => x > 60 && x < 340 && y > 80 && y < 220), 'nothing near the edges').toBe(true);
  await expect(page.getByTestId('download')).toBeEnabled();
});

test('AC-3: text at bottom centre is drawn inside the picture; very long text shrinks to fit', async ({ page }) => {
  await open(page);
  await page.getByTestId('mode-text').click();
  await page.getByTestId('tx-text').fill('Hello');
  await expect.poll(async () => (await ink(page)).length).toBeGreaterThan(80);
  let px = await ink(page);
  const xs = px.map((p) => p[0]), ys = px.map((p) => p[1]);
  expect(Math.min(...ys), 'only in the lower part').toBeGreaterThan(200);
  expect(Math.max(...ys)).toBeLessThan(300);
  expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 200), 'centred sideways').toBeLessThan(8);
  await page.getByTestId('tx-pos').selectOption('tl');
  await expect.poll(async () => Math.min(...(await ink(page)).map((p) => p[1]))).toBeLessThan(40);
  await page.getByTestId('tx-text').fill('A very long line of text that goes on and on and on and on and on and on and on');
  await expect.poll(async () => (await ink(page)).length).toBeGreaterThan(300);
  px = await ink(page);
  expect(Math.min(...px.map((p) => p[0])), 'inside on the left').toBeGreaterThanOrEqual(0);
  expect(Math.max(...px.map((p) => p[0])), 'inside on the right').toBeLessThan(400);
});

test('AC-4: the logo sits where logoBox puts it, and a bad second file only errors on the logo slot', async ({ page }) => {
  await open(page);
  await page.getByTestId('mode-logo').click();
  await page.getByTestId('slot-logo').getByTestId('file').setInputFiles(file('notes.png', Buffer.from('not a picture at all')));
  await expect(page.getByTestId('logo-error')).toContainText(/not a JPEG, PNG or WebP/i);
  await expect(page.getByTestId(PREVIEW)).toBeVisible(); // the photo stays
  await page.getByTestId('slot-logo').getByTestId('file').setInputFiles(logo());
  await page.getByTestId('lg-pos').selectOption('tl');
  await page.getByTestId('lg-size').fill('20');
  const want = logoBox({ canvas: { w: 400, h: 300 }, logo: { w: 100, h: 50 }, position: 'tl', sizePct: 20, marginPct: 2 });
  await expect.poll(async () => page.getByTestId(PREVIEW).getAttribute('data-logo-box')).toBe(JSON.stringify(want));
  const px = await page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement, b) => {
    const g = (x: number, y: number) => Array.from(c.getContext('2d')!.getImageData(x, y, 1, 1).data).slice(0, 3);
    return { inside: g(b.x + 2, b.y + 2), after: g(b.x + b.w + 3, b.y + 2), far: g(380, 280) };
  }, want);
  expect(px.inside).toEqual([20, 200, 20]);
  expect(px.after).toEqual([30, 30, 30]);
  expect(px.far).toEqual([30, 30, 30]);
  await page.getByTestId('lg-opacity').fill('50');
  await expect.poll(async () => page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement, b) => c.getContext('2d')!.getImageData(b.x + 2, b.y + 2, 1, 1).data[1], want)).toBeLessThan(150); // blended with the dark photo
});

test('AC-5: JPG and PNG downloads are real files of that type at the photo size; a JPG fills transparency with white, a PNG keeps it', async ({ page }) => {
  await open(page, file('see-through.png', transparentPng()), 240);
  await page.getByTestId('mode-text').click();
  await page.getByTestId('tx-text').fill('Hi');
  await expect.poll(async () => (await dims(page)).w).toBe(240);
  await page.getByTestId('format').selectOption('jpg');
  const jpg = await save(page);
  expect(isJpeg(jpg.bytes)).toBe(true);
  expect(jpg.name).toBe('see-through-text.jpg');
  const j = await sharp(jpg.bytes).raw().toBuffer({ resolveWithObject: true });
  expect([j.info.width, j.info.height]).toEqual([240, 180]);
  expect(Array.from(j.data.subarray(0, 3)).every((v) => v > 245), 'transparent corner is white in the JPG').toBe(true);
  await page.getByTestId('format').selectOption('png');
  const png = await save(page);
  expect(isPng(png.bytes)).toBe(true);
  const p = await sharp(png.bytes).ensureAlpha().raw().toBuffer();
  expect(p[3], 'transparent corner stays transparent in the PNG').toBe(0);
});

test('AC-5: Resize to KB loads the edited photo into the resizer on this page', async ({ page }) => {
  await open(page);
  await page.getByTestId('wm-text').fill('Studio');
  await page.getByTestId('to-resizer').click();
  const area = page.getByTestId('resize-area');
  await expect(area).toBeVisible();
  await expect(area.getByTestId('tool').getByTestId('file-card')).toBeVisible({ timeout: 15_000 });
});

test('AC-8: a photo over the pixel limit gets an inline error and nothing is drawn', async ({ page }) => {
  await page.getByTestId('slot-photo').getByTestId('file').setInputFiles(file('huge.png', bombPng(5000, 4000))); // 20 megapixels, header only
  await expect(page.getByTestId('photo-error')).toContainText(/megapixels/);
  await expect(page.getByTestId(PREVIEW)).toHaveCount(0);
});
