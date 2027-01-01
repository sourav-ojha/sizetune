import { test, expect } from '@playwright/test';

// FEATURE-054 AC-1: each standard-dimension page opens the resizer with width, height, unit and DPI already typed in.
const PAGES = [
  { url: '/resize-image-to-600x600-pixel/', w: '600', h: '600', unit: 'px', dpi: '', h1: /600 x 600 pixels/ },
  { url: '/resize-image-to-a4-size/', w: '210', h: '297', unit: 'mm', dpi: '300', h1: /A4/ },
  { url: '/resize-signature-to-6x2-cm/', w: '6', h: '2', unit: 'cm', dpi: '300', h1: /6 x 2 cm/ },
  { url: '/resize-signature-to-50x20-mm/', w: '50', h: '20', unit: 'mm', dpi: '300', h1: /50 x 20 mm/ },
  { url: '/resize-image-to-2x2-inch/', w: '2', h: '2', unit: 'in', dpi: '300', h1: /2 x 2 inches/ },
  { url: '/resize-image-to-4x6-inch/', w: '4', h: '6', unit: 'in', dpi: '300', h1: /4 x 6 inches/ },
];

for (const p of PAGES) {
  test(`${p.url} opens the tool prefilled with ${p.w} x ${p.h} ${p.unit} @chromium-only`, async ({ page }) => {
    const uploads: string[] = [];
    page.on('request', (r) => { if (r.method() === 'POST') uploads.push(r.url()); });
    await page.goto(p.url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    await expect(page.getByTestId('width')).toHaveValue(p.w);
    await expect(page.getByTestId('height')).toHaveValue(p.h);
    await expect(page.getByTestId('unit')).toHaveValue(p.unit);
    await expect(page.getByTestId('dpi')).toHaveValue(p.dpi);
    await expect(page.getByRole('heading', { level: 2, name: /questions/i })).toBeVisible();
    expect(uploads).toEqual([]);
  });
}
