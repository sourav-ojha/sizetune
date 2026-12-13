import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { PDFDocument, PDFRawStream, decodePDFRawStream, degrees } from 'pdf-lib';
import { watchNetwork } from './ui/helpers';

/** A PDF whose page i (1-based) is 200 + 10*i points wide, so the width names the original page after any reordering. */
async function pdf(name: string, pages: number, first = 1, rotations: Record<number, number> = {}) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) { const p = doc.addPage([200 + 10 * (first + i), 300]); if (rotations[i + 1]) p.setRotation(degrees(rotations[i + 1])); }
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}
async function encrypted(name: string) {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  doc.context.trailerInfo.Encrypt = doc.context.register(doc.context.obj({ Filter: 'Standard', V: 1, R: 2, P: -4 }));
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}
const ids = (doc: PDFDocument) => doc.getPages().map((p) => (p.getWidth() - 200) / 10);

async function open(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); }); // clicks before hydration are lost
}
/** Presses the make button, waits for the result and reads the downloaded file. */
async function download(page: Page) {
  await page.getByTestId('make').click();
  await expect(page.getByTestId('pdf-result')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pdf-download').click()]);
  return { bytes: fs.readFileSync((await dl.path())!), name: dl.suggestedFilename() };
}
/** How many text-showing operators a page's content has: 0 means no number was written on it. */
async function textOps(bytes: Buffer, index: number) {
  const doc = await PDFDocument.load(bytes);
  const contents = doc.getPage(index).node.Contents();
  if (!contents) return 0; // a page with no content stream shows nothing
  const streams = 'asArray' in contents ? (contents as { asArray(): unknown[] }).asArray().map((r) => doc.context.lookup(r as never)) : [contents];
  const text = streams.map((s) => new TextDecoder('latin1').decode(decodePDFRawStream(s as PDFRawStream).decode())).join('\n');
  return (text.match(/\bTj\b/g) ?? []).length;
}

test('AC-1, NFR-3: merge follows the list order after a keyboard-only move and offers a new blob', async ({ page }) => {
  await open(page, '/merge-pdf/');
  await expect(page.getByTestId('make')).toBeDisabled();
  await page.getByTestId('file').setInputFiles([await pdf('a.pdf', 2, 1), await pdf('b.pdf', 3, 10)]);
  await expect(page.getByTestId('pdf-item')).toHaveCount(2);
  await expect(page.getByTestId('pdf-item').first()).toContainText('2 pages');
  const earlier = page.getByRole('button', { name: 'Move b.pdf earlier' });
  await earlier.focus(); await page.keyboard.press('Enter');
  await expect(page.getByTestId('pdf-item').first()).toContainText('b.pdf');
  const { bytes, name } = await download(page);
  expect(ids(await PDFDocument.load(bytes))).toEqual([10, 11, 12, 1, 2]);
  expect(name).toBe('merged.pdf');
  expect(await page.getByTestId('pdf-download').getAttribute('href')).toMatch(/^blob:/);
  await expect(page.getByTestId('pdf-pages')).toHaveText('5 pages');
  await page.getByRole('button', { name: 'Remove a.pdf' }).click();
  await expect(page.getByTestId('pdf-result')).toHaveCount(0); // a stale result is never offered after a change
  await expect(page.getByTestId('make')).toBeDisabled(); // one file left
});

test('AC-2, AC-3, AC-4: extract gives one PDF, per-range gives a ZIP, a bad page blocks with an inline message', async ({ page }) => {
  await open(page, '/split-pdf/');
  await page.getByTestId('file').setInputFiles([await pdf('six.pdf', 6)]);
  await expect(page.getByTestId('pdf-count')).toHaveText('6 pages');
  await page.getByTestId('ranges').fill('7');
  await expect(page.getByTestId('range-error')).toContainText('Page 7 is out of range');
  await expect(page.getByTestId('make')).toBeDisabled();
  await expect(page.getByTestId('pdf-result')).toHaveCount(0);

  await page.getByTestId('ranges').fill('2-4, 6');
  await expect(page.getByTestId('range-error')).toHaveCount(0);
  const one = await download(page);
  expect(ids(await PDFDocument.load(one.bytes))).toEqual([2, 3, 4, 6]);
  expect(one.name).toBe('six-pages.pdf');

  await page.getByTestId('mode-each').click();
  await page.getByTestId('ranges').fill('1-2, 5');
  const zipped = await download(page);
  expect(zipped.name).toBe('six-parts.zip');
  const files = unzipSync(new Uint8Array(zipped.bytes));
  expect(Object.keys(files).sort()).toEqual(['six-1-2.pdf', 'six-5.pdf']);
  expect(ids(await PDFDocument.load(files['six-1-2.pdf']))).toEqual([1, 2]);
  expect(ids(await PDFDocument.load(files['six-5.pdf']))).toEqual([5]);
});

test('AC-5: rotating page 2 adds to its existing turn and leaves the other pages alone', async ({ page }) => {
  await open(page, '/rotate-pdf/');
  await page.getByTestId('file').setInputFiles([await pdf('r.pdf', 3, 1, { 2: 90 })]);
  await page.getByTestId('pages-range').click();
  await page.getByTestId('ranges').fill('2');
  const { bytes, name } = await download(page);
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([0, 180, 0]);
  expect(name).toBe('r-rotated.pdf');
  await page.getByTestId('ranges').fill('9');
  await expect(page.getByTestId('range-error')).toContainText('out of range');
  await expect(page.getByTestId('make')).toBeDisabled();
});

test('AC-6: numbers start on page 2 and page 1 has none', async ({ page }) => {
  await open(page, '/add-page-numbers-to-pdf/');
  await page.getByTestId('file').setInputFiles([await pdf('five.pdf', 5)]);
  await page.getByTestId('start-page').fill('2');
  await expect(page.getByTestId('number-preview')).toContainText('Pages 2 to 5 get the numbers 1 to 4');
  await page.getByTestId('start-page').fill('9');
  await expect(page.getByTestId('start-error')).toContainText('1 to 5');
  await expect(page.getByTestId('make')).toBeDisabled();
  await page.getByTestId('start-page').fill('2');
  const { bytes, name } = await download(page);
  expect(name).toBe('five-numbered.pdf');
  expect(await Promise.all([0, 1, 2, 3, 4].map((i) => textOps(bytes, i)))).toEqual([0, 1, 1, 1, 1]);
  expect(await PDFDocument.load(bytes).then((d) => d.getPageCount())).toBe(5);
});

test('AC-7: making a result sends nothing out and makes no non-GET request', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page, '/merge-pdf/');
  await page.getByTestId('file').setInputFiles([await pdf('a.pdf', 1), await pdf('b.pdf', 1)]);
  await download(page);
  await open(page, '/split-pdf/');
  await page.getByTestId('file').setInputFiles([await pdf('c.pdf', 3)]);
  await page.getByTestId('ranges').fill('1-2');
  await download(page);
  expect(net.external, 'no request leaves this site').toEqual([]);
  expect(net.nonGet, 'no POST or PUT that could carry file bytes').toEqual([]);
});

for (const url of ['/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/']) {
  test(`AC-11, AC-12: ${url} refuses a protected PDF by name and a file over the cap with the limit, and makes nothing`, async ({ page }) => {
    await open(page, url);
    await page.getByTestId('file').setInputFiles([await encrypted('secret.pdf')]);
    await expect(page.getByTestId('messages')).toContainText('secret.pdf');
    await expect(page.getByTestId('messages')).toContainText('password protected');
    await expect(page.getByTestId('make')).toBeDisabled();
    await expect(page.getByTestId('pdf-result')).toHaveCount(0);

    await page.getByTestId('file').setInputFiles([{ name: 'huge.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(26 * 1024 * 1024) }]);
    await expect(page.getByTestId('messages')).toContainText('huge.pdf');
    await expect(page.getByTestId('messages')).toContainText('25 MB');
    await expect(page.getByTestId('make')).toBeDisabled();
  });
}
