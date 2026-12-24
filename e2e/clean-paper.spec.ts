import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { downloaded, file, makePng, openTool, pick, resize, signaturePng } from './ui/helpers';
import { shadedSheet } from '../tests/helpers/sheet';

const W = 700, H = 300;
const INK = { x0: 150, x1: 560, y: 150, amp: 30, thick: 6 };
const shaded = () => {
  const { rgba } = shadedSheet(W, H, 40, [{ ...INK, rgb: [35, 50, 140] }]);
  return file('grey.png', makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; }));
};
const corner = (page: Page, buf: Buffer) => page.evaluate(async (b64) => {
  const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
  const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d')!;
  x.drawImage(bmp, 0, 0);
  return x.getImageData(bmp.width - 4, bmp.height - 4, 1, 1).data[0];
}, buf.toString('base64'));

for (const url of ['/resize-signature/', '/resize-signature-to-10kb/']) {
  test(`${url}: Make paper white is off at first, shows before and after, and can be switched off (077 AC-4, AC-5)`, async ({ page }) => {
    await openTool(page, url);
    await pick(page, shaded());
    await page.getByTestId('auto-trim').click();
    await expect(page.getByTestId('trim-status')).toContainText('Cropped to the ink');
    expect(Number(await page.getByTestId('crop-width').inputValue())).toBeLessThan(W * 0.75);
    const box = page.getByTestId('clean-paper');
    await expect(box).not.toBeChecked();
    await resize(page);
    expect(await corner(page, (await downloaded(page)).buf)).toBeLessThan(190); // still grey: nothing is cleaned unless asked

    await box.check();
    await expect(page.getByTestId('result')).toHaveCount(0);
    const preview = page.getByTestId('clean-paper-preview');
    await expect(preview.getByTestId('compare-before')).toBeVisible();
    await expect(preview.getByTestId('compare-after')).toBeVisible();
    await resize(page);
    expect(await corner(page, (await downloaded(page)).buf)).toBeGreaterThanOrEqual(245);
    await expect(page.getByTestId('result-notes')).toContainText('paper was made white');

    await box.uncheck();
    await expect(preview).toHaveCount(0);
    await resize(page);
    expect(await corner(page, (await downloaded(page)).buf)).toBeLessThan(190);
  });
}

test('blank paper: Auto-trim does not claim success; transparent picture: the switch is not offered (077 AC-7)', async ({ page }) => {
  await openTool(page, '/resize-signature/');
  const { rgba } = shadedSheet(W, H, 40, []);
  await pick(page, file('blank.png', makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; })));
  await page.getByTestId('auto-trim').click();
  await expect(page.getByTestId('trim-status')).toContainText('No signature was found');
  await pick(page, file('clear.png', signaturePng(true)));
  await expect(page.getByTestId('file-info')).toContainText('clear.png');
  await expect(page.getByTestId('clean-paper')).toBeDisabled();
});

test('the signature maker does not show the switch', async ({ page }) => {
  await page.goto('/signature-maker/');
  await expect(page.getByTestId('clean-paper')).toHaveCount(0);
});

test('photo effects clear an evenly grey sheet and keep the strokes, as the signature pages describe (074 AC-6)', async ({ page }) => {
  await page.goto('/photo-effects/');
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
  const { rgba } = shadedSheet(W, H, 0, [{ ...INK, rgb: [35, 50, 140] }]);
  await page.getByTestId('slot-photo').getByTestId('file').setInputFiles(file('even.png', makePng(W, H, (x, y) => { const o = (y * W + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2], 255]; })));
  await expect(page.getByTestId('edit-preview')).toBeVisible();
  await page.getByTestId('effect-bw').click();
  await page.getByTestId('threshold').fill('130');
  const seen = () => page.getByTestId('edit-preview').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let black = 0, grey = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i] < 10) black++; else if (d[i] < 245) grey++; }
    return { black, grey, corner: d[0] };
  });
  await expect.poll(async () => (await seen()).corner).toBeGreaterThanOrEqual(245);
  const after = await seen();
  expect(after.grey).toBe(0);
  expect(after.black).toBeGreaterThan((INK.x1 - INK.x0) * 3); // the stroke is still there along its whole length
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-jpg').click()]);
  await openTool(page, '/resize-signature/');
  await page.getByTestId('file').setInputFiles(await saved.path().then((p) => ({ name: 'cleaned.jpg', mimeType: 'image/jpeg', buffer: readFileSync(p) })));
  await page.getByTestId('auto-trim').click();
  await expect(page.getByTestId('trim-status')).toContainText('Cropped to the ink');
  await resize(page);
  expect(await corner(page, (await downloaded(page)).buf)).toBeGreaterThanOrEqual(245);
});
