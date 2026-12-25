import { readFileSync } from 'node:fs';
import { test, expect, type Download, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { buildZip, type RawEntry } from '../tests/helpers/raw-zip';

// FEATURE-049. The reader itself is covered by tests/archive.test.ts; these tests cover the page, the worker and the downloads.
const URL_ = '/zip-and-unzip-files/';
const text = (s: string) => new TextEncoder().encode(s);
const upload = (name: string, data: Uint8Array) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(data) });
const saved = async (d: Download) => new Uint8Array(readFileSync(await d.path()));

const load = async (page: Page) => {
  await page.goto(URL_);
  // Server-rendered, so visible before the island hydrates; a click before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
};
const make = (page: Page) => page.getByTestId('panel-make');
const open = (page: Page) => page.getByTestId('panel-open');
const openZip = async (page: Page, data: Uint8Array, name = 'pack.zip') => {
  await page.getByTestId('tab-open').click();
  await open(page).getByTestId('file').setInputFiles(upload(name, data));
};
/** Makes every read in the worker wait, so a small archive takes as long as a large one on a slow phone. */
const slowWorker = (page: Page, ms: number) => page.route('**/archive.worker*', async (route) => {
  const r = await route.fetch();
  await route.fulfill({ response: r, body: `const read=Blob.prototype.arrayBuffer;Blob.prototype.arrayBuffer=async function(){await new Promise((r)=>setTimeout(r,${ms}));return read.call(this)};${await r.text()}` });
});

test('AC-2, AC-8, AC-13: make a ZIP; the worker is fetched only then, and no request carries a file', async ({ page }) => {
  const requests: { url: string; method: string }[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('blob:')) requests.push({ url: r.url(), method: r.method() }); });
  await load(page);
  await expect(make(page).getByTestId('zip-create')).toBeDisabled();
  await page.waitForLoadState('networkidle');
  expect(requests.filter((r) => /worker|fflate/i.test(r.url))).toEqual([]);
  requests.length = 0;

  const files = { 'form.txt': text('a form '.repeat(3000)), 'zeros.bin': Uint8Array.from('00010010111010100100', Number), 'photo.jpg': text('not really a photo'), 'नाम.txt': text('नमस्ते') };
  await make(page).getByTestId('file').setInputFiles(Object.entries(files).map(([n, d]) => upload(n, d)));
  await make(page).getByTestId('file').setInputFiles([upload('form.txt', text('another')), upload('extra.txt', text('x'))]);
  await expect(make(page).getByTestId('make-total')).toContainText('6 files');
  await page.getByRole('button', { name: 'Remove extra.txt' }).press('Enter');
  await expect(make(page).getByTestId('make-list')).toBeFocused();
  await make(page).getByTestId('zip-name').fill('Asha:form.zip');
  await make(page).getByTestId('zip-create').click();
  await expect(make(page).getByTestId('zip-filename')).toHaveText('Asha_form.zip');
  const [d] = await Promise.all([page.waitForEvent('download'), make(page).getByTestId('zip-download').click()]);
  expect(d.suggestedFilename()).toBe('Asha_form.zip');
  const got = unzipSync(await saved(d));
  expect(Object.keys(got)).toEqual(['form.txt', 'zeros.bin', 'photo.jpg', 'नाम.txt', 'form-2.txt']);
  for (const [n, data] of Object.entries(files)) expect(Buffer.from(got[n]).equals(Buffer.from(data)), n).toBe(true);
  expect(requests.map((r) => [r.method, new URL(r.url).pathname.replace(/-[\w-]+\.js$/, '')])).toEqual([['GET', '/_astro/archive.worker']]);
});

test('AC-3, AC-8, AC-10: list an archive, save one file and all files; names are text and never a path', async ({ page }) => {
  await load(page);
  await page.waitForLoadState('networkidle');
  const urls: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('blob:')) urls.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  const html = text('<script>alert(1)</script>');
  const entries: RawEntry[] = [{ name: 'docs/' }, { name: 'docs/page.html', data: html }, { name: '../evil.txt', data: text('one') }, { name: 'a\\evil.txt', data: text('two') }, { name: '<img src=x onerror=alert(1)>.txt', data: text('three') }, { name: '__proto__', data: text('four') }, { name: 'empty.txt' }, { name: '__MACOSX/docs/._page.html', data: html }];
  await openZip(page, buildZip(entries), 'my pack.zip');
  const names = ['page.html', 'evil.txt', 'evil-2.txt', '_img src=x onerror=alert(1)_.txt', '__proto__', 'empty.txt'];
  await expect(open(page).getByTestId('open-name')).toHaveText(names);
  await expect(open(page).getByTestId('open-hidden')).toHaveText('1 hidden helper file added by macOS is left out.');
  await expect(open(page).getByTestId('open-item').first()).toContainText(`${html.length} bytes`);
  expect(await open(page).getByTestId('open-list').locator('img').count()).toBe(0);

  const [one] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download page.html' }).click()]);
  expect(one.suggestedFilename()).toBe('page.html');
  expect(Buffer.from(await saved(one)).equals(Buffer.from(html))).toBe(true);
  await expect(page).toHaveURL(URL_); // saved, not shown on this site

  const [all] = await Promise.all([page.waitForEvent('download'), open(page).getByTestId('zip-all').click()]);
  // The name we give is exact. WebKit on Linux itself then saves a space as "_"; nothing else may differ.
  await expect(open(page).getByTestId('zip-download')).toHaveAttribute('download', 'my pack-files.zip');
  const savedName = (d: Download) => d.suggestedFilename().replaceAll('_', ' ');
  expect(savedName(all)).toBe('my pack-files.zip');
  const got = unzipSync(await saved(all));
  expect(Object.keys(got).sort()).toEqual(names.filter((n) => n !== '__proto__').sort()); // the reader used here cannot return that key; tests/archive.test.ts checks it
  expect(new TextDecoder().decode(got['evil-2.txt'])).toBe('two');
  // A second try is offered in case the browser blocked the automatic one.
  const [again] = await Promise.all([page.waitForEvent('download'), open(page).getByTestId('zip-download').click()]);
  expect(savedName(again)).toBe('my pack-files.zip');
  for (const u of urls) expect(u).toMatch(/^GET \/_astro\/archive\.worker-[\w-]+\.js$/);
});

test('AC-4, AC-5: bombs are refused by name of the limit, the liar when it is caught, and the page stays usable', async ({ page }) => {
  await load(page);
  const zeros = new Uint8Array(20_000_000);
  await openZip(page, buildZip([{ name: 'bomb.bin', data: zeros }, { name: 'liar.bin', data: zeros, size: 100_000 }, { name: 'broken.txt', data: text('abc'), crc: 5 }, { name: 'good.txt', data: text('good') }]));
  const problems = open(page).getByTestId('open-problem');
  await expect(problems).toHaveCount(1);
  await expect(problems.first()).toContainText('more than 100 times its packed size');
  await expect(page.getByRole('button', { name: 'Download bomb.bin' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Download liar.bin' }).click();
  await expect(open(page).getByTestId('zip-error')).toContainText('liar.bin: Refused: unpacks to more than the ZIP says');
  await expect(problems).toHaveCount(2); // marked, and no longer offered
  const [d] = await Promise.all([page.waitForEvent('download'), open(page).getByTestId('zip-all').click()]);
  expect(Object.keys(unzipSync(await saved(d)))).toEqual(['good.txt']);
  await expect(open(page).getByTestId('zip-note')).toContainText('1 file in one new ZIP, without folders. 3 files left out; the list says why.');
  await expect(problems).toHaveCount(3);
});

test('AC-6, AC-7, AC-11: refused archives say why, and a good one opens afterwards', async ({ page }) => {
  // Reports a size above the cap for these two names, so the test needs no 300 MB file. No worker may start for them.
  await page.addInitScript(() => {
    const size = Object.getOwnPropertyDescriptor(Blob.prototype, 'size')!;
    Object.defineProperty(File.prototype, 'size', { get(this: File) { return this.name.startsWith('huge') ? 301 * 1024 * 1024 : size.get!.call(this); } });
  });
  await load(page);
  const workers: string[] = [];
  page.on('worker', (w) => workers.push(w.url()));
  await make(page).getByTestId('file').setInputFiles([upload('huge.bin', text('x')), upload('small.txt', text('x'))]);
  await expect(make(page).getByTestId('zip-notes')).toContainText('1 file was left out: a ZIP made here can hold 300 MB in all.');
  await expect(make(page).getByTestId('make-item')).toHaveCount(1);
  await openZip(page, buildZip([{ name: 'a' }]), 'huge.zip');
  const refused = open(page).getByTestId('zip-refused');
  await expect(refused).toContainText('larger than 300 MB');
  expect(workers).toEqual([]);

  const data = text('secret');
  await openZip(page, buildZip(Array.from({ length: 1001 }, (_, i) => ({ name: `f${i}` }))));
  await expect(refused).toContainText('more than 1,000 files');
  await openZip(page, buildZip([{ name: 'a', data, flags: 1 }]));
  await expect(refused).toContainText('password protected, which is not supported');
  await openZip(page, text('just some text'), 'fake.zip');
  await expect(open(page).getByTestId('zip-error')).toHaveText('This is not a valid ZIP file.');
  await expect(open(page).getByTestId('open-list')).toHaveCount(0);
  await openZip(page, buildZip([{ name: 'fine.txt', data }]));
  await expect(open(page).getByTestId('open-name')).toHaveText(['fine.txt']);
  await expect(open(page).getByTestId('zip-error')).toHaveCount(0);
});

test('AC-12: a long job shows progress, leaves the page responsive and stops on Cancel', async ({ page }) => {
  await slowWorker(page, 60);
  await load(page);
  const big = new Uint8Array(60_000_000);
  for (let i = 0, x = 1; i < big.length; i += 8) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; big[i] = x >>> 16; } // packs to a fraction, well inside the ratio limit
  await openZip(page, buildZip([{ name: 'big.bin', data: big }]));
  await expect(open(page).getByTestId('open-item')).toHaveCount(1);
  await page.evaluate(() => {
    const w = window as unknown as { gap: number };
    w.gap = 0;
    let last = performance.now();
    setInterval(() => { const now = performance.now(); w.gap = Math.max(w.gap, now - last); last = now; }, 20);
  });
  const cancelled: string[] = [];
  page.on('download', (d) => cancelled.push(d.suggestedFilename()));
  await page.getByRole('button', { name: 'Download big.bin' }).click();
  const percent = open(page).getByTestId('zip-percent');
  await expect(percent).toHaveText(/^[1-9]\d?%$/);
  const first = parseInt(await percent.innerText(), 10);
  await expect.poll(async () => parseInt(await percent.innerText(), 10)).toBeGreaterThan(first);
  // the rest of the page works meanwhile
  await page.getByTestId('tab-make').click();
  await make(page).getByTestId('file').setInputFiles(upload('note.txt', text('x')));
  await expect(make(page).getByTestId('make-item')).toHaveCount(1);
  await page.getByTestId('tab-open').click();
  await open(page).getByTestId('zip-cancel').click();
  await expect(open(page).getByTestId('zip-progress')).toHaveCount(0);
  await expect(open(page).getByTestId('open-status')).toHaveText('Cancelled.');
  await expect.poll(() => page.workers().length).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { gap: number }).gap)).toBeLessThan(500);
  await expect(page.getByRole('button', { name: 'Download big.bin' })).toBeEnabled();
  await expect(page.locator('[data-testid=panel-open] :focus')).toHaveCount(1); // keyboard focus did not fall out of the tool (it moves on the next frame)
  expect(cancelled).toEqual([]);
});

test('a worker that cannot load gives a message, not a hang; the tabs work by keyboard', async ({ page }) => {
  await page.route('**/archive.worker*', (r) => r.abort());
  await load(page);
  await page.getByTestId('tab-make').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('tab-open')).toBeFocused();
  await expect(open(page)).toBeVisible();
  await open(page).getByTestId('file').setInputFiles(upload('a.zip', buildZip([{ name: 'a' }])));
  await expect(open(page).getByTestId('zip-error')).toContainText('could not be loaded');
});

test('files picked before the page is ready are kept; a dropped folder and a second ZIP are named, not swallowed', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await page.route('**/ZipTool*', async (r) => { await held; await r.continue(); });
  await page.goto(URL_, { waitUntil: 'commit' });
  await make(page).getByTestId('file').setInputFiles(upload('early.txt', text('x')));
  release();
  await expect(make(page).getByTestId('make-item')).toHaveText(/early\.txt/);

  const drop = (panel: string, names: string[]) => page.getByTestId(panel).getByTestId('dropzone').evaluate((el, list) => {
    DataTransferItem.prototype.webkitGetAsEntry = function () { const { name } = this.getAsFile()!; return { name, isDirectory: name === 'folder' } as FileSystemEntry; };
    const dataTransfer = new DataTransfer();
    for (const n of list) dataTransfer.items.add(new File([], n));
    el.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
  }, names);
  await drop('panel-make', ['folder', 'b.txt']);
  await expect(make(page).getByTestId('zip-notes')).toHaveText('Folders cannot be added. Open the folder and add the files in it.');
  await expect(make(page).getByTestId('make-item')).toHaveCount(2);
  await page.getByTestId('tab-open').click();
  await drop('panel-open', ['a.zip', 'b.zip']);
  await expect(open(page).getByTestId('open-extra')).toContainText('Only the first file was used');
  await expect(open(page).getByTestId('zip-error')).toContainText('not a valid ZIP');
});
