import { test, expect, type Page } from '@playwright/test';
import jsQR from 'jsqr';

const PAGE = '/qr-code-generator/';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  // Server-rendered, so visible before the island hydrates; input typed before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

// Pixels cross the Playwright boundary as one base64 string: a number array of a million entries is slow enough to time out polls under load.
type Px = { width: number; height: number; b64: string };
const decodePx = (px: Px) => jsQR(Uint8ClampedArray.from(Buffer.from(px.b64, 'base64')), px.width, px.height)?.data ?? null;

/** Reads the pixels the tool actually shows. */
const canvasPixels = (page: Page): Promise<Px> => page.getByTestId('qr-canvas').evaluate((cv: HTMLCanvasElement) => {
  const c = cv.getContext('2d')!;
  const d = c.getImageData(0, 0, cv.width, cv.height);
  let bin = '';
  for (let i = 0; i < d.data.length; i += 0x8000) bin += String.fromCharCode(...d.data.subarray(i, i + 0x8000));
  return { width: d.width, height: d.height, b64: btoa(bin) };
});

/** Opens a downloaded file in a blank page (outside the site's own CSP) and returns its rendered pixels. */
async function renderFile(page: Page, bytes: Buffer, mime: string): Promise<Px> {
  const other = await page.context().newPage();
  try {
    return await other.evaluate(async ({ b64, type }) => {
      const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bin], { type }));
      const img = new Image();
      img.src = url;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
      c.drawImage(img, 0, 0);
      const d = c.getImageData(0, 0, cv.width, cv.height);
      let out = '';
      for (let i = 0; i < d.data.length; i += 0x8000) out += String.fromCharCode(...d.data.subarray(i, i + 0x8000));
      return { width: d.width, height: d.height, b64: btoa(out) };
    }, { b64: bytes.toString('base64'), type: mime });
  } finally { await other.close(); }
}

test('AC-1: a web address is decoded by a reader as exactly what was typed', async ({ page }) => {
  await page.getByTestId('qr-url').fill('https://example.org/path?a=1&b=é');
  await expect(page.getByTestId('qr-info')).toBeVisible();
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe('https://example.org/path?a=1&b=é');
});

test('AC-1: plain text works and the error-correction choice changes the code, not the content', async ({ page }) => {
  await page.getByTestId('kind-text').click();
  await page.getByTestId('qr-text').fill('Hello, नमस्ते 👍');
  await expect(page.getByTestId('qr-info')).toBeVisible();
  const widthNow = () => page.getByTestId('qr-canvas').evaluate((c: HTMLCanvasElement) => c.width);
  await expect.poll(widthNow).not.toBe(300); // the canvas is drawn just after the status text; 300 is the unset default
  const low = await canvasPixels(page);
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe('Hello, नमस्ते 👍');
  await page.getByTestId('qr-ecl').selectOption('H');
  await expect.poll(() => page.getByTestId('qr-canvas').evaluate((c: HTMLCanvasElement) => c.width)).not.toBe(low.width);
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe('Hello, नमस्ते 👍');
});

test('AC-2: Wi-Fi details give the WIFI: payload a phone offers to join, with special characters escaped', async ({ page }) => {
  await page.getByTestId('kind-wifi').click();
  await page.getByTestId('qr-ssid').fill('Cafe;Guest');
  await page.getByTestId('qr-pass').fill('pa:ss,word');
  await expect(page.getByTestId('qr-info')).toBeVisible();
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe('WIFI:T:WPA;S:Cafe\\;Guest;P:pa\\:ss\\,word;;');
  await page.getByTestId('qr-sec').selectOption('nopass');
  await expect(page.getByTestId('qr-pass')).toHaveCount(0);
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe('WIFI:T:nopass;S:Cafe\\;Guest;;');
});

test('AC-3: the downloaded PNG and SVG files open and scan to the same content', async ({ page }) => {
  await page.getByTestId('qr-url').fill('https://example.com/download-check');
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
  await expect(page.getByTestId('qr-svg')).toHaveAttribute('href', /^blob:/);
  for (const [id, name, mime] of [['qr-png', 'qr-code.png', 'image/png'], ['qr-svg', 'qr-code.svg', 'image/svg+xml']] as const) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(id).click()]);
    expect(dl.suggestedFilename()).toBe(name);
    const path = await dl.path();
    const bytes = (await import('node:fs')).readFileSync(path);
    if (mime === 'image/svg+xml') expect(bytes.toString('utf8')).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(decodePx(await renderFile(page, bytes, mime)), name).toBe('https://example.com/download-check');
  }
});

test('AC-3: the PNG size option changes the picture size', async ({ page }) => {
  await page.getByTestId('qr-url').fill('https://example.com/size');
  await page.getByTestId('qr-size').selectOption('256');
  await expect(page.getByTestId('qr-info')).toBeVisible();
  const width = () => page.getByTestId('qr-canvas').evaluate((c: HTMLCanvasElement) => c.width);
  await expect.poll(width).toBeLessThan(300);
  await page.getByTestId('qr-size').selectOption('1024');
  await expect.poll(width).toBeGreaterThan(900);
});

test('text too long for the chosen error correction is explained, and a lower level fixes it', async ({ page }) => {
  await page.getByTestId('kind-text').click();
  await page.getByTestId('qr-text').fill('x'.repeat(1500)); // fits at Medium, not at High
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
  await page.getByTestId('qr-ecl').selectOption('H');
  await expect(page.getByTestId('qr-error')).toContainText(/high error correction/i);
  await expect(page.getByTestId('qr-png')).toHaveCount(0);
  await page.getByTestId('qr-ecl').selectOption('L');
  await expect(page.getByTestId('qr-error')).toHaveCount(0);
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
});

test('text far past any limit is refused with the same explanation', async ({ page }) => {
  await page.getByTestId('kind-text').click();
  await page.getByTestId('qr-text').fill('x'.repeat(6000));
  await expect(page.getByTestId('qr-error')).toBeVisible();
  await expect(page.getByTestId('qr-png')).toHaveCount(0);
});

test('a Wi-Fi code with no password says so', async ({ page }) => {
  await page.getByTestId('kind-wifi').click();
  await page.getByTestId('qr-ssid').fill('Cafe');
  await expect(page.getByTestId('qr-nopass')).toBeVisible();
  await page.getByTestId('qr-pass').fill('secret');
  await expect(page.getByTestId('qr-nopass')).toHaveCount(0);
});

test('a warning to test the printed code is shown with every code', async ({ page }) => {
  await expect(page.getByTestId('qr-warn')).toHaveCount(0);
  await page.getByTestId('qr-url').fill('https://example.com');
  await expect(page.getByTestId('qr-warn')).toContainText(/test the code with a phone/i);
});

test('AC-4: making codes sends no request that carries what was typed', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('qr-url').fill('https://secret-host-xyz.example/token-123');
  await page.getByTestId('kind-wifi').click();
  await page.getByTestId('qr-ssid').fill('secret-ssid-xyz');
  await page.getByTestId('qr-pass').fill('secret-pass-xyz');
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
  expect(seen.filter((s) => /secret-(host|ssid|pass)-xyz|token-123/.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin) && !s.startsWith('GET blob:'))).toEqual([]);
});

test('FEATURE-066 AC-1: the mode toggle lists Web address, Text, Wi-Fi, vCard and UPI', async ({ page }) => {
  const labels = await page.locator('[data-testid^="kind-"]').allTextContents();
  expect(labels).toEqual(['Web address', 'Text', 'Wi-Fi', 'vCard', 'UPI']);
});

test('FEATURE-066 AC-2/12: a vCard code decodes to the contact block and follows error correction and size', async ({ page }) => {
  await page.getByTestId('kind-vcard').click();
  await expect(page.getByTestId('qr-empty')).toContainText(/name or an organisation/);
  await page.getByTestId('qr-vc-first').fill('Asha');
  await page.getByTestId('qr-vc-last').fill('Rao');
  await page.getByTestId('qr-vc-phone').fill('+919876543210');
  await page.getByTestId('qr-vc-email').fill('a@x.com');
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
  const expected = 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Rao;Asha;;;\r\nFN:Asha Rao\r\nTEL:+919876543210\r\nEMAIL:a@x.com\r\nEND:VCARD';
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe(expected);
  const width = () => page.getByTestId('qr-canvas').evaluate((c: HTMLCanvasElement) => c.width);
  const before = await width();
  await page.getByTestId('qr-ecl').selectOption('H');
  await expect.poll(width).not.toBe(before);
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe(expected);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('qr-svg').click()]);
  const bytes = (await import('node:fs')).readFileSync((await dl.path())!);
  expect(decodePx(await renderFile(page, bytes, 'image/svg+xml'))).toBe(expected);
});

test('FEATURE-066 AC-4/5/12: a UPI code decodes to the payment link, bad input shows linked errors and no code', async ({ page }) => {
  await page.getByTestId('kind-upi').click();
  await page.getByTestId('qr-upi-pa').fill('shopupi');
  await page.getByTestId('qr-upi-pn').fill('Raj Store');
  await expect(page.getByTestId('qr-upi-pa-err')).toBeVisible();
  await expect(page.getByTestId('qr-upi-pa')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('qr-upi-pa')).toHaveAttribute('aria-describedby', 'qr-upi-pa-err');
  await expect(page.getByTestId('qr-canvas')).toBeHidden();
  await page.getByTestId('qr-upi-pa').fill('shop@upi');
  await page.getByTestId('qr-upi-am').fill('1,250');
  await expect(page.getByTestId('qr-upi-am-err')).toContainText('without commas');
  await expect(page.getByTestId('qr-png')).toHaveCount(0);
  await page.getByTestId('qr-upi-am').fill('250.50');
  await page.getByTestId('qr-upi-tn').fill('Order 12');
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
  const expected = 'upi://pay?pa=shop%40upi&pn=Raj%20Store&am=250.50&cu=INR&tn=Order%2012';
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe(expected);
  await page.getByTestId('qr-size').selectOption('256');
  await expect.poll(() => page.getByTestId('qr-canvas').evaluate((c: HTMLCanvasElement) => c.width)).toBeLessThan(300);
  await expect.poll(async () => decodePx(await canvasPixels(page))).toBe(expected);
});

test('FEATURE-066 AC-9: vCard and UPI details are never sent anywhere', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('kind-vcard').click();
  await page.getByTestId('qr-vc-first').fill('secretname-xyz');
  await page.getByTestId('qr-vc-phone').fill('5550001234');
  await page.getByTestId('kind-upi').click();
  await page.getByTestId('qr-upi-pa').fill('secretid-xyz@upi');
  await page.getByTestId('qr-upi-pn').fill('Secret Shop');
  await expect(page.getByTestId('qr-png')).toHaveAttribute('href', /^blob:/);
  expect(seen.filter((s) => /secretname-xyz|5550001234|secretid-xyz|Secret(%20|\+| )Shop/.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin) && !s.startsWith('GET blob:'))).toEqual([]);
});
