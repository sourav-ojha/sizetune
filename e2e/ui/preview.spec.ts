import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { cancelRunInSameTask, NOISE, bombPng, browserRssMb, exifTiff, flatPng, isChromium, bytesOf, file, openTool, pick, pngWithExif, resize, writeBigPng, chooseFormat, setLimit, typeLimitNow } from './helpers';

test.describe('previews never undo the engine’s memory-safe decode (F1)', () => {
  test('a 9000x9000 RGBA PNG (81 MP) is accepted from its header: no decode on the main thread, bounded memory', async ({ page }) => {
    test.setTimeout(120_000);
    const big = await writeBigPng(9000, 9000);
    try {
      await openTool(page);
      await page.evaluate(() => { (window as any).__urls = 0; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = (b: any) => { (window as any).__urls++; return o(b); }; });
      await page.getByTestId('target').fill(''); // no valid size yet: nothing resizes by itself, so only the pick is measured
      const before = await browserRssMb(page);
      await page.getByTestId('file').setInputFiles(big);
      await expect(page.getByTestId('file-info')).toContainText('9,000 × 9,000 px', { timeout: 30_000 });
      await expect(page.getByTestId('form-invalid')).toBeVisible();
      await expect(page.getByTestId('no-preview')).toBeVisible(); // beyond the preview decode limit: no preview at all
      await page.waitForTimeout(1500);
      const delta = (await browserRssMb(page)) - before;
      console.log(`81 MP pick: RSS delta ${Math.round(delta)} MB`);
      if (isChromium(page)) expect(delta, 'RSS growth while picking an 81 MP PNG').toBeLessThan(150);
      else test.info().annotations.push({ type: 'rss-bound-skipped', description: 'process RSS needs CDP (Chromium only); the no-preview and URL-count assertions above still run' });
      // the only object URL is the (never decoded) original
      expect(await page.evaluate(() => (window as any).__urls)).toBe(1);
      // and it can still be resized by the engine
      await setLimit(page, 100);
      await resize(page);
      expect(await bytesOf(page)).toBeLessThanOrEqual(100_000);
    } finally { fs.rmSync(big, { force: true }); }
  });

  test('a 6000x6000 PNG (36 MP) gets a reduced thumbnail (<= 1024 px), not a full-size preview', async ({ page }) => {
    test.setTimeout(120_000);
    const big = await writeBigPng(6000, 6000);
    try {
      await openTool(page);
      const before = await browserRssMb(page);
      await page.getByTestId('file').setInputFiles(big);
      await expect(page.getByTestId('preview')).toBeVisible({ timeout: 30_000 });
      const nat = await page.getByTestId('preview').evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
      expect(Math.max(...nat)).toBeLessThanOrEqual(1024);
      expect(nat[0] / nat[1]).toBeCloseTo(1, 1);
      await expect(page.getByTestId('file-info')).toContainText('6,000 × 6,000 px');
      await page.waitForTimeout(1500);
      const delta = (await browserRssMb(page)) - before;
      console.log(`36 MP pick: RSS delta ${Math.round(delta)} MB`);
      if (isChromium(page)) expect(delta, 'RSS growth while previewing a 36 MP PNG').toBeLessThan(300);
      else test.info().annotations.push({ type: 'rss-bound-skipped', description: 'process RSS needs CDP (Chromium only); the thumbnail-size assertions above still run' });
    } finally { fs.rmSync(big, { force: true }); }
  });

  test('a 400 MP-header PNG is rejected at pick with a friendly message, before any object URL or decode', async ({ page }) => {
    await page.addInitScript(() => { (window as any).__urls = 0; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = (b: any) => { (window as any).__urls++; return o(b); }; });
    await openTool(page);
    const before = await page.evaluate(() => (window as any).__urls);
    await page.getByTestId('file').setInputFiles(file('bomb.png', bombPng(20000, 20000)));
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('too many pixels');
    await expect(alert).toContainText('20,000 × 20,000 px');
    await expect(alert).toContainText('400 megapixels');
    await expect(page.getByTestId('preview')).toHaveCount(0);
    await expect(page.getByTestId('run')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__urls)).toBe(before);
  });

  test('EXIF-rotated JPEG: the thumbnail is upright and the shown size is the oriented size', async ({ page }) => {
    await openTool(page, '/resize-signature/');
    const wide = await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 400; c.height = 1200; c.getContext('2d')!.fillRect(0, 0, 400, 1200);
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
      let s = ''; for (const v of new Uint8Array(await blob.arrayBuffer())) s += String.fromCharCode(v);
      return btoa(s);
    });
    const jpeg = Buffer.from(wide, 'base64');
    const tiff = Buffer.from([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
    const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
    const seg = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255]), body]);
    await page.getByTestId('file').setInputFiles(file('rot2.jpg', Buffer.concat([jpeg.subarray(0, 2), seg, jpeg.subarray(2)]), 'image/jpeg'));
    await expect(page.getByTestId('crop-width')).toHaveValue('1200');
    await expect(page.getByTestId('crop-height')).toHaveValue('400');
    const nat = await page.getByTestId('crop-image').evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
    expect(nat[0]).toBeGreaterThan(nat[1]); // displayed landscape (3:1), as the header says
    expect(nat[0] / nat[1]).toBeCloseTo(3, 1);
  });
});

test.describe('A4: truncated files', () => {
  test('a truncated 16 MP JPEG gets a friendly "incomplete" message, never "very large image"', async ({ page }) => {
    test.setTimeout(90_000);
    await openTool(page);
    const jpeg = await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 4000; c.height = 4000;
      const x = c.getContext('2d')!;
      for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${i * 9} 70% 50%)`; x.fillRect(0, i * 100, 4000, 100); }
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
      let s = ''; for (const v of new Uint8Array(await blob.arrayBuffer())) s += String.fromCharCode(v);
      return btoa(s);
    });
    const whole = Buffer.from(jpeg, 'base64');
    const cut = whole.subarray(0, Math.floor(whole.length * 0.6));
    await page.getByTestId('file').setInputFiles(file('cut.jpg', cut, 'image/jpeg'));
    // The engine rejects an incomplete file at pick: the alert is REQUIRED (a preview, or a "very large" note, would be wrong).
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible({ timeout: 30_000 });
    await expect(alert).toContainText(/incomplete or damaged/);
    await expect(alert).not.toContainText('very large');
    await expect(page.getByTestId('preview')).toHaveCount(0);
    await expect(page.getByTestId('no-preview')).toHaveCount(0);
    await expect(page.getByTestId('run')).toHaveCount(0);
  });

  test('the "very large image" note appears only above the preview limit (here 45 MP, header only)', async ({ page }) => {
    await openTool(page);
    const png = bombPng(7000, 6500);
    await page.getByTestId('file').setInputFiles(file('wide.png', png));
    await expect.poll(async () => (await page.getByRole('alert').count()) + (await page.getByTestId('no-preview').count())).toBeGreaterThan(0);
    // a header-only fake: the engine may still reject it as corrupt; if accepted, the note must say "very large"
    if (await page.getByTestId('no-preview').count()) await expect(page.getByTestId('no-preview')).toContainText('very large image');
  });
});

test.describe('F3: keeping the original', () => {
  test('result larger than a GPS-tagged original: keep-original is SECONDARY and the location warning is explicit', async ({ page }) => {
    await openTool(page);
    // A tiny PNG carrying an EXIF GPS block: any browser's JPEG re-encode is larger than it (JPEG headers alone outweigh a flat 60x30 PNG)
    const orig = pngWithExif(flatPng(), exifTiff({ gps: true }));
    await pick(page, file('gps.png', orig));
    await setLimit(page, 200);
    await chooseFormat(page, 'jpeg');
    await resize(page);
    await expect(page.getByTestId('result-heading')).toContainText('larger than your original');
    const keep = page.getByTestId('keep-original');
    await expect(keep).toBeVisible();
    await expect(keep).not.toHaveClass(/bg-indigo-800/);
    await expect(page.getByTestId('download')).not.toHaveClass(/bg-indigo-800/);
    await expect(page.getByTestId('larger-note')).toContainText('Your original contains location data; the SizeTune result does not.');
    // D1: no doubled parenthesis
    const note = (await page.getByTestId('larger-note').textContent()) ?? '';
    expect(note).not.toContain('))');
    expect(note).toMatch(/Your original \((?:[\d,]+ bytes|[\d.,]+ KB, [\d,]+ bytes)\)/); // one number for tiny files, "KB, bytes" otherwise
  });

  test('without GPS the generic caution is shown, not the location claim', async ({ page }) => {
    await openTool(page);
    await pick(page, file('plain.png', flatPng()));
    await setLimit(page, 200);
    await chooseFormat(page, 'jpeg');
    await resize(page);
    await expect(page.getByTestId('result-heading')).toContainText('larger than your original');
    await expect(page.getByTestId('larger-note')).not.toContainText('Your original contains location data');
    await expect(page.getByTestId('larger-note')).toContainText('can still contain camera details');
    await expect(page.getByTestId('keep-original')).not.toHaveClass(/bg-indigo-800/);
  });
});

test.describe('layout, scroll and cold-start robustness (D1, D5-D8)', () => {
  test('D5: Reset brings the tool back into view even when the page has nothing to anchor to (no scroll anchoring)', async ({ page }) => {
    await openTool(page);
    await page.evaluate(() => document.documentElement.style.setProperty('overflow-anchor', 'none')); // Safari has no scroll anchoring
    await pick(page, NOISE);
    await resize(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); // far below the tool
    await page.evaluate(() => (document.querySelector('[data-testid=reset]') as HTMLButtonElement).click());
    await expect(page.getByTestId('result')).toHaveCount(0);
    await expect.poll(async () => page.getByTestId('dropzone').evaluate((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; })).toBe(true);
  });

  test('D5: a state change inside the tool does not move the tool on screen', async ({ page }) => {
    await openTool(page);
    await page.evaluate(() => document.documentElement.style.setProperty('overflow-anchor', 'none'));
    await pick(page, NOISE);
    await page.getByTestId('tool').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 300));
    const top = () => page.getByTestId('tool').evaluate((el) => Math.round(el.getBoundingClientRect().top));
    // (typed from inside the page: Playwright's own scroll-into-view would move the page and hide what we measure)
    await typeLimitNow(page, 10); // resizes by itself
    await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
    // when the result appears off-screen the page may (by design) scroll it into view; measure from the settled position
    await page.waitForTimeout(300);
    const t0 = await top();
    await typeLimitNow(page, 20); // clears the result: the tool must stay where it is on screen
    await expect(page.getByTestId('result')).toHaveCount(0);
    expect(Math.abs((await top()) - t0)).toBeLessThanOrEqual(2);
  });

  // GOOD TEST, caught a real bug: the kept height was lost while the area was empty, so the page moved 1,100 px when the next run started and a click was lost (Firefox).
  test('a changed setting keeps the height of the result until the next one is there', async ({ page }) => {
    await openTool(page);
    await pick(page, NOISE);
    await resize(page);
    // in one go from inside the page: the area is empty only for the 350 ms between the change and the next run
    const [before, lowest] = await page.evaluate(async () => {
      const area = document.querySelector<HTMLElement>('[data-testid=result-area]')!;
      const limit = document.querySelector<HTMLInputElement>('[data-testid=target]')!;
      const first = area.offsetHeight;
      let min = first;
      limit.value = '60';
      limit.dispatchEvent(new Event('input', { bubbles: true }));
      while (!area.querySelector('[data-testid=progress]')) { await new Promise(requestAnimationFrame); min = Math.min(min, area.offsetHeight); }
      return [first, min];
    });
    expect(before).toBeGreaterThan(200);
    expect(lowest).toBe(before);
  });

  test('a press that is under way when the first result arrives still counts: the page does not scroll from under it', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 400 }); // the result lands below the fold, so the page would scroll to it
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route('**/_astro/*worker*.js', async (route) => { await gate; await route.continue(); });
    await openTool(page);
    await pick(page, NOISE);
    const options = page.getByTestId('advanced').locator('summary');
    await options.hover();
    await page.mouse.down();
    release();
    await expect(page.getByTestId('result')).toBeAttached({ timeout: 60_000 });
    await page.waitForTimeout(200);
    await page.mouse.up();
    await expect(page.getByTestId('advanced')).toHaveAttribute('open', '');
  });

  test('D6: Cancel keeps the picked file and the settings, and Resize works again', async ({ page }) => {
    await openTool(page);
    await pick(page, NOISE);
    await setLimit(page, 30);
    // cancel in the same task in which the Cancel button appears (the run starts by itself)
    await cancelRunInSameTask(page);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('file-info')).toContainText('noise.png');
    await expect(page.getByTestId('preview')).toBeVisible();
    await expect(page.getByTestId('target')).toHaveValue('30');
    await expect(page.getByTestId('run')).toBeEnabled();
    await resize(page);
    expect(await bytesOf(page)).toBeLessThanOrEqual(30_000);
  });

  test('D8: a file picked right after hydration never ends idle without a result or an error', async ({ page }) => {
    test.setTimeout(120_000);
    for (let i = 0; i < 6; i++) {
      await page.goto(i % 2 ? '/resize-image-to-20kb/' : '/');
      await page.getByTestId('file').setInputFiles(NOISE);   // possibly before hydration
      await expect.poll(async () => (await page.getByTestId('result').count()) + (await page.getByRole('alert').count()), { timeout: 40_000, message: `run ${i} ended idle` }).toBeGreaterThan(0);
      await expect(page.getByTestId('progress')).toHaveCount(0);
    }
  });

  test('D8: a file picked while the page is still loading still gives a result', async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route('**/_astro/*.js', async (route) => { await gate; await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    await page.getByTestId('file').setInputFiles(NOISE);
    release();
    await expect.poll(async () => (await page.getByTestId('result').count()) + (await page.getByRole('alert').count()), { timeout: 40_000 }).toBeGreaterThan(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});
