import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
import { unzipSync } from 'fflate';
import { bombPng, file, isJpeg, isPng, watchNetwork } from './ui/helpers';

/** A picture made of coloured blocks, so each tile's content shows which part of the picture it came from. Block (row, col) has red = 40 * row + 20, green = 40 * col + 20. */
async function blocks(cols: number, rows: number, bw: number, bh: number, margin = 0) {
  const base = sharp({ create: { width: cols * bw + margin * 2, height: rows * bh, channels: 3, background: '#000' } });
  const parts = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    parts.push({ input: await sharp({ create: { width: bw, height: bh, channels: 3, background: { r: 40 * r + 20, g: 40 * c + 20, b: 200 } } }).png().toBuffer(), left: margin + c * bw, top: r * bh });
  }
  return file('grid.png', await base.composite(parts).png().toBuffer());
}
const centre = async (bytes: Uint8Array) => {
  const { data, info } = await sharp(Buffer.from(bytes)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const i = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 3;
  return { rgb: [data[i], data[i + 1], data[i + 2]], w: info.width, h: info.height };
};

test.beforeEach(async ({ page }) => {
  await page.goto('/instagram-grid-splitter/');
  await expect(page.getByTestId('tool').first()).toBeVisible();
  // Server-rendered, so visible before the island hydrates; clicks and typing before then are lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

async function open(page: Page, f: ReturnType<typeof file>) {
  await page.getByTestId('file').setInputFiles(f);
  await expect(page.getByTestId('grid-preview')).toBeVisible();
}
async function zip(page: Page) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-zip').click()]);
  return { files: unzipSync(new Uint8Array(fs.readFileSync((await dl.path())!))), name: dl.suggestedFilename() };
}

test('AC-1, AC-3, AC-7: a 3000x3000 picture split in 9 downloads one ZIP of nine 1000x1000 JPEGs named tile-NN.jpg, in posting order', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page, await blocks(3, 3, 1000, 1000));
  const { files, name } = await zip(page);
  expect(name).toBe('instagram-grid.zip');
  expect(Object.keys(files).sort()).toEqual(Array.from({ length: 9 }, (_, i) => `tile-0${i + 1}.jpg`));
  const order: number[][] = [];
  for (let n = 1; n <= 9; n++) {
    const bytes = files[`tile-0${n}.jpg`];
    expect(isJpeg(Buffer.from(bytes))).toBe(true);
    const t = await centre(bytes);
    expect([t.w, t.h]).toEqual([1000, 1000]);
    order.push([Math.round((t.rgb[0] - 20) / 40), Math.round((t.rgb[1] - 20) / 40)]); // [row, col] of the block the tile came from
  }
  // Last row first, right to left, so the last tile posted is the top left one.
  expect(order).toEqual([[2, 2], [2, 1], [2, 0], [1, 2], [1, 1], [1, 0], [0, 2], [0, 1], [0, 0]]);
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});

test('switching 3, 6, 9 updates the preview and the ZIP without reloading the file, and PNG keeps its format', async ({ page }) => {
  await open(page, await blocks(3, 3, 100, 100));
  const preview = page.getByTestId('grid-preview');
  await page.getByTestId('rows-1').click();
  await expect(preview).toHaveAttribute('data-tiles', '3');
  await expect(page.locator('[data-testid^="tile-"]:not([data-testid="tile-grid"])')).toHaveCount(3);
  await page.getByTestId('rows-2').click();
  await expect(preview).toHaveAttribute('data-tiles', '6');
  await page.getByTestId('format').selectOption('png');
  const { files } = await zip(page);
  expect(Object.keys(files).sort()).toEqual(['tile-01.png', 'tile-02.png', 'tile-03.png', 'tile-04.png', 'tile-05.png', 'tile-06.png']);
  expect(isPng(Buffer.from(files['tile-01.png']))).toBe(true);
});

test('AC-4: crop takes the centred square of a wide picture, pad keeps all of it', async ({ page }) => {
  // 5 columns of 100 px blocks, 3 rows of 100: 500x300. Crop to the 300x300 centre (columns 1 to 3); pad grows it to 500x500 with a border.
  await open(page, await blocks(5, 3, 100, 100));
  await expect(page.getByTestId('grid-preview')).toHaveAttribute('data-area', JSON.stringify({ x: 100, y: 0, w: 300, h: 300 }));
  const crop = (await zip(page)).files;
  const first = await centre(crop['tile-09.jpg']); // top left tile: block row 0, column 1 once the left strip is cut off
  expect(first.rgb[1]).toBeGreaterThan(40 * 1 + 20 - 12);
  expect(first.rgb[1]).toBeLessThan(40 * 1 + 20 + 12);
  await page.getByTestId('fit').selectOption('pad');
  await expect(page.getByTestId('grid-preview')).toHaveAttribute('data-area', JSON.stringify({ x: -1, y: -101, w: 501, h: 501 }));
  const pad = (await zip(page)).files;
  const edge = await sharp(Buffer.from(pad['tile-09.jpg'])).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(edge.info.width).toBe(167);
  expect(edge.data[0]).toBeGreaterThan(240); // the border above the picture is white in a JPG
  const left = await centre(pad['tile-06.jpg']); // middle row, left column: picture column 0, which a crop would have cut away
  expect(Math.abs(left.rgb[0] - 60)).toBeLessThan(12);
  expect(Math.abs(left.rgb[1] - 20)).toBeLessThan(12);
});

test('each tile can be saved alone, with its own name', async ({ page }) => {
  await open(page, await blocks(3, 3, 100, 100));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('tile-1').click()]);
  expect(dl.suggestedFilename()).toBe('tile-01.jpg');
  const t = await centre(new Uint8Array(fs.readFileSync((await dl.path())!)));
  expect([t.w, t.h]).toEqual([100, 100]);
  expect(t.rgb[0]).toBeGreaterThan(80); // tile 1 is the bottom right block, row 2
});

test('AC-8 and error paths: a huge picture, a tiny picture and a non-image each show an inline error and make no tile', async ({ page }) => {
  await page.getByTestId('file').setInputFiles(file('huge.png', bombPng(5000, 4000))); // 20 megapixels, header only
  await expect(page.getByTestId('photo-error')).toContainText(/megapixels/);
  await expect(page.getByTestId('grid-preview')).toHaveCount(0);

  await page.getByTestId('file').setInputFiles(file('notes.txt', Buffer.from('hello'), 'text/plain'));
  await expect(page.getByTestId('photo-error')).toContainText(/not a JPEG, PNG or WebP/);

  await page.getByTestId('file').setInputFiles(file('tiny.png', await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).png().toBuffer()));
  await expect(page.getByTestId('small-error')).toContainText(/at least 9 px wide and 9 px tall/);
  await expect(page.getByTestId('download-zip')).toBeDisabled();
  await expect(page.getByTestId('grid-preview')).toHaveCount(0);
});
