import { test, expect } from '@playwright/test';
import { TOOLS } from '../src/data/tools';
import { affects } from './affected';

const HUB = '/tools/';
const EVERY_TOOL = TOOLS.map((t) => t.href);

// FEATURE-012 AC-1: the hub lists every published tool with a working link.
if (affects(HUB, ...EVERY_TOOL)) test('hub lists every tool and every link resolves @chromium-only', async ({ page }) => {
  await page.goto('/tools/');
  await expect(page.getByRole('heading', { level: 1, name: /all sizetune tools/i })).toBeVisible();
  for (const t of TOOLS) {
    const link = page.locator('main').getByRole('link', { name: new RegExp(t.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first();
    await expect(link, t.href).toHaveAttribute('href', t.href);
  }
});

// AC-2: guide block shows how-it-works, FAQ and privacy.
if (affects(HUB)) test('hub guide block has how it works, FAQ and privacy @chromium-only', async ({ page }) => {
  await page.goto('/tools/');
  const g = page.getByTestId('tool-guide');
  for (const h of [/how the tools work/i, /frequently asked/i, /^privacy$/i]) await expect(g.getByRole('heading', { level: 2, name: h })).toBeVisible();
});

// AC-3: each tool page links to at least two related tools, none of them itself.
const RELATED = TOOLS.filter((t) => affects(t.href));
if (RELATED.length) test('every tool page shows at least two related tools @chromium-only', async ({ page }) => {
  test.setTimeout(180_000); // one page load per tool
  for (const t of RELATED) {
    await page.goto(t.href);
    const links = page.getByTestId('related-tools').getByRole('link');
    expect(await links.count(), t.href).toBeGreaterThanOrEqual(3); // two or more tools plus "See all tools"
    expect(await page.getByTestId('related-tools').locator(`a[href="${t.href}"]`).count(), t.href).toBe(0);
  }
});

if (affects('/about/', HUB)) test('the search link in the header opens the hub, ready to type', async ({ page }) => {
  await page.goto('/about/');
  await page.locator('header').getByRole('link', { name: /search all \d+ tools/i }).click();
  await expect(page).toHaveURL(/\/tools\//);
  await expect(page.locator('#tool-search-input')).toBeFocused(); // ready to type
});

// AC-5: the hub is in the sitemap without a separate edit.
if (affects(HUB, ...EVERY_TOOL)) test('sitemap contains the hub and every listed tool @chromium-only', async ({ request }) => {
  const xml = await (await request.get('/sitemap-0.xml')).text();
  for (const p of ['/tools/', ...TOOLS.map((t) => t.href)]) expect(xml, p).toContain(`https://sizetune.com${p}`);
});

// FEATURE-072 AC-1 to AC-3: search on the hub. The form is revealed by the script, so waiting for it to be visible is the "ready" gate.
const norm = (s: string) => s.toLowerCase();
if (affects(HUB)) test.describe('hub search', () => {
  test('AC-1: typing "qr" leaves only matching cards and announces the count', async ({ page }) => {
    await page.goto('/tools/');
    const box = page.getByRole('searchbox', { name: 'Search tools' });
    await expect(box).toBeVisible();
    const expected = TOOLS.filter((t) => norm(`${t.title} ${t.blurb}`).includes('qr'));
    expect(expected.length).toBeGreaterThan(0);
    await box.fill('QR');
    const cards = page.locator('[data-tool-card]:not([hidden])');
    await expect.poll(() => cards.count()).toBe(expected.length);
    await expect(page.getByTestId('tool-search-count')).toHaveText(`${expected.length} ${expected.length === 1 ? 'tool' : 'tools'}`);
    await expect(page.getByRole('link', { name: /QR code generator/ }).first()).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: /^Merge PDF/ })).toBeHidden();
    // Families with no match are removed with their headings.
    for (const sec of await page.locator('[data-tool-family]:not([hidden])').all()) expect(await sec.locator('[data-tool-card]:not([hidden])').count()).toBeGreaterThan(0);
  });

  test('AC-2: no match shows the message and a clear button that restores everything', async ({ page }) => {
    await page.goto('/tools/');
    const box = page.getByRole('searchbox', { name: 'Search tools' });
    await expect(box).toBeVisible();
    await box.fill('zzzzqx');
    const empty = page.getByTestId('tool-search-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('No tool matches. Clear the search.');
    await expect(page.getByTestId('tool-search-count')).toHaveText('0 tools');
    await empty.getByRole('button', { name: 'Clear search' }).click();
    await expect(box).toHaveValue('');
    await expect(box).toBeFocused();
    await expect(empty).toBeHidden();
    await expect.poll(() => page.locator('[data-tool-card]:not([hidden])').count()).toBe(TOOLS.length);
  });

  test('AC-3 and NFR-1/2: with JavaScript off every card is visible, the box is absent and nothing moves when it is on', async ({ browser }) => {
    const off = await browser.newContext({ javaScriptEnabled: false });
    const p1 = await off.newPage();
    await p1.goto('/tools/');
    expect(await p1.locator('[data-tool-card] a').count()).toBe(TOOLS.length);
    for (const a of await p1.locator('[data-tool-card] a').all()) await expect(a).toBeVisible();
    await expect(p1.getByRole('searchbox')).toBeHidden();
    const yOff = (await p1.getByTestId('tool-family').first().boundingBox())!.y;
    await off.close();

    const on = await browser.newContext();
    const p2 = await on.newPage();
    await p2.goto('/tools/');
    await expect(p2.getByRole('searchbox', { name: 'Search tools' })).toBeVisible();
    const yOn = (await p2.getByTestId('tool-family').first().boundingBox())!.y;
    await on.close();
    expect(Math.abs(yOn - yOff)).toBeLessThanOrEqual(1);
  });
});
