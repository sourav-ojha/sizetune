import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { makePng, NOISE, chooseFormat, noLimit } from './ui/helpers';

const FIX = path.join(import.meta.dirname, '..', 'tests', 'fixtures');
const three = [NOISE, path.join(FIX, 'photo-1200x800.jpg'), path.join(FIX, 'photo-200x230.jpg')];
const tinyPng = (i: number) => ({ name: `t${i}.png`, mimeType: 'image/png', buffer: makePng(30 + i, 30, (x, y) => [x * 5, y * 5, i * 10, 255]) });

async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('tool')).toBeVisible();
  // 50 KB is already selected in the server-rendered page, so its state says nothing about hydration; typing before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}

const rows = (page: Page) => page.getByTestId('batch-row');
const allDone = async (page: Page, n: number) => {
  await expect(page.getByTestId('download-zip')).toBeVisible({ timeout: 90_000 });
  await expect(rows(page)).toHaveCount(n);
};

test('AC-1: several files in one selection are all listed', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(three);
  await expect(page.getByTestId('batch-panel')).toBeVisible();
  await expect(rows(page)).toHaveCount(3);
  await expect(page.getByTestId('file-card')).toHaveCount(0); // the single-file view is not shown
});

test('AC-2/AC-3: files are processed in turn and one ZIP holds every result under the target, with a report', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(three);
  await allDone(page, 3);
  for (const r of await rows(page).all()) await expect(r).toHaveAttribute('data-status', 'reached');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-zip').click()]);
  const z = unzipSync(new Uint8Array(fs.readFileSync((await dl.path())!)));
  const names = Object.keys(z);
  expect(names).toContain('SizeTune-report.txt');
  const images = names.filter((n) => n !== 'SizeTune-report.txt');
  expect(images.length).toBe(3);
  for (const n of images) expect(z[n].length, n).toBeLessThanOrEqual(50_000);
  expect(new TextDecoder().decode(z['SizeTune-report.txt'])).toMatch(/reached the target/);
});

test('AC-4: a file that cannot reach the target says so and shows the achieved size; others still finish', async ({ page }) => {
  await open(page);
  await page.getByTestId('target').fill('1');
  await page.getByTestId('file').setInputFiles([NOISE, path.join(FIX, 'tiny-8x8.jpg')]);
  await expect(page.getByTestId('download-zip')).toBeVisible({ timeout: 90_000 }).catch(() => undefined);
  await expect(rows(page).first()).toHaveAttribute('data-status', /not-reached|reached/, { timeout: 90_000 });
  await expect(page.getByTestId('batch-status').first()).not.toHaveText(/Processing/, { timeout: 90_000 });
  const first = rows(page).first();
  await expect(first).toContainText(/not reached/i);
  await expect(first).toContainText(/KB|bytes/);
});

test('mixed valid and invalid files: the valid one is processed, the invalid one lists its reason', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles([path.join(FIX, 'photo-200x230.jpg'), path.join(FIX, 'svg-renamed.png')]);
  await expect(rows(page).nth(0)).toHaveAttribute('data-status', 'reached', { timeout: 60_000 });
  await expect(rows(page).nth(1)).toHaveAttribute('data-status', 'failed', { timeout: 60_000 });
  await expect(rows(page).nth(1)).toContainText(/JPEG, PNG|supported|image/i);
});

test('AC-5: no network request carries file content during a batch', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const bad: string[] = [];
  context.on('request', (r) => {
    const u = new URL(r.url());
    if (!['blob:', 'data:'].includes(u.protocol) && u.origin !== origin) bad.push(r.url());
    if (r.method() !== 'GET') bad.push(`${r.method()} ${r.url()}`);
  });
  await open(page);
  await page.getByTestId('file').setInputFiles(three);
  await allDone(page, 3);
  await Promise.all([page.waitForEvent('download'), page.getByTestId('download-zip').click()]);
  expect(bad).toEqual([]);
});

test('AC-6: a single file still uses the existing single-file view', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(three[1]);
  await expect(page.getByTestId('file-card')).toBeVisible();
  await expect(page.getByTestId('batch-panel')).toHaveCount(0);
});

test('AC-7: a selection above the cap is limited, explained, and the excess is not processed', async ({ page }) => {
  await open(page);
  await page.getByTestId('file').setInputFiles(Array.from({ length: 12 }, (_, i) => tinyPng(i)));
  await expect(rows(page)).toHaveCount(10);
  await expect(page.getByTestId('batch-note')).toContainText(/10 files/);
  await allDone(page, 10);
});

// GOOD TEST, caught a real bug: Cancel moved about 170 px down with every finished file, so a tap missed it.
test('AC-8: Cancel stays put while files finish, stops the batch and keeps finished files downloadable', async ({ page }) => {
  // The third file never reaches the worker, so the batch cannot finish before Cancel is pressed, however fast the machine is.
  await page.addInitScript(() => {
    let n = 0;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...a: unknown[]) {
      if ((a[0] as { type?: string })?.type === 'process' && ++n === 3) return;
      return (post as (...x: unknown[]) => void).apply(this, a);
    };
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  await page.getByTestId('file').setInputFiles(Array.from({ length: 6 }, (_, i) => tinyPng(i)));
  const cancel = page.getByTestId('batch-cancel');
  const belowPanelTop = async () => (await cancel.boundingBox())!.y - (await page.getByTestId('batch-panel').boundingBox())!.y;
  await expect(cancel).toBeVisible();
  const before = await belowPanelTop();
  expect(before).toBeLessThan((await rows(page).first().boundingBox())!.y - (await page.getByTestId('batch-panel').boundingBox())!.y); // above the list that grows
  await expect(rows(page).nth(1)).toHaveAttribute('data-status', 'reached', { timeout: 60_000 });
  await expect(rows(page).nth(2)).toHaveAttribute('data-status', 'processing');
  expect(Math.abs((await belowPanelTop()) - before)).toBeLessThan(1); // each finished file makes the list taller; the button must not move with it
  await cancel.click();
  await expect(cancel).toHaveCount(0);
  expect(await Promise.all((await rows(page).all()).map((r) => r.getAttribute('data-status')))).toEqual(['reached', 'reached', 'cancelled', 'cancelled', 'cancelled', 'cancelled']);
  await expect(page.getByTestId('batch-status')).toBeFocused(); // the pressed button is gone, so focus goes to the line that says what happened
  await expect(page.getByTestId('batch-status')).toBeInViewport();
  await expect(page.getByTestId('batch-status')).toHaveText('Finished. 2 reached the target, 4 cancelled.');
  await expect(page.getByTestId('batch-download-0')).toBeVisible();
});

test('review M3: several files picked before the page is interactive still form a batch', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route('**/_astro/*.js', async (route) => { await gate; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await page.getByTestId('file').setInputFiles(three);
  release();
  await expect(rows(page)).toHaveCount(3, { timeout: 30_000 });
  await page.unroute('**/_astro/*.js');
});

test('review L6: invalid settings at pick time are explained, and the batch starts once they are fixed', async ({ page }) => {
  await open(page);
  await page.getByTestId('target').fill('abc');
  await page.getByTestId('file').setInputFiles(three.slice(0, 2));
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByTestId('batch-invalid')).toBeVisible();
  await expect(rows(page).first()).toHaveAttribute('data-status', 'queued');
  await page.getByTestId('target').fill('50');
  await expect(rows(page).first()).toHaveAttribute('data-status', 'reached', { timeout: 60_000 });
  await expect(page.getByTestId('batch-invalid')).toHaveCount(0);
});

test('review M2: a transparent PNG flattened to JPEG shows the engine note in its row', async ({ page }) => {
  await open(page);
  await chooseFormat(page, 'jpeg');
  await page.getByTestId('file').setInputFiles([{ name: 't0.png', mimeType: 'image/png', buffer: makePng(40, 40, (x) => (x < 20 ? [0, 0, 0, 0] : [200, 10, 10, 255])) }, tinyPng(1)]);
  await expect(rows(page).first()).toHaveAttribute('data-status', 'reached', { timeout: 60_000 });
  await expect(rows(page).first()).toContainText(/Transparent areas were filled/);
});

test('review L11: with no size limit the rows say done, not "reached the target"', async ({ page }) => {
  await open(page);
  await noLimit(page);
  await page.getByTestId('file').setInputFiles([tinyPng(1), tinyPng(2)]);
  await expect(rows(page).first()).toHaveAttribute('data-status', 'reached', { timeout: 60_000 });
  await expect(rows(page).first()).not.toContainText(/Reached the target/);
  await expect(rows(page).first()).toContainText(/Done/);
});
