import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { NOISE, writeBigPng, file, isJpeg, makePng, watchNetwork } from './ui/helpers';
import { format, runAxe, unexpected } from './ui/axe-helper';
import { shadedSheet, type Stroke } from '../tests/helpers/sheet';

const URL = '/upsc-photo-signature-resizer/';
const W = 900, H = 1100;
const row = (y: number): Stroke => ({ x0: 180, x1: 720, y, amp: 40, thick: 7, rgb: [20, 20, 25] });
/** A phone photo of a sheet: grey paper, 35 percent darker on the right. */
const sheetPng = (rows: number[], name = 'sheet.png') => {
  const { rgba } = shadedSheet(W, H, 35, rows.map(row));
  return file(name, makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; }));
};

async function open(page: Page) {
  await page.goto(URL);
  const photo = page.getByTestId('step-photo'), signature = page.getByTestId('step-signature');
  // Server-rendered, so visible before the island hydrates; typing before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
  return { photo, signature };
}
async function save(page: Page, step: Locator, id: string) {
  const [dl] = await Promise.all([page.waitForEvent('download'), step.getByTestId(id).click()]);
  const buf = fs.readFileSync(await dl.path());
  /** Dark strokes crossed when walking down the middle of the picture, and the brightness of its four corners. */
  const seen = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d')!;
    x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, bmp.width, bmp.height).data, at = (px: number, py: number) => d[(py * bmp.width + px) * 4];
    const most = Math.max(...[0.4, 0.45, 0.5, 0.55, 0.6].map((f) => {
      let n = 0, dark = false;
      for (let y = 0; y < bmp.height; y++) { const v = at(Math.round(bmp.width * f), y) < 128; if (v && !dark) n++; dark = v; }
      return n;
    }));
    return { w: bmp.width, h: bmp.height, strokes: most, corners: [at(2, 2), at(bmp.width - 3, 2), at(2, bmp.height - 3), at(bmp.width - 3, bmp.height - 3)] };
  }, buf.toString('base64'));
  return { name: dl.suggestedFilename(), buf, n: buf.length, ...seen };
}
const boxOf = async (step: Locator) => {
  const m = (await step.getByTestId('crop-box').getAttribute('aria-label'))!.match(/left (\d+), top (\d+), (\d+) by (\d+)/)!;
  return { x: +m[1], y: +m[2], w: +m[3], h: +m[4] };
};
/** The box holds the strokes of these rows, with a margin but not much more. */
async function expectAround(step: Locator, rows: number[]) {
  const b = await boxOf(step), top = Math.min(...rows) - 44, bottom = Math.max(...rows) + 44;
  const near = (edge: number, ink: number) => { expect(edge, JSON.stringify(b)).toBeGreaterThanOrEqual(ink - 4); expect(edge, JSON.stringify(b)).toBeLessThanOrEqual(ink + 70); };
  near(-b.x, -180); near(-b.y, -top); near(b.x + b.w, 720); near(b.y + b.h, bottom);
}
const statusOf = (step: Locator, rule: string) => step.locator(`[data-rule=${rule}]`);

test('photo and three signatures become two files inside the limits, and nothing is sent (AC-1, AC-2, AC-3, AC-5, AC-8)', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  const { photo, signature } = await open(page);

  await photo.getByTestId('file').setInputFiles(NOISE);
  await expect(photo.getByTestId('face-guide')).toBeVisible();
  await photo.getByTestId('prepare').click();
  await expect(photo.getByTestId('result')).toHaveAttribute('data-status', 'ok', { timeout: 60_000 });
  const p = await save(page, photo, 'download');
  expect(p.name).toBe('photo.jpg');
  expect(isJpeg(p.buf)).toBe(true);
  expect(p.n).toBeGreaterThanOrEqual(20 * 1024);
  expect(p.n).toBeLessThanOrEqual(200_000);

  await signature.getByTestId('file').setInputFiles(sheetPng([300, 550, 800]));
  await expect(signature.getByTestId('trim-status')).toContainText('set around the ink');
  await signature.getByTestId('clean-paper').check();
  await expect(signature.getByTestId('clean-paper-preview')).toBeVisible();
  await signature.getByTestId('prepare').click();
  await expect(signature.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  const ok = (await signature.getByTestId('result').getAttribute('data-status')) === 'ok';
  const s = await save(page, signature, ok ? 'download' : 'download-anyway');
  expect(s.name).toBe('signature.jpg');
  for (const side of [s.w, s.h]) { expect(side).toBeGreaterThanOrEqual(350); expect(side).toBeLessThanOrEqual(500); }
  expect(s.strokes).toBe(3);
  for (const c of s.corners) expect(c).toBeGreaterThanOrEqual(245);
  await expect(statusOf(signature, 'size')).toHaveAttribute('data-status', s.n >= 20 * 1024 && s.n <= 100_000 ? 'pass' : 'fail');
  await expect(statusOf(signature, 'pixels')).toHaveAttribute('data-status', 'pass');
  for (const l of await signature.locator('[data-rule^=look-]').all()) await expect(l).toHaveAttribute('data-status', 'check');
  await expect(photo.getByTestId('result')).toBeVisible(); // the steps do not disturb each other
  expect(net).toEqual({ external: [], nonGet: [] });
});

test('one signature stays one signature (AC-4)', async ({ page }) => {
  const { signature } = await open(page);
  await signature.getByTestId('file').setInputFiles(sheetPng([500]));
  await expect(signature.getByTestId('trim-status')).toContainText('set around the ink');
  await signature.getByTestId('prepare').click();
  await expect(signature.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  const id = (await signature.getByTestId('download').count()) ? 'download' : 'download-anyway';
  expect((await save(page, signature, id)).strokes).toBe(1);
});

// Same pixel size on purpose: only the ink tells the two sheets apart.
const HIGH = [200, 350], LOW = [750, 950];

// GOOD TEST, caught a real bug: Prepare was enabled while the crop box was still the whole picture.
test('a second sheet gets its own box, and Prepare waits for it', async ({ page }) => {
  const { signature } = await open(page);
  for (const [name, rows] of [['first.png', HIGH], ['second.png', LOW], ['third.png', HIGH]] as const) {
    await signature.getByTestId('file').setInputFiles(sheetPng([...rows], name));
    await expect(signature.getByTestId('crop-section')).toContainText(name);
    await expect(signature.getByTestId('prepare')).toBeEnabled(); // from here on the box must be the one of this sheet
    await expectAround(signature, [...rows]);
    await expect(signature.getByTestId('trim-status')).toContainText('set around the ink');
  }
});

// GOOD TEST, caught a real bug: a late answer about an old sheet overwrote the box.
test('a late answer about an earlier sheet, or after the box was set by hand, is ignored', async ({ page }) => {
  // Holds back the reduced read of the file (longest side 800) that looks for the ink, until the test lets it go.
  await page.addInitScript(() => {
    const real = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>;
    const held: Array<() => void> = [];
    Object.assign(window, {
      held,
      createImageBitmap: async (...a: unknown[]) => {
        const bmp = await real(...a);
        if ((a[1] as ImageBitmapOptions | undefined)?.resizeHeight === 800) await new Promise<void>((go) => held.push(go));
        return bmp;
      },
    });
  });
  const { signature } = await open(page);
  const prepare = signature.getByTestId('prepare');
  const held = (n: number) => page.waitForFunction((k) => (window as unknown as { held: unknown[] }).held.length === k, n);
  const release = (i: number) => page.evaluate(async (k) => {
    (window as unknown as { held: Array<() => void> }).held[k]();
    await new Promise((r) => setTimeout(r, 200)); // time for the page to use the answer, if it wrongly did
  }, i);

  await signature.getByTestId('file').setInputFiles(sheetPng(HIGH, 'first.png'));
  await held(1);
  await expect(prepare).toBeDisabled();
  await signature.getByTestId('file').setInputFiles(sheetPng(LOW, 'second.png'));
  await held(2);
  await release(0);
  await expect(prepare).toBeDisabled(); // the answer about the first sheet does not count for the second
  expect(await boxOf(signature)).toEqual({ x: 0, y: 0, w: W, h: H });
  await release(1);
  await expect(prepare).toBeEnabled();
  await expectAround(signature, LOW);

  await signature.getByTestId('auto-trim').click();
  await held(3);
  await expect(prepare).toBeDisabled();
  await signature.getByTestId('crop-reset').click();
  await expect(prepare).toBeEnabled(); // the visitor has decided
  await release(2);
  expect(await boxOf(signature)).toEqual({ x: 0, y: 0, w: W, h: H });
  await expect(signature.getByTestId('trim-status')).toBeEmpty();
});

test('edited limits are used and shown; a wrong pair is explained; changing one clears the result (AC-6)', async ({ page }) => {
  const { photo } = await open(page);
  await photo.getByTestId('file').setInputFiles(NOISE);
  await photo.getByTestId('maxKb').fill('10');
  await expect(photo.getByRole('alert')).toContainText('larger than the minimum');
  await expect(photo.getByTestId('prepare')).toBeDisabled();
  await photo.getByTestId('maxKb').fill('300');
  await photo.getByTestId('minKb').fill('210');
  await photo.getByTestId('prepare').click();
  await expect(photo.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  await expect(statusOf(photo, 'size')).toContainText('210 to 300 KB');
  const f = await save(page, photo, 'download');
  expect(f.n).toBeGreaterThan(210 * 1024);
  await photo.getByTestId('maxKb').fill('250');
  await expect(photo.getByTestId('result')).toHaveCount(0);
});

test('a picture too large to preview is used whole, as the page says', async ({ page }) => {
  const { photo } = await open(page);
  const big = await writeBigPng(8000, 6000);
  try {
    await photo.getByTestId('file').setInputFiles(big);
    await expect(photo).toContainText('The whole picture will be used');
    await photo.getByTestId('minKb').fill('1');
    await photo.getByTestId('prepare').click();
    await expect(photo.getByTestId('result')).toBeVisible({ timeout: 60_000 });
    const f = await save(page, photo, 'download');
    expect(f.w / f.h).toBeCloseTo(4 / 3, 1);
  } finally { fs.rmSync(big, { force: true }); }
});

test('focus: a finished step leaves the other step alone, and takes focus only when nothing else has it', async ({ page }) => {
  const { photo, signature } = await open(page);
  await photo.getByTestId('file').setInputFiles(NOISE);
  await photo.getByTestId('prepare').click();
  await signature.getByTestId('minKb').focus();
  await expect(photo.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  await expect(signature.getByTestId('minKb')).toBeFocused();
  await photo.getByTestId('maxKb').fill('150');
  await photo.getByTestId('prepare').click();
  await expect(photo.getByRole('heading', { name: /photo.jpg/ })).toBeFocused({ timeout: 60_000 });
});

for (const width of [1280, 375]) {
  // GOOD TEST, caught a real bug: the page crashed Firefox whenever its accessibility tree was read.
  test(`with both results shown at ${width} px: no axe finding, no sideways scroll (NFR-3)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const { photo, signature } = await open(page);
    await photo.getByTestId('file').setInputFiles(NOISE);
    await photo.getByTestId('prepare').click();
    await expect(photo.getByTestId('result')).toBeVisible({ timeout: 60_000 });
    await signature.getByTestId('file').setInputFiles(sheetPng([300, 550, 800]));
    await signature.getByTestId('clean-paper').check();
    await expect(signature.getByTestId('clean-paper-preview')).toBeVisible();
    await signature.getByTestId('prepare').click();
    await expect(signature.getByTestId('result')).toBeVisible({ timeout: 60_000 });
    const bad = unexpected(await runAxe(page));
    expect(bad, format(bad)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/upsc-${width}.png`, fullPage: true });
  });
}
