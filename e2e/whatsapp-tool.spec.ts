import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';

const PAGE = '/whatsapp-link-generator/';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

test('AC-8: number and message build the wa.me link, which can be opened and shown as a QR code', async ({ page }) => {
  await page.getByTestId('wa-number').fill('+91 98765-43210');
  await page.getByTestId('wa-message').fill('Hi there & welcome');
  const link = 'https://wa.me/919876543210?text=Hi%20there%20%26%20welcome';
  await expect(page.getByTestId('wa-link')).toHaveValue(link);
  await expect(page.getByTestId('wa-open')).toHaveAttribute('href', link);
  await expect(page.getByTestId('wa-open')).toHaveAttribute('rel', /noopener/);
  // The QR is drawn in a passive effect after the link updates, so poll until it shows the final link.
  await expect.poll(async () => {
    const px = await page.getByTestId('wa-qr').evaluate((cv: HTMLCanvasElement) => {
      const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height);
      let bin = '';
      for (let i = 0; i < d.data.length; i += 0x8000) bin += String.fromCharCode(...d.data.subarray(i, i + 0x8000));
      return { width: d.width, height: d.height, b64: btoa(bin) };
    });
    return jsQR(Uint8ClampedArray.from(Buffer.from(px.b64, 'base64')), px.width, px.height)?.data;
  }).toBe(link);
});

test('AC-8: a number that is too short or too long shows an inline error and no link', async ({ page }) => {
  await page.getByTestId('wa-number').fill('12345');
  await expect(page.getByTestId('wa-error')).toContainText('7 to 15 digits');
  await expect(page.getByTestId('wa-number')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('wa-link')).toHaveCount(0);
  await page.getByTestId('wa-number').fill('1234567890123456');
  await expect(page.getByTestId('wa-error')).toBeVisible();
  await page.getByTestId('wa-number').fill('9876543210');
  await page.getByTestId('wa-country').fill('91');
  await expect(page.getByTestId('wa-link')).toHaveValue('https://wa.me/919876543210');
});

test('the copy button reports the result and leaves the link selected', async ({ page, context }) => {
  await page.getByTestId('wa-number').fill('919876543210');
  await page.getByTestId('wa-copy').click();
  await expect(page.getByTestId('wa-note')).toContainText(/Copied|selected/);
  const selected = await page.getByTestId('wa-link').evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd));
  expect(selected).toBe('https://wa.me/919876543210');
});

test('AC-9: the number and message are never sent anywhere', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('wa-number').fill('5559876543');
  await page.getByTestId('wa-message').fill('secret-msg-xyz');
  await expect(page.getByTestId('wa-link')).toHaveValue(/secret-msg-xyz/);
  expect(seen.filter((s) => /5559876543|secret-msg-xyz/.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin) && !s.startsWith('GET blob:'))).toEqual([]);
});
