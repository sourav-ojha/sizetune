import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { exifRotatedJpeg, file, flatPng, isJpeg, makePng, watchNetwork } from './ui/helpers';
import { format, runAxe, unexpected } from './ui/axe-helper';
import { printPixel, type PrintOpts } from '../tests/helpers/thumb';
import { readDpi } from '../src/components/tool/dpi';

const URL = '/resize-thumb-impression/';
const print = (w: number, h: number, o: PrintOpts) => file('print.png', makePng(w, h, printPixel(w, h, o)));
const PHOTO = { cx: 780, cy: 560, rx: 210, ry: 280, dropPct: 25 };
let photo: ReturnType<typeof file>;
test.beforeAll(() => { photo = print(1200, 1600, PHOTO); });

async function open(page: Page) {
  await page.goto(URL);
  // Server-rendered, so visible before the island hydrates; typing before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}
async function choose(page: Page, f: ReturnType<typeof file> = photo) {
  await page.getByTestId('file').setInputFiles(f);
  await expect(page.getByTestId('trim-status')).toContainText('set around the ink');
}
const box = async (page: Page) => {
  const m = (await page.getByTestId('crop-box').getAttribute('aria-label'))!.match(/left (\d+), top (\d+), (\d+) by (\d+)/)!;
  return { x: +m[1], y: +m[2], w: +m[3], h: +m[4] };
};
async function make(page: Page) {
  await page.getByTestId('prepare').click();
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
}
async function save(page: Page, id = 'download') {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(id).click()]);
  const buf = fs.readFileSync(await dl.path());
  /** Brightness of the four corners, the bounds of everything dark, and how often the middle row changes between light and dark. */
  const seen = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d')!;
    x.drawImage(bmp, 0, 0);
    const { width: w, height: h } = bmp, d = x.getImageData(0, 0, w, h).data, at = (px: number, py: number) => d[(py * w + px) * 4];
    let l = w, r = -1, t = h, b = -1, turns = 0, dark = false;
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (at(px, py) < 130) { l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
    for (let px = 0; px < w; px++) { const v = at(px, h >> 1) < 150; if (v !== dark) turns++; dark = v; }
    let gl = w, gr = -1, gt = h, gb = -1; // the green channel shows a red block as dark
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (d[(py * w + px) * 4 + 1] < 130) { gl = Math.min(gl, px); gr = Math.max(gr, px); gt = Math.min(gt, py); gb = Math.max(gb, py); }
    return { wide: gr - gl > 2 * (gb - gt), w, h, corners: [at(1, 1), at(w - 2, 1), at(1, h - 2), at(w - 2, h - 2)], ink: { w: r - l + 1, h: b - t + 1 }, turns };
  }, buf.toString('base64'));
  return { name: dl.suggestedFilename(), buf, n: buf.length, ...seen };
}

test('opens with the starting numbers and the note about the form (AC-5, AC-10) @chromium-only', async ({ page }) => {
  await open(page);
  for (const [id, v] of [['width', '240'], ['height', '240'], ['minKb', '20'], ['maxKb', '50']]) await expect(page.getByTestId(id)).toHaveValue(v);
  await expect(page.getByTestId('check-notice')).toBeVisible();
  await expect(page.getByTestId('prepare')).toBeDisabled();
});

test('a photo becomes a square 240 px JPG of 20 to 50 KB at 200 DPI, with white paper off and on (AC-1, AC-4, AC-7, AC-8)', async ({ page }) => {
  await open(page);
  await choose(page);
  const b = await box(page);
  expect(b.w).toBe(b.h);
  expect(b.w).toBeLessThan(1200);
  expect(b.x).toBeLessThanOrEqual(PHOTO.cx - PHOTO.rx + 4);
  expect(b.x + b.w).toBeGreaterThanOrEqual(PHOTO.cx + PHOTO.rx - 4);
  expect(b.y).toBeLessThanOrEqual(PHOTO.cy - PHOTO.ry + 4);
  expect(b.y + b.h).toBeGreaterThanOrEqual(PHOTO.cy + PHOTO.ry - 4);
  for (const white of [false, true]) {
    await page.getByTestId('clean-paper').setChecked(white);
    if (white) await expect(page.getByTestId('clean-paper-preview')).toBeVisible();
    await make(page);
    await expect(page.getByTestId('result')).toHaveAttribute('data-status', 'ok');
    for (const id of ['pixels', 'size']) await expect(page.locator(`[data-rule=${id}]`)).toContainText('Pass');
    const f = await save(page);
    expect(f.name).toBe('thumb-impression.jpg');
    expect(isJpeg(f.buf)).toBe(true);
    expect([f.w, f.h]).toEqual([240, 240]);
    expect(f.n).toBeGreaterThanOrEqual(20 * 1024);
    expect(f.n).toBeLessThanOrEqual(50_000);
    expect(readDpi(new Uint8Array(f.buf), 'image/jpeg')).toBe(200);
    expect(f.turns).toBeGreaterThan(20); // the ridges are still separate lines
    for (const c of f.corners) { if (white) expect(c).toBeGreaterThanOrEqual(245); else expect(c).toBeLessThan(235); }
  }
});

// GOOD TEST, caught a real bug: probably a wrong shape while the tool was built; the fix followed this failure within seconds, without an explanation.
test('a print with no room for a square gets white beside it and keeps its shape (AC-3)', async ({ page }) => {
  await open(page);
  await choose(page, print(600, 1000, { cx: 300, cy: 500, rx: 270, ry: 470 }));
  await expect(page.getByTestId('adds-white')).toBeVisible();
  await make(page);
  const f = await save(page);
  expect([f.w, f.h]).toEqual([240, 240]);
  for (const c of f.corners) expect(c).toBeGreaterThanOrEqual(250);
  const real = await page.evaluate(async (b64) => { // the same measure on the original
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d')!; x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, bmp.width, bmp.height).data; let l = 1e9, r = -1, t = 1e9, b = -1;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 130) { const px = (i / 4) % bmp.width, py = Math.floor(i / 4 / bmp.width); l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
    return (b - t + 1) / (r - l + 1);
  }, print(600, 1000, { cx: 300, cy: 500, rx: 270, ry: 470 }).buffer.toString('base64'));
  expect(Math.abs(f.ink.h / f.ink.w / real - 1)).toBeLessThan(0.02);
});

test('typed sizes are used, a new shape reshapes the box, and wrong numbers are explained (AC-6, EC-5, EC-6)', async ({ page }) => {
  await open(page);
  await choose(page);
  const before = await box(page);
  await page.getByTestId('width').fill('300');
  await page.getByTestId('height').fill('300');
  await page.getByTestId('minKb').fill('10');
  await page.getByTestId('maxKb').fill('100');
  expect(await box(page)).toEqual(before); // typing did not let the box creep
  await make(page);
  const f = await save(page);
  expect([f.w, f.h]).toEqual([300, 300]);
  expect(f.n).toBeGreaterThanOrEqual(10 * 1024);
  expect(f.n).toBeLessThanOrEqual(100_000);
  await page.getByTestId('height').fill('400');
  await expect(page.getByTestId('result')).toHaveCount(0);
  const tall = await box(page);
  expect(tall.w / tall.h).toBeCloseTo(0.75, 2);
  await page.getByTestId('crop-box').focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('Alt+ArrowRight');
  const grown = await box(page);
  expect(grown.w).toBe(tall.w + 40);
  expect(grown.w / grown.h).toBeCloseTo(0.75, 2); // no drift away from the shape of the file
  await make(page);
  const g = await save(page);
  expect([g.w, g.h]).toEqual([300, 400]);
  expect(Math.abs(g.ink.h / g.ink.w - PHOTO.ry / PHOTO.rx)).toBeLessThan(0.04);
  await page.getByTestId('maxKb').fill('5');
  await expect(page.getByRole('alert')).toContainText('larger than the smallest');
  await expect(page.getByTestId('prepare')).toBeDisabled();
});

// GOOD TEST, caught a real bug: the print was searched in the preview, which WebKit drew blank.
test('a size that cannot be reached is a fail with advice, not a ready file (AC-9)', async ({ page }) => {
  await open(page);
  await choose(page);
  await page.getByTestId('maxKb').fill('300');
  await page.getByTestId('minKb').fill('200');
  await make(page);
  await expect(page.locator('[data-rule=size]')).toContainText('Fail');
  await expect(page.getByTestId('too-small-advice')).toContainText('larger width and height, or a lower smallest size');
  await expect(page.getByTestId('download')).toHaveCount(0);
  await expect(page.getByTestId('download-anyway')).toBeVisible();
});

// GOOD TEST, caught a real bug: the same blank preview in WebKit.
test('the box can be moved by keyboard, and the whole job needs no mouse (AC-2, AC-13)', async ({ page }) => {
  await open(page);
  await choose(page);
  const start = await box(page);
  await page.getByTestId('crop-box').focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press('Shift+ArrowLeft');
  const moved = await box(page);
  expect(moved).toEqual({ ...start, x: Math.max(0, start.x - 300) });
  await page.getByTestId('prepare').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /thumb-impression.jpg/ })).toBeFocused({ timeout: 60_000 });
  await expect(page.getByTestId('status')).toContainText('240 × 240');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-testid^=download]')).toBeFocused();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(dl.suggestedFilename()).toBe('thumb-impression.jpg');
  const f = await save(page, (await page.getByTestId('download').count()) ? 'download' : 'download-anyway');
  expect(f.ink.w).toBeLessThan(150); // the box now holds only a part of the print
});

// GOOD TEST, caught a real bug: the same blank preview in WebKit.
test('works offline after the first file, and nothing is sent (AC-11)', async ({ page, context, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  await choose(page);
  await make(page);
  await context.setOffline(true);
  const first = await save(page);
  await choose(page, print(700, 900, { cx: 350, cy: 450, rx: 200, ry: 270 }));
  await expect(page.getByTestId('crop-section')).toContainText('700 × 900');
  await make(page);
  const second = await save(page);
  expect(second.w).toBe(240);
  expect(second.buf.equals(first.buf)).toBe(false);
  await context.setOffline(false);
  expect(net).toEqual({ external: [], nonGet: [] });
});

// GOOD TEST, caught a real bug: after a second pick, Firefox used the print of the previous picture, and Prepare was enabled too early.
test('no print, a turned photo, see-through areas, a tiny picture and a wrong file (EC-1, EC-3, EC-4, EC-7, ER-1)', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(file('blank.png', flatPng(600, 400)));
  await expect(page.getByTestId('trim-status')).toContainText('No print was found');
  expect(await box(page)).toEqual({ x: 100, y: 0, w: 400, h: 400 });
  await page.getByTestId('file').setInputFiles(file('turned.jpg', await exifRotatedJpeg(page), 'image/jpeg'));
  await expect(page.getByTestId('crop-section')).toContainText('1,200 × 400');
  await page.getByTestId('width').fill('300');
  await page.getByTestId('height').fill('100');
  await page.getByTestId('minKb').fill('1');
  await page.getByTestId('crop-reset').click();
  await make(page);
  const turned = await save(page);
  expect(turned.wide).toBe(true); // stored upright, shown and saved lying down
  await page.getByTestId('width').fill('240');
  await page.getByTestId('height').fill('240');
  await page.getByTestId('file').setInputFiles(file('clear.png', makePng(400, 400, (x, y) => (Math.hypot(x - 200, y - 200) < 120 && (x >> 3) % 2 ? [20, 20, 60, 255] : [0, 0, 0, 0]))));
  await expect(page.getByTestId('trim-status')).toContainText('set around the ink');
  const second = await box(page); // placed on this picture, not on the one before it
  expect(second.x).toBeLessThanOrEqual(90);
  expect(second.x + second.w).toBeGreaterThanOrEqual(310);
  await page.getByTestId('minKb').fill('1');
  await make(page);
  for (const c of (await save(page)).corners) expect(c).toBeGreaterThanOrEqual(250);
  await choose(page, print(120, 160, { cx: 60, cy: 80, rx: 40, ry: 55 }));
  await expect(page.getByTestId('enlarged')).toBeVisible();
  await make(page);
  await expect(page.getByTestId('notes')).toContainText('may look blurred');
  await page.getByTestId('file').setInputFiles(file('notes.txt', Buffer.from('hello'), 'text/plain'));
  await expect(page.getByTestId('error')).toContainText('not a JPEG, PNG or WebP');
  await choose(page);
  await make(page); // still usable
});

test('writing beside the print: the box can be pulled in to a square around the print (AC-2, EC-2)', async ({ page }) => {
  await open(page);
  const px = printPixel(1200, 800, { cx: 250, cy: 400, rx: 180, ry: 240 });
  const name = (x: number, y: number) => x > 700 && x < 1160 && y > 380 && y < 420 && (x >> 3) % 2 === 0;
  await choose(page, file('named.png', makePng(1200, 800, (x, y) => (name(x, y) ? [20, 20, 20, 255] : px(x, y)))));
  const wide = await box(page);
  expect(wide.w).toBeGreaterThan(wide.h);
  const editor = page.getByTestId('crop-box');
  await editor.scrollIntoViewIfNeeded();
  const r = (await editor.boundingBox())!;
  await page.mouse.move(r.x + r.width, r.y + r.height); // the corner handle
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.6, r.y + r.height * 0.95, { steps: 5 });
  await page.mouse.up();
  const now = await box(page);
  expect(now.w).toBe(now.h);
  await expect(page.getByTestId('adds-white')).toHaveCount(0);
});

test('out of memory: the page suggests a smaller picture, saves nothing and stays usable (ER-3)', async ({ page }) => {
  await open(page);
  await choose(page);
  await page.evaluate(() => { const real = window.createImageBitmap; window.createImageBitmap = (() => { window.createImageBitmap = real; return Promise.reject(new Error('no memory')); }) as typeof real; });
  await page.getByTestId('prepare').click();
  await expect(page.getByTestId('error')).toContainText('choose a smaller image');
  await expect(page.getByTestId('result')).toHaveCount(0);
  await make(page);
});

// GOOD TEST, caught a real bug: the same blank preview in WebKit.
test('when the paper cannot be cleaned, the original picture is used and the page says so (ER-2)', async ({ page }) => {
  await open(page);
  await choose(page);
  await page.getByTestId('clean-paper').check();
  await expect(page.getByTestId('clean-paper-preview')).toBeVisible();
  await page.evaluate(() => { CanvasRenderingContext2D.prototype.putImageData = () => { throw new Error('no memory'); }; });
  await make(page);
  await expect(page.getByTestId('notes')).toContainText('could not be cleaned');
  expect((await save(page)).w).toBe(240);
});

for (const width of [1280, 320]) {
  test(`result and errors at ${width} px: no axe finding, no sideways scroll (AC-12)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await choose(page);
    await page.getByTestId('clean-paper').check();
    await expect(page.getByTestId('clean-paper-preview')).toBeVisible();
    await make(page);
    const check = async () => {
      const bad = unexpected(await runAxe(page));
      expect(bad, format(bad)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    };
    await check();
    await page.screenshot({ path: `test-results/thumb-${width}.png`, fullPage: true });
    await page.getByTestId('minKb').fill('200');
    await page.getByTestId('maxKb').fill('300');
    await make(page);
    await check();
    await page.getByTestId('width').fill('x');
    await check();
  });
}
