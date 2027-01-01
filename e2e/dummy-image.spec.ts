import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
import { unzipSync } from 'fflate';
import { jpgSegments, pngChunks } from '../tests/helpers/image-structure';
import { watchNetwork } from './ui/helpers';

// FEATURE-082. Files are checked by decoding them (sharp, or the browser under test) and by reading their structure with code that shares
// nothing with the site.
const MB = 1024 * 1024;
type Shape = [number, number];

async function ready(page: Page) {
  await page.goto('/dummy-image-generator/');
  // Server-rendered, so visible before the island hydrates; typing before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}
async function setSize(page: Page, w: number | string, h: number | string) {
  await page.getByTestId('main-w').fill(String(w));
  await page.getByTestId('main-h').fill(String(h));
}
async function add(page: Page, ...sizes: Shape[]) {
  for (const [w, h] of sizes) {
    await page.getByTestId('next-w').fill(String(w));
    await page.getByTestId('next-h').fill(String(h));
    await page.getByTestId('add').click();
  }
}
async function exact(page: Page, amount: string | number, unit: 'bytes' | 'KB' | 'MB') {
  await page.getByTestId('exact-on').check();
  await page.getByTestId('exact-unit').selectOption(unit);
  await page.getByTestId('exact-amount').fill(String(amount));
}
async function press(page: Page, button: Locator) {
  const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: dl.suggestedFilename(), bytes: new Uint8Array(fs.readFileSync((await dl.path())!)) };
}
const download = (page: Page) => press(page, page.getByTestId('download'));
async function downloadSet(page: Page) {
  const { name, bytes } = await press(page, page.getByTestId('download-zip'));
  return { name, files: unzipSync(bytes) };
}
/** Presses a button that must fail: waits for the message and reports the downloads seen until then. */
async function refused(page: Page, id: string) {
  const downloads: string[] = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  await page.getByTestId(id).click();
  await expect(page.getByTestId('failure')).toBeVisible();
  await expect(page.getByTestId(id)).toBeEnabled(); // the page stays usable
  expect(downloads).toEqual([]);
  return (await page.getByTestId('failure').textContent())!;
}
const raw = async (bytes: Uint8Array) => {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)];
  return { data, w: info.width, h: info.height, format: (await sharp(bytes).metadata()).format, at };
};
const dims = async (bytes: Uint8Array) => { const m = await sharp(bytes).metadata(); return [m.format, m.width, m.height]; };

/** Opens two files as pictures in the browser under test and compares every pixel. */
async function compareInBrowser(page: Page, a: Uint8Array, b: Uint8Array, mime: string) {
  const files: Record<string, Uint8Array> = { a, b };
  await page.route('**/__made/*', (r) => r.fulfill({ contentType: mime, body: Buffer.from(files[r.request().url().slice(-1)]) }));
  return page.evaluate(async () => {
    const read = async (name: string) => {
      const img = new Image();
      img.src = `/__made/${name}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      return { w: c.width, h: c.height, px: ctx.getImageData(0, 0, c.width, c.height).data };
    };
    const [x, y] = [await read('a'), await read('b')];
    let different = 0;
    for (let i = 0; i < x.px.length; i++) if (x.px[i] !== y.px[i]) different++;
    return { sizes: [[x.w, x.h], [y.w, y.h]], different, colours: new Set(new Uint32Array(x.px.buffer)).size };
  });
}
/** Records the text drawn on the preview. */
const watchPreviewText = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { drawn: string };
  const { fillText, fillRect } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.fillRect = function (...a) { if (this.canvas.isConnected) w.drawn = ''; return fillRect.apply(this, a); };
  CanvasRenderingContext2D.prototype.fillText = function (...a) { if (this.canvas.isConnected) w.drawn += a[0]; return fillText.apply(this, a); };
});
const previewText = (page: Page) => page.evaluate(() => (window as unknown as { drawn: string }).drawn);

test('AC-1: a 300 by 250 PNG in #336699 has that name, size and colour in every corner', async ({ page }) => {
  await ready(page);
  await setSize(page, 300, 250);
  await page.getByTestId('bg-hex').fill('#336699');
  await page.getByTestId('format-png').click();
  const { name, bytes } = await download(page);
  expect(name).toBe('dummy-300x250.png');
  pngChunks(bytes);
  const p = await raw(bytes);
  expect([p.format, p.w, p.h]).toEqual(['png', 300, 250]);
  for (const [x, y] of [[0, 0], [299, 0], [0, 249], [299, 249]]) expect(p.at(x, y)).toEqual([0x33, 0x66, 0x99]);
  await expect(page.getByTestId('saved')).toContainText(`Saved dummy-300x250.png`);
  await expect(page.getByTestId('saved')).toContainText(`${bytes.length.toLocaleString('en-US')} bytes`);
});

test('AC-2, EC-3: the preview shows the size as its text, and follows the size; spaces count as no text', async ({ page }) => {
  await watchPreviewText(page);
  await ready(page);
  await setSize(page, 300, 250);
  await expect.poll(() => previewText(page)).toBe('300 × 250');
  await setSize(page, 728, 90);
  await expect.poll(() => previewText(page)).toBe('728 × 90');
  await expect(page.getByTestId('preview')).toHaveAttribute('aria-label', /728 by 90 pixels, with the text 728 × 90/);
  await page.getByTestId('text').fill('Sale');
  await expect.poll(() => previewText(page)).toBe('Sale');
  await page.getByTestId('text').fill('    ');
  await expect.poll(() => previewText(page)).toBe('728 × 90');
});

/** The box around every pixel that is not the background, and whether the text colour itself occurs. */
async function textBox(bytes: Uint8Array, bg: number[], fg: number[]) {
  const p = await raw(bytes);
  let [l, t, r, b, exactly] = [p.w, p.h, -1, -1, 0];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const i = (y * p.w + x) * 3;
    if (p.data[i] === bg[0] && p.data[i + 1] === bg[1] && p.data[i + 2] === bg[2]) continue;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
    if (p.data[i] === fg[0] && p.data[i + 1] === fg[1] && p.data[i + 2] === fg[2]) exactly++;
  }
  return { left: l, top: t, right: p.w - 1 - r, bottom: p.h - 1 - b, exactly };
}

test('AC-3: "Hero MOTH" is drawn in white, centred and inside the image on all four sides', async ({ page }) => {
  await ready(page);
  await setSize(page, 600, 200);
  await page.getByTestId('bg-colour').fill('#112233'); // the picker this time
  await page.getByTestId('fg-hex').fill('#ffffff');
  await page.getByTestId('text').fill('Hero MOTH'); // the same symmetric letter at both ends, so the sides are equal in every font
  const box = await textBox((await download(page)).bytes, [0x11, 0x22, 0x33], [255, 255, 255]);
  expect(box.exactly).toBeGreaterThan(100);
  for (const side of [box.left, box.top, box.right, box.bottom]) expect(side).toBeGreaterThan(5);
  expect(Math.abs(box.left - box.right)).toBeLessThanOrEqual(3);
});

test('EC-2: 100 characters, and one word of 100 letters, stay inside a small image', async ({ page }) => {
  await ready(page);
  await setSize(page, 300, 250);
  await page.getByTestId('bg-hex').fill('#000');
  await page.getByTestId('fg-hex').fill('#fff');
  for (const text of ['The quick brown fox jumps over the lazy dog and then sleeps in the warm sun for a whole long day, gj', 'W'.repeat(100)]) {
    expect(text).toHaveLength(100);
    await page.getByTestId('text').fill(text);
    await expect(page.getByTestId('no-fit')).toHaveCount(0);
    const box = await textBox((await download(page)).bytes, [0, 0, 0], [255, 255, 255]);
    expect(box.exactly).toBeGreaterThan(100);
    for (const side of [box.left, box.top, box.right, box.bottom]) expect(side).toBeGreaterThan(2);
  }
});

test('AC-4: with the text off every pixel has the background colour', async ({ page }) => {
  await ready(page);
  await page.getByTestId('bg-hex').fill('#336699');
  await page.getByTestId('text-on').uncheck();
  const p = await raw((await download(page)).bytes);
  expect(p.data.length).toBe(300 * 250 * 3);
  expect(p.data.every((v, i) => v === [0x33, 0x66, 0x99][i % 3])).toBe(true);
});

test('EC-1, EC-5: an image too small for text is made without it and says so; text in the background colour gets a note', async ({ page }) => {
  await ready(page);
  await page.getByTestId('bg-hex').fill('#336699');
  for (const [w, h] of [[1, 1], [20, 10]]) {
    await setSize(page, w, h);
    await expect(page.getByTestId('no-fit')).toContainText('did not fit');
    const p = await raw((await download(page)).bytes);
    expect([p.w, p.h]).toEqual([w, h]);
    await expect(page.getByTestId('status')).toContainText(`Saved dummy-${w}x${h}.png`);
    await expect(page.getByTestId('status')).toContainText('The text did not fit and was left out.');
    expect(p.data.every((v, i) => v === [0x33, 0x66, 0x99][i % 3])).toBe(true);
  }
  await setSize(page, 300, 250);
  await expect(page.getByTestId('no-fit')).toHaveCount(0);
  await expect(page.getByTestId('same-colour')).toHaveCount(0);
  await page.getByTestId('fg-hex').fill('369');
  await expect(page.getByTestId('same-colour')).toContainText('not be visible');
  await expect(page.getByTestId('download')).toBeEnabled();
});

test('a colour that is not a hex code is refused beside its field', async ({ page }) => {
  await ready(page);
  await page.getByTestId('bg-hex').fill('blue');
  await expect(page.getByTestId('bg-error')).toContainText('#336699');
  await expect(page.getByTestId('download')).toBeDisabled();
  await page.getByTestId('bg-hex').fill('#00f');
  await expect(page.getByTestId('bg-error')).toHaveCount(0);
  await expect(page.getByTestId('download')).toBeEnabled();
});

test('AC-5: picking 1200 × 630 from the common sizes fills both fields and gives the preview that shape', async ({ page }) => {
  await ready(page);
  await page.getByTestId('main-common').selectOption('1200 × 630');
  await expect(page.getByTestId('main-w')).toHaveValue('1200');
  await expect(page.getByTestId('main-h')).toHaveValue('630');
  await expect.poll(async () => { const b = (await page.getByTestId('preview').boundingBox())!; return Math.abs(b.width / b.height - 1200 / 630); }).toBeLessThan(0.02);
});

test('AC-6: a 1200 by 630 JPG is a valid JPG of that size', async ({ page }) => {
  await ready(page);
  await setSize(page, 1200, 630);
  await page.getByTestId('format-jpg').click();
  const { name, bytes } = await download(page);
  expect(name).toBe('dummy-1200x630.jpg');
  jpgSegments(bytes);
  expect(await dims(bytes)).toEqual(['jpeg', 1200, 630]);
});

test('AC-7: a set of three is one ZIP with exactly those three images, each with its own size as text', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { texts: string[] };
    w.texts = [];
    const { fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (...a) { if (!this.canvas.isConnected) w.texts.push(`${this.canvas.width}x${this.canvas.height}: ${a[0]}`); return fillText.apply(this, a); };
  });
  await ready(page);
  await setSize(page, 300, 250);
  await add(page, [728, 90], [1080, 1080]);
  const { name, files } = await downloadSet(page);
  expect(name).toBe('dummy-images.zip');
  expect(Object.keys(files)).toEqual(['dummy-300x250.png', 'dummy-728x90.png', 'dummy-1080x1080.png']);
  for (const [n, bytes] of Object.entries(files)) expect(await dims(bytes)).toEqual(['png', ...n.match(/\d+/g)!.map(Number)]);
  expect(await page.evaluate(() => (window as unknown as { texts: string[] }).texts)).toEqual(['300x250: 300 × 250', '728x90: 728 × 90', '1080x1080: 1080 × 1080']);
  await setSize(page, 728, 90); // now the same as one of the set
  await expect(page.getByTestId('download-zip')).toContainText('all 2 images');
  expect(Object.keys((await downloadSet(page)).files)).toEqual(['dummy-728x90.png', 'dummy-1080x1080.png']);
});

test('AC-8, EC-4: a 21st size and a size already in the set are not added, and the page says why', async ({ page }) => {
  await ready(page);
  const items = page.getByTestId('set').getByRole('listitem');
  await add(page, [728, 90], [728, 90]);
  await expect(page.getByTestId('add-error')).toContainText('728 × 90 is already in the set');
  await expect(page.getByTestId('status')).toContainText('already in the set');
  await expect(items).toHaveCount(2);
  await add(page, [300, 250]);
  await expect(page.getByTestId('add-error')).toContainText('300 × 250 is already in the set');
  await add(page, ...Array.from({ length: 18 }, (_, i): Shape => [50, i + 1]));
  await expect(items).toHaveCount(20);
  await add(page, [60, 60]);
  await expect(page.getByTestId('add-error')).toContainText('20 images is the most');
  await expect(items).toHaveCount(20);
  expect(Object.keys((await downloadSet(page)).files)).toHaveLength(20);
  await setSize(page, 728, 90); // repeats one of the set, so 19 different images are left and one more fits
  await add(page, [60, 60]);
  await expect(page.getByTestId('status')).toContainText('60 × 60 added. 20 images in the set. The second 728 × 90 was taken off the list to make room.');
  await expect(items).toHaveCount(20);
});

test('AC-9: a JPG of exactly 5 MB opens in this browser with the same pixels as the one without filler', async ({ page }) => {
  await ready(page);
  await setSize(page, 1200, 630);
  await page.getByTestId('format-jpg').click();
  const plain = await download(page);
  await exact(page, 5, 'MB');
  await expect(page.getByTestId('exact-bytes')).toContainText('5,242,880 bytes');
  const big = await download(page);
  expect(big.name).toBe('dummy-1200x630.jpg');
  expect(big.bytes.length).toBe(5_242_880);
  await expect(page.getByTestId('saved')).toContainText('5,242,880 bytes');
  const picture = (b: Uint8Array) => jpgSegments(b).filter((s) => s.type !== 'fe').map((s) => s.data.toString('base64'));
  expect(picture(big.bytes)).toEqual(picture(plain.bytes));
  const seen = await compareInBrowser(page, big.bytes, plain.bytes, 'image/jpeg');
  expect(seen.sizes).toEqual([[1200, 630], [1200, 630]]);
  expect(seen.colours).toBeGreaterThan(2); // a real picture was compared, not two blank ones
  expect(seen.different).toBe(0);
});

test('AC-10: a PNG of exactly 200,001 bytes has correct checksums and the same pixels', async ({ page }) => {
  await ready(page);
  await setSize(page, 1200, 630);
  const plain = await download(page);
  await exact(page, 200_001, 'bytes');
  const big = await download(page);
  expect(big.bytes.length).toBe(200_001);
  expect(pngChunks(big.bytes).map((c) => c.type).slice(-2)).toEqual(['fiLl', 'IEND']); // pngChunks also compares every checksum
  const seen = await compareInBrowser(page, big.bytes, plain.bytes, 'image/png');
  expect(seen.sizes).toEqual([[1200, 630], [1200, 630]]);
  expect(seen.colours).toBeGreaterThan(2);
  expect(seen.different).toBe(0);
});

test('AC-11: every image of a set has the exact size', async ({ page }) => {
  await ready(page);
  await add(page, [728, 90], [1080, 1080]);
  await exact(page, 1, 'MB');
  for (const format of ['png', 'jpg'] as const) {
    await page.getByTestId(`format-${format}`).click();
    const { files } = await downloadSet(page);
    expect(Object.keys(files)).toEqual(['300x250', '728x90', '1080x1080'].map((s) => `dummy-${s}.${format}`));
    for (const [n, bytes] of Object.entries(files)) {
      expect(bytes.length, n).toBe(MB);
      if (format === 'png') pngChunks(bytes); else jpgSegments(bytes);
      expect((await dims(bytes)).slice(1), n).toEqual(n.match(/\d+/g)!.map(Number));
    }
  }
});

for (const [format, least] of [['png', 12], ['jpg', 4]] as const) {
  test(`AC-12, EC-6, EC-7: ${format}: too small is refused with the smallest size, that size works, and a few bytes more names the nearest sizes`, async ({ page }) => {
    await ready(page);
    await page.getByTestId(`format-${format}`).click();
    const plain = (await download(page)).bytes;
    const n = plain.length, text = (v: number) => v.toLocaleString('en-US');
    await exact(page, n - 1, 'bytes');
    expect(await refused(page, 'download')).toMatch(new RegExp(`300 × 250.*smallest size that works for it is ${text(n)} bytes`));
    await page.getByTestId('exact-amount').fill(String(n));
    await expect(page.getByTestId('failure')).toHaveCount(0);
    expect(Buffer.from((await download(page)).bytes).equals(plain)).toBe(true);
    await page.getByTestId('exact-amount').fill(String(n + least - 1));
    expect(await refused(page, 'download')).toContain(`nearest sizes that work are ${text(n)} and ${text(n + least)} bytes`);
    await page.getByTestId('exact-amount').fill(String(n + least));
    expect((await download(page)).bytes.length).toBe(n + least);
  });
}

test('AC-13, EC-8: turning the exact size on shows the note about filler, and the byte count of a decimal', async ({ page }) => {
  await ready(page);
  await expect(page.getByTestId('filler-note')).toHaveCount(0);
  await exact(page, '1.5', 'MB');
  await expect(page.getByTestId('exact-bytes')).toContainText('exactly 1,572,864 bytes');
  const note = page.getByTestId('filler-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('filler data that does not change the picture');
  await expect(note).toContainText('test files, not for photos you send to a real form');
});

test('AC-14: sizes outside the limits are refused beside the fields and nothing can be downloaded', async ({ page }) => {
  await ready(page);
  await add(page, [728, 90]);
  for (const [w, h, message] of [['0', '250', '1 to 16,384 px'], ['16385', '250', '1 to 16,384 px'], ['12.5', '250', '1 to 16,384 px'], ['5000', '5000', 'at most 16,000,000 pixels']]) {
    await setSize(page, w, h);
    await expect(page.getByTestId('size-error')).toContainText(message);
    await expect(page.getByTestId('main-w')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('main-w')).toHaveAttribute('aria-describedby', 'main-error');
    await expect(page.getByTestId('download')).toBeDisabled();
    await expect(page.getByTestId('download-zip')).toBeDisabled();
  }
  await setSize(page, 300, 250);
  await expect(page.getByTestId('size-error')).toHaveCount(0);
  await expect(page.getByTestId('download')).toBeEnabled();
  await add(page, [0, 5]);
  await expect(page.getByTestId('add-error')).toContainText('1 to 16,384 px');
  await expect(page.getByTestId('set').getByRole('listitem')).toHaveCount(2);
});

test('AC-15: 51 MB is refused for any download, three images of 40 MB only for the ZIP', async ({ page }) => {
  await ready(page);
  await add(page, [728, 90], [1080, 1080]);
  await exact(page, 51, 'MB');
  await expect(page.getByTestId('exact-error')).toContainText('at most 50 MB');
  await expect(page.getByTestId('download')).toBeDisabled();
  await expect(page.getByTestId('download-zip')).toBeDisabled();
  await page.getByTestId('exact-amount').fill('40');
  await expect(page.getByTestId('exact-error')).toHaveCount(0);
  await expect(page.getByTestId('zip-error')).toContainText('at most 100 MB');
  await expect(page.getByTestId('download-zip')).toBeDisabled();
  await expect(page.getByTestId('download')).toBeEnabled();
  await page.getByRole('button', { name: 'Remove 728 × 90' }).click(); // two of 40 MB fit
  await expect(page.getByTestId('zip-error')).toHaveCount(0);
  await expect(page.getByTestId('download-zip')).toBeEnabled();
});

test('AC-16: offline, one image and a set still download and nothing is requested', async ({ page, context, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await ready(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  const requests: string[] = [];
  page.on('request', (r) => { if (/^(https?|wss?):/.test(r.url())) requests.push(r.url()); });
  await add(page, [728, 90]);
  await exact(page, 100, 'KB');
  expect((await download(page)).bytes.length).toBe(102_400);
  expect(Object.keys((await downloadSet(page)).files)).toHaveLength(2);
  expect(requests).toEqual([]);
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});

test('AC-17: a search for "placeholder image" on the tools page finds this tool', async ({ page }) => {
  await page.goto('/tools/');
  const box = page.getByRole('searchbox', { name: 'Search tools' });
  await expect(box).toBeVisible();
  for (const q of ['placeholder image', 'dummy image']) {
    await box.fill(q);
    await expect(page.locator('[data-tool-card]:not([hidden]) a')).toHaveCount(1);
    await expect(page.locator('[data-tool-card]:not([hidden]) a')).toHaveAttribute('href', '/dummy-image-generator/');
  }
});

test('AC-18: with only a keyboard a size is set, another added and removed, and the image downloaded, each step in sight and announced', async ({ page, browserName }) => {
  await ready(page);
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'; // Safari on a Mac skips buttons with plain Tab
  const status = page.getByTestId('status');
  const focusSeen = (l: Locator) => expect.poll(() => l.evaluate((el) => { const s = getComputedStyle(el); return el === document.activeElement && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; })).toBe(true);
  const go = async (l: Locator, back = false) => {
    for (let i = 0; i < 60 && !(await l.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(back ? `Shift+${tab}` : tab);
    await focusSeen(l);
  };
  const type = async (id: string, value: string) => { await go(page.getByTestId(id)); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(value); };
  await type('main-w', '640');
  await type('main-h', '480');
  await expect(status).toContainText('640 by 480 pixels');
  await type('next-w', '728');
  await type('next-h', '90');
  await go(page.getByTestId('add'));
  await page.keyboard.press('Space');
  await expect(status).toContainText('728 × 90 added. 2 images in the set.');
  await focusSeen(page.getByTestId('add'));
  await go(page.getByTestId('next-w'), true);
  await page.keyboard.type('50');
  await type('next-h', '60');
  await page.keyboard.press('Enter');
  await expect(status).toContainText('50 × 60 added. 3 images in the set.');
  await go(page.getByRole('button', { name: 'Remove 728 × 90' }));
  await page.keyboard.press('Enter');
  await expect(status).toContainText('728 × 90 removed. 2 images in the set.');
  await focusSeen(page.getByRole('button', { name: 'Remove 50 × 60' })); // the next one takes the focus
  await page.keyboard.press('Enter');
  await expect(status).toContainText('50 × 60 removed. 1 image in the set.');
  await focusSeen(page.getByTestId('next-w')); // none is left
  await go(page.getByTestId('download'), true);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(dl.suggestedFilename()).toBe('dummy-640x480.png');
  await expect(status).toContainText('Saved dummy-640x480.png');
  await focusSeen(page.getByTestId('download')); // the button was disabled for a moment and has the focus again
});

test('ER-1: when the browser gives no picture or a blank one, nothing is saved, a smaller size is suggested and the page still works', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mode: string };
    const { toBlob } = HTMLCanvasElement.prototype;
    const { fillRect } = CanvasRenderingContext2D.prototype;
    HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { if (w.mode === 'null') cb(null); else if (w.mode === 'throw') throw new Error('out of memory'); else toBlob.call(this, cb, ...a); };
    CanvasRenderingContext2D.prototype.fillRect = function (...a) { if (w.mode !== 'blank' || this.canvas.isConnected) fillRect.apply(this, a); };
  });
  await ready(page);
  for (const mode of ['null', 'throw', 'blank', '']) {
    await page.evaluate((m) => { (window as unknown as { mode: string }).mode = m; }, mode);
    if (mode) expect(await refused(page, 'download')).toMatch(/could not make the 300 × 250 image.*smaller/);
    else expect((await download(page)).name).toBe('dummy-300x250.png');
  }
  await expect(page.getByTestId('failure')).toHaveCount(0);
});

test('ER-2: one image of a set that fails or cannot reach the size stops the ZIP and is named', async ({ page }) => {
  await page.addInitScript(() => {
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { if (this.width === 728) cb(null); else toBlob.call(this, cb, ...a); };
  });
  await ready(page);
  await setSize(page, 40, 40);
  await add(page, [728, 90]);
  expect(await refused(page, 'download-zip')).toContain('728 × 90');
  const [button, message] = [await page.getByTestId('download-zip').boundingBox(), await page.getByTestId('failure').boundingBox()];
  expect(message!.y - (button!.y + button!.height)).toBeLessThan(40); // beside the button that was pressed, not at the other one
  await page.getByRole('button', { name: 'Remove 728 × 90' }).click();
  await add(page, [1600, 1600]);
  const small = (await download(page)).bytes.length;
  await exact(page, small + 100, 'bytes'); // enough for the 40 × 40 image, not for the large one
  expect(await refused(page, 'download-zip')).toMatch(/1600 × 1600 image cannot be that small/);
});

test('EC-1: an image of a set that is too small for its text is named after the download', async ({ page }) => {
  await ready(page);
  await add(page, [20, 10], [728, 90]);
  const { files } = await downloadSet(page);
  expect(new Set((await raw(files['dummy-20x10.png'])).data).size).toBe(3); // the background only
  await expect(page.getByTestId('saved')).toContainText('The text did not fit on 20 × 10 and was left out there.');
  await expect(page.getByTestId('status')).toContainText('did not fit on 20 × 10');
});

test('messages stay true when the settings change: the set count, a refused size, the preview label and a late failure', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { held: (() => void) | null; hold: boolean };
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (...a) { if (w.hold) w.held = () => toBlob.apply(this, a); else toBlob.apply(this, a); };
  });
  await ready(page);
  await add(page, [300, 250]);
  await expect(page.getByTestId('add-error')).toContainText('already in the set');
  await setSize(page, 640, 480);
  await expect(page.getByTestId('add-error')).toHaveCount(0);
  await add(page, [728, 90]);
  await setSize(page, 728, 90); // repeats the one just added
  await add(page, [50, 50]);
  await expect(page.getByTestId('status')).toContainText('50 × 50 added. 2 images in the set.');

  await page.getByTestId('fg-hex').fill('blue');
  await expect(page.getByTestId('preview')).toHaveAttribute('aria-label', /without text/);
  await page.getByTestId('fg-hex').fill('#111');

  await exact(page, 10, 'bytes');
  await page.evaluate(() => { (window as unknown as { hold: boolean }).hold = true; });
  await page.getByTestId('download').click();
  await page.waitForFunction(() => !!(window as unknown as { held: unknown }).held);
  await page.getByTestId('exact-amount').fill('500000');
  await expect(page.getByTestId('exact-bytes')).toContainText('500,000');
  await page.evaluate(() => (window as unknown as { held: () => void }).held());
  await expect(page.getByTestId('failure')).toContainText('With the settings from before your last change');
});

test('a download announced right after a size change is not replaced by the waiting preview message', async ({ page }) => {
  await page.clock.install();
  await ready(page);
  await setSize(page, 640, 480);
  await download(page);
  await expect(page.getByTestId('status')).toContainText('Saved dummy-640x480.png');
  await page.clock.runFor(5_000);
  await expect(page.getByTestId('status')).toContainText('Saved dummy-640x480.png');
});

test('ER-3: a set uses the settings from when the button was pressed, and both buttons wait until it is done', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { held: Array<() => void>; open: boolean };
    w.held = []; w.open = false;
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (...a) { const go = () => toBlob.apply(this, a); if (w.open) go(); else w.held.push(go); };
  });
  await ready(page);
  await page.getByTestId('bg-hex').fill('#336699');
  await add(page, [728, 90]);
  const waiting = page.waitForEvent('download');
  await page.getByTestId('download-zip').click();
  await page.waitForFunction(() => (window as unknown as { held: unknown[] }).held.length === 1); // the first image is being made
  await expect(page.getByTestId('download')).toBeDisabled();
  await expect(page.getByTestId('download-zip')).toBeDisabled();
  await page.getByTestId('bg-hex').fill('#ff0000');
  await page.getByTestId('format-jpg').click();
  await setSize(page, 500, 500);
  await exact(page, 1, 'MB');
  await page.getByRole('button', { name: 'Remove 728 × 90' }).click();
  await page.evaluate(() => { const w = window as unknown as { held: Array<() => void>; open: boolean }; w.open = true; w.held.forEach((go) => go()); });
  const files = unzipSync(new Uint8Array(fs.readFileSync((await (await waiting).path())!)));
  expect(Object.keys(files)).toEqual(['dummy-300x250.png', 'dummy-728x90.png']);
  for (const bytes of Object.values(files)) {
    expect(bytes.length).toBeLessThan(MB);
    expect((await raw(bytes)).at(0, 0)).toEqual([0x33, 0x66, 0x99]);
  }
  await expect(page.getByTestId('download')).toBeEnabled();
});

test('the memory of a saved file is given back', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const w = window as unknown as { open: Set<string>; made: number };
    w.open = new Set(); w.made = 0;
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = (o) => { const u = createObjectURL.call(URL, o); w.open.add(u); w.made++; return u; };
    URL.revokeObjectURL = (u) => { w.open.delete(u); revokeObjectURL.call(URL, u); };
  });
  await ready(page);
  await add(page, [728, 90]);
  await download(page);
  await downloadSet(page);
  await page.clock.runFor(11_000);
  expect(await page.evaluate(() => { const w = window as unknown as { open: Set<string>; made: number }; return [w.made, w.open.size]; })).toEqual([2, 0]);
});
