import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';

const PAGE = '/latex-to-image/';

async function open(page: Page) {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  // Server-rendered, so visible before the island hydrates; input typed before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
}

async function download(page: Page, testId: string) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()]);
  return { name: dl.suggestedFilename(), bytes: fs.readFileSync((await dl.path())!) };
}

/** Dark (text) pixels and the overall size of a PNG, read with an independent decoder. */
async function pngInk(bytes: Buffer) {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128 && data[i] < 100) dark++;
  let top = -1, bottom = -1;
  for (let y = 0; y < info.height; y++) {
    const row = data.subarray(y * info.width * 4, (y + 1) * info.width * 4);
    if (row.some((v, i) => i % 4 === 3 && v > 128)) { if (top < 0) top = y; bottom = y; }
  }
  return { width: info.width, height: info.height, dark, corner: [data[0], data[1], data[2], data[3]], gapTop: top, gapBottom: info.height - 1 - bottom };
}

test('AC-1: typing x^2 renders a preview with the exponent raised, laid out under the page CSP', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await open(page);
  await expect(page.getByTestId('latex-empty')).toBeVisible();
  await expect(page.getByTestId('latex-png')).toHaveCount(0);

  await page.getByTestId('latex-input').fill('x^2');
  const sup = page.getByTestId('latex-preview').locator('.katex-html .msupsub');
  await expect(sup).toBeVisible();
  const [base, exp] = await Promise.all([
    page.getByTestId('latex-preview').locator('.katex-html .mord.mathnormal').first().boundingBox(),
    sup.boundingBox(),
  ]);
  expect(exp!.y, 'the 2 sits above the x').toBeLessThan(base!.y + base!.height / 2);
  await expect(page.getByTestId('latex-png')).toBeVisible();
  await expect(page.getByTestId('latex-svg')).toBeVisible();
  expect(problems, 'no CSP or script errors').toEqual([]);
});

test('invalid LaTeX shows an inline message naming the problem, keeps the page working and recovers when fixed', async ({ page }) => {
  await open(page);
  await page.getByTestId('latex-input').fill('\\frac{1}{2} + \\notacommand');
  await expect(page.getByTestId('latex-error')).toContainText('\\notacommand');
  await expect(page.getByTestId('latex-png')).toHaveCount(0);
  await page.getByTestId('latex-input').fill('\\frac{1}{2}');
  await expect(page.getByTestId('latex-error')).toHaveCount(0);
  await expect(page.getByTestId('latex-preview').locator('.katex-html')).toBeVisible();
});

test('a link command makes no link in the page', async ({ page }) => {
  await open(page);
  await page.getByTestId('latex-input').fill('\\href{javascript:alert(1)}{click me}');
  await expect(page.getByTestId('latex-error').or(page.getByTestId('latex-preview').locator('.katex-html'))).toBeVisible();
  await expect(page.getByTestId('latex-preview').locator('a')).toHaveCount(0);
});

test('a very long expression scrolls inside its box instead of widening the page', async ({ page }) => {
  await open(page);
  await page.getByTestId('latex-input').fill(Array.from({ length: 60 }, (_, i) => `a_{${i}}`).join(' + '));
  const box = page.getByTestId('latex-box');
  await expect(page.getByTestId('latex-preview').locator('.katex-html')).toBeVisible();
  expect(await box.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('AC-2: Download PNG gives a real PNG with dark text on a transparent background, at the chosen scale', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await open(page);
  await page.getByTestId('latex-input').fill('\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}');
  await expect(page.getByTestId('latex-png')).toBeVisible();
  const svg = await download(page, 'latex-svg');
  const w = Number(/<svg[^>]* width="(\d+)"/.exec(svg.bytes.toString())![1]);

  await page.getByTestId('latex-scale').selectOption('1');
  const one = await download(page, 'latex-png');
  expect(one.name).toBe('latex-equation.png');
  expect([...one.bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const a = await pngInk(one.bytes);
  expect(a.width).toBe(w);
  expect(a.corner[3], 'transparent corner').toBe(0);
  expect(a.dark, 'text was drawn').toBeGreaterThan(300);
  expect(Math.abs(a.gapTop - a.gapBottom), 'even space above and below the equation').toBeLessThan(20);

  await page.getByTestId('latex-scale').selectOption('3');
  const three = await pngInk((await download(page, 'latex-png')).bytes);
  expect(three.width).toBe(w * 3);
  expect(three.height).toBe(a.height * 3);
  expect(problems, 'no CSP or script errors while making the files').toEqual([]);
});

test('AC-2: Download SVG is a self-contained image that draws the equation with no outside address', async ({ page }) => {
  await open(page);
  await page.getByTestId('latex-input').fill('x^2');
  const svg = await download(page, 'latex-svg');
  expect(svg.name).toBe('latex-equation.svg');
  const text = svg.bytes.toString();
  expect(text).toContain('<foreignObject');
  expect(text).toContain('data:font/woff2;base64,');
  expect(text.match(/https?:\/\/[^"'\s)<]+/g)!.filter((u) => !u.startsWith('http://www.w3.org/')), 'no outside address').toEqual([]);
  // Well-formed XML that a browser draws as an image, with ink in it.
  const ink = await page.evaluate(async (src) => {
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
    return n;
  }, text);
  expect(ink).toBeGreaterThan(100);
});

test('AC-3: no other page requests the renderer, and this page does', async ({ page }) => {
  const RENDERER = /LatexTool|latex-assets|KaTeX_|katex/i;
  const seen: string[] = [];
  page.on('request', (r) => { if (RENDERER.test(new URL(r.url()).pathname)) seen.push(new URL(r.url()).pathname); });
  const scriptsWithKatex: string[] = [];
  page.on('response', async (r) => {
    if (r.request().resourceType() !== 'script') return;
    if ((await r.text().catch(() => '')).includes('KaTeX parse error')) scriptsWithKatex.push(new URL(r.url()).pathname);
  });
  for (const path of ['/', '/qr-code-generator/', '/text-to-handwriting/', '/tools/', '/jpg-to-png/']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(seen, 'renderer requested by another page').toEqual([]);
  expect(scriptsWithKatex, 'no script on another page contains the renderer').toEqual([]);
  await open(page);
  await page.getByTestId('latex-input').fill('x^2');
  await expect(page.getByTestId('latex-preview').locator('.katex-html')).toBeVisible();
  expect(seen.some((p) => /LatexTool/.test(p))).toBe(true);
  await expect.poll(() => scriptsWithKatex.length, 'the content check is able to see the renderer').toBeGreaterThan(0);
  expect(seen.some((p) => /KaTeX_Main/.test(p)), 'the renderer fonts load here').toBe(true);
});
