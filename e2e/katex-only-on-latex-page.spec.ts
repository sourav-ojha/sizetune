import { test, expect } from '@playwright/test';
import { affects, onlyAffected } from './affected';

// Kept apart from latex-tool.spec.ts because it opens other tools' pages: a change to one of those needs this test and not the LaTeX tool's own.
const LATEX = '/latex-to-image/';
const OTHERS = ['/', '/qr-code-generator/', '/text-to-handwriting/', '/tools/', '/jpg-to-png/'];

if (affects(LATEX, ...OTHERS)) test('AC-3: no other page requests the renderer, and this page does', async ({ page }) => {
  const RENDERER = /LatexTool|latex-assets|KaTeX_|katex/i;
  const seen: string[] = [];
  page.on('request', (r) => { if (RENDERER.test(new URL(r.url()).pathname)) seen.push(new URL(r.url()).pathname); });
  const scriptsWithKatex: string[] = [];
  page.on('response', async (r) => {
    if (r.request().resourceType() !== 'script') return;
    if ((await r.text().catch(() => '')).includes('KaTeX parse error')) scriptsWithKatex.push(new URL(r.url()).pathname);
  });
  for (const path of onlyAffected(OTHERS)) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(seen, 'renderer requested by another page').toEqual([]);
  expect(scriptsWithKatex, 'no script on another page contains the renderer').toEqual([]);
  await page.goto(LATEX);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
  await page.getByTestId('latex-input').fill('x^2');
  await expect(page.getByTestId('latex-preview').locator('.katex-html')).toBeVisible();
  expect(seen.some((p) => /LatexTool/.test(p))).toBe(true);
  await expect.poll(() => scriptsWithKatex.length, 'the content check is able to see the renderer').toBeGreaterThan(0);
  await expect.poll(() => seen.some((p) => /KaTeX_Main/.test(p)), 'the renderer fonts load here').toBe(true); // asked for after the formula is laid out
});
