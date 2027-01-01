import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
import { file, isJpeg, isPng, makePng, watchNetwork } from './ui/helpers';

const DARK: [number, number, number, number] = [30, 30, 30, 255];
const photo = () => file('pic.png', makePng(1000, 800, () => DARK));
const PREVIEW = 'meme-preview';

test.beforeEach(async ({ page }) => {
  await page.goto('/meme-maker/');
  await expect(page.getByTestId('tool').first()).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

async function open(page: Page, f = photo(), width = 1000) {
  await page.getByTestId('file').setInputFiles(f);
  await expect(page.getByTestId(PREVIEW)).toBeVisible();
  await expect.poll(() => page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement) => c.width)).toBe(width); // drawn after it appears
}
/** Bright (text) pixels per vertical third of the preview, counted in the page. */
const thirds = (page: Page) => page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement) => {
  const { width, height } = c, d = c.getContext('2d')!.getImageData(0, 0, width, height).data, n = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 30) + Math.abs(d[i + 1] - 30) + Math.abs(d[i + 2] - 30) > 60) n[Math.min(2, Math.floor((Math.floor(i / 4 / width) / height) * 3))]++;
  return n;
});
/** Rows (first, last) that hold white fill pixels. */
const whiteRows = (page: Page) => page.getByTestId(PREVIEW).evaluate((c: HTMLCanvasElement) => {
  const { width, height } = c, d = c.getContext('2d')!.getImageData(0, 0, width, height).data;
  let first = -1, last = -1;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) { const y = Math.floor(i / 4 / width); if (first < 0) first = y; last = y; }
  return { first, last, height };
});
async function save(page: Page) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()]);
  return { bytes: fs.readFileSync((await dl.path())!), name: dl.suggestedFilename() };
}

test('AC-1: top and bottom text land at the top and bottom edges, nothing in the middle; no text leaves the picture untouched', async ({ page }) => {
  await open(page);
  expect((await thirds(page)).reduce((a, b) => a + b, 0)).toBe(0);
  await page.getByTestId('meme-top').fill('TOP');
  await page.getByTestId('meme-bottom').fill('BOTTOM');
  await expect.poll(async () => { const t = await thirds(page); return t[0] > 200 && t[2] > 200 && t[1] === 0; }).toBe(true);
});

test('AC-3: a bigger size grows the text and keeps it inside the picture; a colour change changes the fill', async ({ page }) => {
  await open(page);
  await page.getByTestId('meme-top').fill('HELLO');
  await expect.poll(async () => (await whiteRows(page)).first).toBeGreaterThan(0);
  const small = await whiteRows(page);
  await page.getByTestId('meme-size').fill('20');
  await expect.poll(async () => { const r = await whiteRows(page); return r.last - r.first; }).toBeGreaterThan(small.last - small.first);
  const big = await whiteRows(page);
  expect(big.first).toBeGreaterThanOrEqual(0);
  expect(big.last).toBeLessThan(big.height / 2);
  await page.getByTestId('meme-fill').selectOption('#ef4444');
  await expect.poll(async () => (await whiteRows(page)).first).toBe(-1); // no white left: the fill is red now
});

test('AC-4: a 1000x800 picture downloads as a valid 1000x800 PNG, and as a JPG', async ({ page }) => {
  await open(page);
  await page.getByTestId('meme-top').fill('HI');
  await page.getByTestId('format-png').click();
  const png = await save(page);
  expect(isPng(png.bytes)).toBe(true);
  expect(png.name).toBe('pic-meme.png');
  const m = await sharp(png.bytes).metadata();
  expect([m.width, m.height]).toEqual([1000, 800]);
  await page.getByTestId('format-jpg').click();
  const jpg = await save(page);
  expect(isJpeg(jpg.bytes)).toBe(true);
  expect(jpg.name).toBe('pic-meme.jpg');
});

test('AC-5: loading, typing and downloading make no network request', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  const before = net.nonGet.length;
  await open(page);
  await page.getByTestId('meme-bottom').fill('NO UPLOAD');
  await save(page);
  expect(net.external).toEqual([]);
  expect(net.nonGet.slice(before)).toEqual([]);
});

test('AC-7: a non-image file shows the message and draws nothing', async ({ page }) => {
  await page.getByTestId('file').setInputFiles(file('notes.txt', Buffer.from('hello there, not a picture'), 'text/plain'));
  await expect(page.getByTestId('error')).toHaveText('That file is not an image.');
  await expect(page.getByTestId(PREVIEW)).toHaveCount(0);
});

test('text that cannot fit even at the smallest size is cut off with a hint to shorten it', async ({ page }) => {
  await open(page, file('small.png', makePng(120, 80, () => DARK)), 120);
  await page.getByTestId('meme-top').fill('WORD '.repeat(150));
  await expect(page.getByTestId('meme-note')).toContainText('Shorten it');
});

test('AC-8: the page links to the image resizer on the home page (inside a collapsed section, so opened first) @chromium-only', async ({ page }) => {
  await page.getByText('Files and size').click();
  await expect(page.getByRole('link', { name: 'image resizer on the home page' })).toHaveAttribute('href', '/');
});
