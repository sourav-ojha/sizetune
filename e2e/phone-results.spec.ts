import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { NOISE, file, tab, transparentPng, moreOptions } from './ui/helpers';
import { format, runAxe, unexpected } from './ui/axe-helper';

// FEATURE-078 (phone layout) and FEATURE-080 (next steps, share, HEIC help).
test.use({ viewport: { width: 375, height: 667 } });

const AUTO = ['/', '/resize-image-to-20kb/'];
const SOCIAL = ['/instagram-image-resizer/', '/youtube-thumbnail-resizer/', '/linkedin-image-resizer/'];
const SIGNATURE = '/resize-signature/';

const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
};
/** The whole element is on the screen as the visitor sees it, without scrolling. */
const onScreen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((e) => {
  const r = e.getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), ok: r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight };
});
/** A large photo-like JPEG (12 megapixels, several MB). */
let big: Promise<Buffer> | null = null;
const bigJpeg = () => (big ??= (async () => {
  const w = 1000, h = 750, raw = Buffer.alloc(w * h * 3); let s = 7;
  for (let i = 0; i < raw.length; i++) { s = (s * 48271) % 2147483647; raw[i] = (s & 127) + 64; }
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).resize(4000, 3000).jpeg({ quality: 92 }).toBuffer();
})());
async function process(page: Page, url: string) {
  await ready(page, url);
  await page.getByTestId('file').setInputFiles(file('large.jpg', await bigJpeg(), 'image/jpeg'));
  if (url === SIGNATURE) await page.getByTestId('run').click();
  await expect(page.getByTestId('download')).toBeVisible({ timeout: 60_000 });
}

for (const url of [...AUTO, SIGNATURE, ...SOCIAL, '/check-image-size/', '/image-to-pdf/']) {
  test(`${url}: the choose button is on the first screen (078 AC-4)`, async ({ page }) => {
    await ready(page, url);
    const box = await page.locator('label:has([data-testid=file])').first().evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    expect(box.top).toBeGreaterThan(0);
    expect(box.bottom).toBeLessThanOrEqual(667);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

for (const url of [...AUTO, SIGNATURE, ...SOCIAL]) {
  test(`${url}: Download is on screen after processing, then two related tools (078 AC-1, AC-2; 080 AC-1)`, async ({ page }) => {
    await process(page, url);
    await expect.poll(async () => (await onScreen(page, 'download')).ok).toBe(true);
    const next = page.getByTestId('next-steps');
    await expect(next.getByRole('link')).toHaveCount(2);
    for (const a of await next.getByRole('link').all()) expect(await a.getAttribute('href')).not.toBe(url);
    const order = await page.evaluate(() => document.querySelector('[data-testid=download]')!.compareDocumentPosition(document.querySelector('[data-testid=next-steps]')!) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(order).toBeGreaterThan(0);
  });
}

test('a result that misses the limit gives its warning before Download anyway (078 AC-3)', async ({ page }) => {
  await ready(page, '/');
  await moreOptions(page);
  await page.getByTestId('min-size').fill('40');
  await page.getByTestId('file').setInputFiles(file('tiny.png', transparentPng()));
  const link = page.getByTestId('download-anyway');
  await expect(link).toBeVisible({ timeout: 60_000 });
  for (const id of ['result-hint', 'not-success-note']) {
    const before = await page.getByTestId(id).evaluate((e) => e.compareDocumentPosition(document.querySelector('[data-testid=download-anyway]')!) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before, id).toBeGreaterThan(0);
  }
});

test('phone header: one row, and all seven links are reached and opened by keyboard (078 AC-5)', async ({ page }) => {
  await page.goto('/privacy/');
  expect((await page.locator('header').boundingBox())!.height).toBeLessThanOrEqual(72);
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
  await expect(links).toHaveCount(0); // closed
  const menu = page.getByRole('button', { name: 'Menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(links).toHaveCount(7);
  for (let i = 0; i < 7; i++) {
    await tab(page);
    await expect(links.nth(i)).toBeFocused();
    expect((await links.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const bad = unexpected(await runAxe(page));
  expect(bad, format(bad)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(links).toHaveCount(0);
  await expect(menu).toBeFocused();
  await page.keyboard.press('Enter');
  await links.filter({ hasText: 'Guides' }).press('Enter');
  await expect(page).toHaveURL(/\/guides\/$/);
});

test('wide screens show the seven links and no menu button', async ({ page }) => {
  for (const width of [1280, 1024]) { // 1024: the narrowest screen with the full row, which must not wrap
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveCount(7);
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
    expect((await page.locator('header').boundingBox())!.height, `${width}px`).toBeLessThanOrEqual(72);
  }
});

test('image to PDF: the button says Add more images once one is added (078 AC-6)', async ({ page }) => {
  await ready(page, '/image-to-pdf/');
  await expect(page.getByTestId('dropzone')).toContainText('Choose image');
  await page.getByTestId('file').setInputFiles(NOISE);
  await expect(page.getByTestId('dropzone')).toContainText('Add more images');
});

test('lists of files: every name keeps its own line, clear of the buttons', async ({ page }) => {
  await ready(page, '/join-images/');
  await page.getByTestId('file').setInputFiles([file('first-picture.png', transparentPng()), file('second-picture.png', transparentPng())]);
  await expect(page.getByTestId('pic')).toHaveCount(2);
  await expect(page.getByTestId('dropzone')).toContainText('Add more images');
  const row = page.getByTestId('pic').nth(1);
  const name = (await row.locator('span').first().boundingBox())!;
  expect(name.width).toBeGreaterThan(250);
  expect(name.y + name.height).toBeLessThanOrEqual((await row.getByTestId('remove').boundingBox())!.y);
});

test('timers: the timer comes before the introduction, and nothing touches it', async ({ page }) => {
  await ready(page, '/timers-and-notepad/');
  const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
  const tool = await box('[data-testid=tool]'), pad = await box('[data-testid=notepad]'), lead = await box('p.hero-more');
  expect(pad.y - (tool.y + tool.height)).toBeGreaterThanOrEqual(16);
  expect(lead.y - (pad.y + pad.height)).toBeGreaterThanOrEqual(16);
});

const stub = (page: Page, mode: 'sheet' | 'cancel' | 'copy' | 'refused') => page.addInitScript((m) => {
  const calls: unknown[] = []; (window as unknown as { calls: unknown[] }).calls = calls;
  const share = async (d: unknown) => { calls.push(d); if (m === 'cancel') throw new DOMException('closed', 'AbortError'); };
  Object.defineProperty(navigator, 'share', { configurable: true, value: m === 'sheet' || m === 'cancel' ? share : undefined });
  document.addEventListener('copy', () => calls.push(String((document.activeElement as HTMLInputElement).value)));
  if (m === 'refused') document.execCommand = () => false;
}, mode);
const calls = (page: Page) => page.evaluate(() => (window as unknown as { calls: unknown[] }).calls);
const ADDRESS = 'https://sizetune.com/resize-image-to-20kb/';

for (const [mode, said] of [['sheet', ''], ['cancel', ''], ['copy', 'Page address copied.'], ['refused', 'Copy this address:']] as const) {
  test(`Share, ${mode}: only the title and public address are used (080 AC-2, AC-3)`, async ({ page }) => {
    await stub(page, mode);
    await process(page, '/resize-image-to-20kb/?private=1');
    const title = await page.title();
    await page.getByTestId('share').click();
    const sheet = mode === 'sheet' || mode === 'cancel';
    if (sheet) await expect(page.getByTestId('share-status')).toHaveCount(0);
    else await expect(page.getByTestId('share-status')).toHaveText(said);
    await expect.poll(() => calls(page)).toEqual(sheet ? [{ title, url: ADDRESS }] : mode === 'copy' ? [ADDRESS] : []);
    if (sheet) await expect(page.getByTestId('share-address')).toHaveCount(0);
    else await expect(page.getByTestId('share-address')).toHaveValue(ADDRESS);
  });
}

test('a HEIC photo is refused with the iPhone steps; another wrong file keeps the general message (080 AC-4)', async ({ page }) => {
  const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic\0\0\0\0mif1heic', 'latin1'), Buffer.alloc(200)]);
  for (const url of ['/', '/instagram-image-resizer/']) {
    await ready(page, url);
    await page.getByTestId('file').setInputFiles(file('IMG_1.HEIC', heic));
    await expect(page.getByTestId('error')).toContainText('Most Compatible');
    await expect(page.getByTestId('error')).toContainText('JPEG');
    await page.getByTestId('file').setInputFiles(file('note.gif', Buffer.from('GIF89a and more bytes here')));
    await expect(page.getByTestId('error')).not.toContainText('HEIC photo');
  }
});
