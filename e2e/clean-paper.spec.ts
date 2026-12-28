import { readFileSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { downloaded, file, makePng, openTool, pick, resize, signaturePng } from './ui/helpers';
import { shadedSheet } from '../tests/helpers/sheet';

const W = 700, H = 300;
const INK = { x0: 150, x1: 560, y: 150, amp: 30, thick: 6 };
const shaded = () => {
  const { rgba } = shadedSheet(W, H, 40, [{ ...INK, rgb: [35, 50, 140] }]);
  return file('grey.png', makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; }));
};
const corner = (page: Page, buf: Buffer) => page.evaluate(async (b64) => {
  const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
  const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d')!;
  x.drawImage(bmp, 0, 0);
  return x.getImageData(bmp.width - 4, bmp.height - 4, 1, 1).data[0];
}, buf.toString('base64'));

for (const url of ['/resize-signature/', '/resize-signature-to-10kb/']) {
  test(`${url}: Make paper white is off at first, shows before and after, and can be switched off (077 AC-4, AC-5)`, async ({ page }) => {
    await openTool(page, url);
    await pick(page, shaded());
    await page.getByTestId('auto-trim').click();
    await expect(page.getByTestId('trim-status')).toContainText('Cropped to the ink');
    expect(Number(await page.getByTestId('crop-width').inputValue())).toBeLessThan(W * 0.75);
    const box = page.getByTestId('clean-paper');
    await expect(box).not.toBeChecked();
    await resize(page);
    expect(await corner(page, (await downloaded(page)).buf)).toBeLessThan(190); // still grey: nothing is cleaned unless asked

    await box.check();
    await expect(page.getByTestId('result')).toHaveCount(0);
    const preview = page.getByTestId('clean-paper-preview');
    await expect(preview.getByTestId('compare-before')).toBeVisible();
    await expect(preview.getByTestId('compare-after')).toBeVisible();
    await resize(page);
    expect(await corner(page, (await downloaded(page)).buf)).toBeGreaterThanOrEqual(245);
    await expect(page.getByTestId('result-notes')).toContainText('paper was made white');

    await box.uncheck();
    await expect(preview).toHaveCount(0);
    await resize(page);
    expect(await corner(page, (await downloaded(page)).buf)).toBeLessThan(190);
  });
}

test('blank paper: Auto-trim does not claim success; transparent picture: the switch is not offered (077 AC-7)', async ({ page }) => {
  await openTool(page, '/resize-signature/');
  const { rgba } = shadedSheet(W, H, 40, []);
  await pick(page, file('blank.png', makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; })));
  await page.getByTestId('auto-trim').click();
  await expect(page.getByTestId('trim-status')).toContainText('No signature was found');
  await pick(page, file('clear.png', signaturePng(true)));
  await expect(page.getByTestId('file-info')).toContainText('clear.png');
  await expect(page.getByTestId('clean-paper')).toBeDisabled();
});

test('the signature maker does not show the switch', async ({ page }) => {
  await page.goto('/signature-maker/');
  await expect(page.getByTestId('clean-paper')).toHaveCount(0);
});

test('photo effects clear an evenly grey sheet and keep the strokes, as the signature pages describe (074 AC-6)', async ({ page }) => {
  await page.goto('/photo-effects/');
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
  const { rgba } = shadedSheet(W, H, 0, [{ ...INK, rgb: [35, 50, 140] }]);
  await page.getByTestId('slot-photo').getByTestId('file').setInputFiles(file('even.png', makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; })));
  await expect(page.getByTestId('edit-preview')).toBeVisible();
  await page.getByTestId('effect-bw').click();
  await page.getByTestId('threshold').fill('130');
  const seen = () => page.getByTestId('edit-preview').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let black = 0, grey = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i] < 10) black++; else if (d[i] < 245) grey++; }
    return { black, grey, corner: d[0] };
  });
  await expect.poll(async () => (await seen()).corner).toBeGreaterThanOrEqual(245);
  const after = await seen();
  expect(after.grey).toBe(0);
  expect(after.black).toBeGreaterThan((INK.x1 - INK.x0) * 3); // the stroke is still there along its whole length
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-jpg').click()]);
  await openTool(page, '/resize-signature/');
  await page.getByTestId('file').setInputFiles(await saved.path().then((p) => ({ name: 'cleaned.jpg', mimeType: 'image/jpeg', buffer: readFileSync(p) })));
  await page.getByTestId('auto-trim').click();
  await expect(page.getByTestId('trim-status')).toContainText('Cropped to the ink');
  await resize(page);
  expect(await corner(page, (await downloaded(page)).buf)).toBeGreaterThanOrEqual(245);
});

const RED: [number, number, number] = [170, 30, 30], BLUE: [number, number, number] = [30, 40, 160];
/** Sheets of one size: only the colour and the place of the ink tell them apart. */
const inked = (name: string, rgb: [number, number, number], y: number, w = W, h = H) => {
  const { rgba } = shadedSheet(w, h, 40, [{ ...INK, y, rgb }]);
  return file(name, makePng(w, h, (px, py) => { const o = (py * w + px) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; }));
};
/**
 * Makes every picture on the page draw as nothing, as WebKit now and then does just after a pick, so that a before and after view made
 * from one is blank in every browser and on every run. Also keeps what is behind each object URL and counts the reads of a file.
 */
const watchPictures = (page: Page) => page.addInitScript(() => {
  const draw = CanvasRenderingContext2D.prototype.drawImage as (...a: unknown[]) => void;
  CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) { if (!(a[0] instanceof HTMLImageElement)) draw.apply(this, a); } as typeof CanvasRenderingContext2D.prototype.drawImage;
  const blobs = new Map<string, Blob>(), reads: number[] = [];
  const make = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL), decode = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>;
  URL.createObjectURL = (b) => { const u = make(b); blobs.set(u, b as Blob); return u; };
  URL.revokeObjectURL = (u) => { blobs.delete(u); revoke(u); };
  Object.assign(window, { blobs, reads, createImageBitmap: async (...a: unknown[]) => { const bmp = await decode(...a); reads.push(bmp.width * bmp.height); return bmp; } });
});
type Watched = { blobs: Map<string, Blob>; reads: number[] };
/** What is in the before or after picture: pixels of reddish and bluish ink, and the share of plain white ones. */
const shown = (scope: Locator, side: 'before' | 'after') => scope.getByTestId(`compare-${side}`).evaluate(async (img: HTMLImageElement) => {
  const bmp = await createImageBitmap((window as unknown as Watched).blobs.get(img.src)!);
  const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d')!;
  x.drawImage(bmp, 0, 0);
  const d = x.getImageData(0, 0, bmp.width, bmp.height).data;
  let red = 0, blue = 0, white = 0, solid = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 255) solid++;
    if (d[i] - d[i + 2] > 50) red++; else if (d[i + 2] - d[i] > 50) blue++; else if (d[i] >= 245 && d[i + 3] === 255) white++;
  }
  const n = d.length / 4;
  return { red, blue, white: white / n, solid: solid / n, width: bmp.width };
});

for (const [url, step] of [['/resize-signature/', 'tool'], ['/resize-signature-to-10kb/', 'tool'], ['/resize-thumb-impression/', 'tool'], ['/upsc-photo-signature-resizer/', 'step-signature']] as const) {
  test(`${url}: before and after are made from the chosen file, also for a second one`, async ({ page }) => {
    await watchPictures(page);
    await page.goto(url);
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const tool = page.getByTestId(step), preview = tool.getByTestId('clean-paper-preview');
    for (const [name, rgb, y] of [['red.png', RED, 90], ['blue.png', BLUE, 210]] as const) {
      await tool.getByTestId('file').setInputFiles(inked(name, rgb, y));
      await expect(tool.getByTestId('crop-section')).toContainText(name);
      await expect(tool.getByTestId('clean-paper')).not.toBeChecked(); // a new picture starts with the switch off
      await expect(preview).toHaveCount(0);
      await tool.getByTestId('clean-paper').check();
      await expect(preview).toBeVisible();
      const [mine, other] = rgb === RED ? ['red', 'blue'] as const : ['blue', 'red'] as const;
      const before = await shown(preview, 'before'), after = await shown(preview, 'after');
      for (const side of [before, after]) {
        expect(side.solid, JSON.stringify(side)).toBe(1);
        expect(side[mine], JSON.stringify(side)).toBeGreaterThan(1000);
        expect(side[other], JSON.stringify(side)).toBe(0);
      }
      expect(before.white).toBeLessThan(0.05); // grey paper
      expect(after.white).toBeGreaterThan(0.7);
    }
  });
}

test('the before and after view reads a large file once, reduced, however often the crop moves, and frees the old pictures', async ({ page }) => {
  await watchPictures(page);
  await openTool(page, '/resize-signature/');
  await pick(page, inked('large.png', BLUE, 210, 2000, 1500));
  const reads = () => page.evaluate(() => (window as unknown as Watched).reads.slice());
  const urls = () => page.evaluate(() => (window as unknown as Watched).blobs.size);
  const readsBefore = (await reads()).length, urlsBefore = await urls();
  const preview = page.getByTestId('clean-paper-preview'), before = preview.getByTestId('compare-before');
  await page.getByTestId('clean-paper').check();
  await expect(preview).toBeVisible();
  for (const width of [1500, 1000, 800]) {
    const src = await before.getAttribute('src');
    await page.getByTestId('crop-width').fill(String(width));
    await expect(before).not.toHaveAttribute('src', src!);
  }
  const mine = (await reads()).slice(readsBefore);
  expect(mine).toHaveLength(1);
  expect(mine[0]).toBeLessThanOrEqual(1_510_000);
  await expect.poll(urls).toBe(urlsBefore + 2);
  const last = await shown(preview, 'before');
  expect(last.blue).toBeGreaterThan(500);
  expect(last.width).toBe(480); // 800 x 1500 pixels, shown with its longer side at 900
  await page.getByTestId('clean-paper').uncheck();
  await expect.poll(urls).toBe(urlsBefore);
});

test('when the file cannot be read for the before and after view, the page says so, and a second try works', async ({ page }) => {
  await openTool(page, '/resize-signature/');
  await pick(page, shaded());
  await page.evaluate(() => { const real = window.createImageBitmap; window.createImageBitmap = (() => { window.createImageBitmap = real; return Promise.reject(new Error('no memory')); }) as typeof real; });
  const box = page.getByTestId('clean-paper');
  await box.click();
  await expect(page.getByTestId('clean-paper-failed')).toBeVisible();
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(page.getByTestId('clean-paper-preview')).toBeVisible();
  await expect(page.getByTestId('clean-paper-failed')).toHaveCount(0);
});
