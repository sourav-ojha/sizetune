import { test, expect } from '@playwright/test';

// FEATURE-001 AC-1: each per-size landing page opens its tool with the page's KB limit preselected as the maximum.
// Add a row here when a size page is added (FEATURE-053 tranche 1 is the 7 rows below the signature page).
const SIZE_PAGES: Array<{ url: string; kb: string; tool: 'tool' | 'signature'; h1: RegExp }> = [
  { url: '/resize-image-to-50kb/', kb: '50', tool: 'tool', h1: /50 KB/ },
  { url: '/resize-image-to-100kb/', kb: '100', tool: 'tool', h1: /100 KB/ },
  { url: '/resize-signature-to-10kb/', kb: '10', tool: 'signature', h1: /10 KB/ },
  // FEATURE-053 tranche 1 (MB pages preselect the decimal KB count)
  { url: '/resize-image-to-10kb/', kb: '10', tool: 'tool', h1: /10 KB/ },
  { url: '/resize-image-to-15kb/', kb: '15', tool: 'tool', h1: /15 KB/ },
  { url: '/resize-image-to-25kb/', kb: '25', tool: 'tool', h1: /25 KB/ },
  { url: '/resize-image-to-30kb/', kb: '30', tool: 'tool', h1: /30 KB/ },
  { url: '/resize-image-to-40kb/', kb: '40', tool: 'tool', h1: /40 KB/ },
  { url: '/resize-image-to-1mb/', kb: '1000', tool: 'tool', h1: /1 MB/ },
  { url: '/resize-image-to-2mb/', kb: '2000', tool: 'tool', h1: /2 MB/ },
];

for (const p of SIZE_PAGES) {
  test(`${p.url} opens the tool with ${p.kb} KB as the maximum`, async ({ page }) => {
    await page.goto(p.url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    await expect(page.getByTestId('target')).toHaveValue(p.kb);
    // signature tool only: guards against a signature page accidentally built on the photo tool
    await expect(page.getByTestId('signature-guidance')).toHaveCount(p.tool === 'signature' ? 1 : 0);
    await expect(page.getByRole('heading', { level: 2, name: /questions/i })).toBeVisible();
  });
}

test('example pictures hold their space before they load, so the page does not jump', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  // The answer never comes, as on a slow connection. An aborted request is a failed picture instead, which Safari shows as one line of its alt text.
  await page.route('**/examples/*', () => {});
  for (const url of ['/', '/resize-image-to-20kb/', '/resize-signature/', '/guides/reduce-image-size-in-kb/']) {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const heights = await page.getByTestId('example').locator('img').evaluateAll((imgs) => imgs.map((i) => i.getBoundingClientRect().height));
    expect(heights.length, url).toBeGreaterThan(0);
    for (const h of heights) expect(h, url).toBeGreaterThan(50);
  }
});

test('on a phone the lead waits for the tool above it, so a slow connection does not push it down the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const lead = page.locator('p.hero-more');
  await page.goto('/resize-image-to-20kb/');
  await expect(lead).toBeVisible();
  // the same page as it stands when only part of the tool has arrived
  const html = await (await page.request.get('/resize-image-to-20kb/')).text();
  const cut = html.slice(0, html.indexOf('data-testid="target"'));
  expect(cut).toContain('hero-more');
  await page.route('**/resize-image-to-20kb/', (r) => r.fulfill({ contentType: 'text/html', body: cut }));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(lead).toBeHidden();
});
