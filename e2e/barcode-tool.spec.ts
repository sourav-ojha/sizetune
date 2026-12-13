import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const PAGE = '/barcode-generator/';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

test('AC-6: EAN-13 appends the check digit, and a wrong one is corrected in the message', async ({ page }) => {
  await page.getByTestId('bc-format').selectOption('ean13');
  await page.getByTestId('bc-value').fill('590123412345');
  await expect(page.getByTestId('bc-text')).toHaveText('5901234123457');
  await page.getByTestId('bc-value').fill('5901234123450');
  const err = page.getByTestId('bc-error');
  await expect(err).toContainText('should be 7');
  await expect(page.getByTestId('bc-value')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('bc-value')).toHaveAttribute('aria-describedby', /bc-value-err/);
  await expect(page.getByTestId('bc-png')).toHaveCount(0);
});

test('AC-7: a Code 128 barcode downloads as a PNG and as a self-contained SVG', async ({ page }) => {
  await page.getByTestId('bc-value').fill('SKU-0042');
  await expect(page.getByTestId('bc-png')).toHaveAttribute('href', /^blob:/);
  await expect(page.getByTestId('bc-svg')).toHaveAttribute('href', /^blob:/);
  const [png] = await Promise.all([page.waitForEvent('download'), page.getByTestId('bc-png').click()]);
  expect(png.suggestedFilename()).toBe('barcode.png');
  expect(fs.readFileSync((await png.path())!).subarray(0, 4).toString('hex')).toBe('89504e47');
  const [svg] = await Promise.all([page.waitForEvent('download'), page.getByTestId('bc-svg').click()]);
  expect(svg.suggestedFilename()).toBe('barcode.svg');
  const text = fs.readFileSync((await svg.path())!, 'utf8');
  expect(text).toContain('SKU-0042');
  expect(text).not.toMatch(/(href|src)=|url\(|<image|<script/);
});

test('AC-11: the page offers no bulk or ZIP output', async ({ page }) => {
  await page.getByTestId('bc-value').fill('12345678');
  await expect(page.getByTestId('bc-png')).toBeVisible();
  await expect(page.getByTestId('tool')).not.toContainText(/\bzip\b|\bbulk\b|\bbatch\b/i); // the tool itself; the notes below say it makes one at a time
  await expect(page.locator('input[type=file]')).toHaveCount(0);
});

test('AC-9: the typed code is never sent anywhere', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('bc-value').fill('SECRET-BC-XYZ');
  await expect(page.getByTestId('bc-png')).toHaveAttribute('href', /^blob:/);
  expect(seen.filter((s) => /SECRET-BC-XYZ/i.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin) && !s.startsWith('GET blob:'))).toEqual([]);
});
