import { test, expect, type Page } from '@playwright/test';
import { ascii, jpegWithTiff, photo, tiffBlock } from '../tests/helpers/exif-fixtures';
import { fixture } from '../tests/helpers/meta-fixtures';
import { watchNetwork } from './ui/helpers';

// FEATURE-048. Reading the formats and hostile files is covered by tests/exif.test.ts; these tests cover the page around it.
const add = (page: Page, panel: string, name: string, buffer: Buffer) => page.getByTestId(panel).getByTestId('file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
const read = (page: Page, name: string, buffer: Buffer) => add(page, 'panel-metadata', name, buffer);

test.beforeEach(async ({ page }) => {
  await page.goto('/exif-viewer/');
  // Server-rendered, so visible before the island hydrates.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

test('AC-2, AC-3, AC-4, AC-7, AC-9: a photo with GPS is read, grouped and copied, and nothing about it leaves the page', async ({ page, baseURL }) => {
  const privacy = page.getByTestId('privacy-line');
  await expect(privacy).toBeInViewport();
  await expect(privacy).toContainText('Nothing is uploaded.');
  await page.waitForLoadState('networkidle');
  const net = watchNetwork(page, baseURL!);
  const sent: string[] = [];
  page.context().on('request', (r) => { if (!r.url().startsWith('blob:')) sent.push(`${new URL(r.url()).pathname}${new URL(r.url()).search}${r.postData() ?? ''}`); });
  await read(page, 'holiday.jpg', await photo('jpeg', { gps: true }));
  await expect(page.getByTestId('location')).toContainText('GPS location found: 51.5, -0.125');
  await expect(page.getByTestId('location').getByRole('link')).toHaveAttribute('href', '/remove-exif-data/');
  const camera = page.getByTestId('group-camera');
  await expect(camera).toContainText('TestCam');
  await expect(camera).toContainText('T-1000');
  await expect(camera.getByText('Make', { exact: true })).toBeVisible(); // the raw tag name
  await expect(page.getByTestId('group-date')).toContainText('2024-05-01 10:20:30');
  await expect(page.getByTestId('group-capture')).toContainText('1/125 s');
  await expect(page.getByTestId('group-location')).toContainText('GPSLatitude');
  await expect(privacy).toBeVisible();

  await page.getByTestId('exif-text-copy').click();
  await expect(page.getByTestId('exif-text-status')).toHaveText('Copied.');
  const box = page.getByTestId('exif-text');
  const text = await box.inputValue();
  for (const value of await page.getByTestId('exif-report').locator('section dd').allInnerTexts()) expect(text).toContain(value);
  await box.evaluate((el: HTMLTextAreaElement) => { el.readOnly = false; el.value = ''; el.focus(); }); // paste shows what was really copied
  await page.keyboard.press('ControlOrMeta+v');
  expect(await box.inputValue()).toBe(text);

  expect(sent.filter((s) => !/^\/_astro\/exif\.worker-[\w-]+\.js$/.test(s))).toEqual([]);
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
  await expect(page).toHaveURL('/exif-viewer/');
});

test('AC-3, AC-10: a file without GPS and a file without EXIF both say so, with the facts of the file', async ({ page }) => {
  await read(page, 'a.jpg', await photo('jpeg'));
  await expect(page.getByTestId('location')).toContainText("No GPS location in this file's EXIF data.");
  await expect(page.getByTestId('no-exif')).toHaveCount(0);
  await read(page, 'screenshot.png', await photo('png', { exif: false }));
  await expect(page.getByTestId('no-exif')).toContainText('No EXIF data found in this file.');
  await expect(page.getByTestId('facts')).toContainText('PNG');
  await expect(page.getByTestId('facts')).toContainText(/File size: [\d,]+ bytes/);
  await expect(page.getByTestId('facts')).toContainText('64 × 48 px');
  await expect(page.getByTestId('group-camera')).toHaveCount(0); // nothing left over from the file before
});

test('edge: markup in a tag or a file name is shown as text', async ({ page }) => {
  await read(page, '<img src=x>.jpg', jpegWithTiff(tiffBlock([ascii(0x10f, '<img src=x onerror=alert(1)>')])));
  await expect(page.getByTestId('group-camera')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.getByTestId('file-name')).toHaveText('<img src=x>.jpg');
  await expect(page.getByTestId('panel-metadata').locator('img')).toHaveCount(0);
});

test('error: a wrong, damaged or empty file is explained, and a reader that cannot load leaves compare working', async ({ page }) => {
  const error = page.getByTestId('exif-error');
  await read(page, 'photo.jpg', Buffer.from('GIF89a and some more bytes'));
  await expect(error).toContainText('not a JPEG, PNG, WebP, HEIC or AVIF');
  await read(page, 'cut.jpg', (await photo('jpeg', { gps: true })).subarray(0, 200));
  await expect(error).toContainText('incomplete or damaged');
  await read(page, 'empty.jpg', Buffer.alloc(0));
  await expect(error).toContainText('empty');
  await page.route('**/_astro/exif.worker*', (r) => r.abort());
  await read(page, 'ok.jpg', await photo('jpeg'));
  await expect(error).toContainText("Could not read this file's metadata.");
  await expect(page.getByTestId('exif-report')).toHaveCount(0);
  await page.getByTestId('tab-compare').click();
  await add(page, 'side-first', 'a.png', fixture('noise-256.png'));
  await add(page, 'side-second', 'b.jpg', fixture('photo-200x230.jpg'));
  await expect(page.getByTestId('compare')).toBeVisible();
});

// GOOD TEST, caught a real bug: the second image covered the first until after the first paint (WebKit).
test('AC-1, AC-5: two labelled images, split by pointer and by keyboard; a file that fails is named and the other is kept', async ({ page }) => {
  await page.getByRole('tab', { name: 'Metadata' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tabpanel', { name: 'Compare' })).toBeVisible();
  await expect(page.getByTestId('privacy-line')).toBeVisible();
  await add(page, 'side-first', 'original.jpg', fixture('photo-1200x800.jpg'));
  await add(page, 'side-second', 'small.jpg', fixture('photo-200x230.jpg'));
  const frame = page.getByTestId('compare-frame');
  await expect(frame.getByText('First', { exact: true })).toBeVisible();
  await expect(frame.getByText('Second', { exact: true })).toBeVisible();
  await expect(page.getByTestId('facts-first')).toContainText('original.jpg, 1,200 × 800 px');
  await expect(page.getByTestId('size-note')).toBeVisible();
  const slider = page.getByTestId('compare-slider');
  const split = () => frame.evaluate((el) => parseInt(el.style.getPropertyValue('--cmp')));
  expect(await split()).toBe(50);
  await slider.scrollIntoViewIfNeeded();
  const at = (await slider.boundingBox())!;
  await page.mouse.click(at.x + at.width / 4, at.y + at.height / 2);
  await expect.poll(split).toBeLessThan(30);
  const before = await split();
  await page.keyboard.press('ArrowRight');
  await expect.poll(split).toBe(before + 1);

  await add(page, 'side-second', 'broken.jpg', fixture('corrupt-truncated.jpg'));
  await expect(page.getByTestId('error-second')).toContainText('Second image: ');
  await expect(page.getByTestId('compare')).toHaveCount(0);
  await expect(page.getByTestId('facts-first')).toBeVisible();
  await add(page, 'side-second', 'same.jpg', fixture('photo-1200x800.jpg'));
  await expect(page.getByTestId('compare')).toBeVisible();
  await expect(page.getByTestId('size-note')).toHaveCount(0);
  await add(page, 'side-second', 'cut-out.png', fixture('transparent.png'));
  await expect(page.getByTestId('facts-second')).toContainText('cut-out.png');
  await expect(page.getByTestId('compare-after')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)'); // or the first image would show through it
  const worker = page.waitForRequest(/\/exif\.worker/); // the size of an ISO file is read off the page's own thread
  await add(page, 'side-second', 'b.avif', fixture('two-tone-64x48.avif'));
  await worker;
  await expect(page.getByTestId('facts-second')).toContainText('64 × 48 px');
  await expect(page.getByTestId('compare')).toBeVisible();
});

test('AC-1: the split is set together with the images, not a moment later', async ({ page }) => {
  // The page's frames and timers are slowed down, so anything the page puts off until after the paint is late every time.
  await page.addInitScript(() => {
    const later = window.setTimeout.bind(window);
    window.requestAnimationFrame = (f) => later(() => f(performance.now()), 1000);
    window.setTimeout = ((f: () => void, ms = 0) => later(f, ms + 1000)) as typeof window.setTimeout;
  });
  await page.reload();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); }, undefined, { polling: 100 });
  await page.getByTestId('tab-compare').click();
  await add(page, 'side-first', 'a.jpg', fixture('photo-1200x800.jpg'));
  await add(page, 'side-second', 'b.jpg', fixture('photo-200x230.jpg'));
  const frame = page.getByTestId('compare-frame');
  await frame.waitFor({ state: 'attached' });
  expect(await frame.evaluate((el) => el.style.getPropertyValue('--cmp'))).toBe('50%');
});
