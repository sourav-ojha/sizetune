import { test, expect } from '@playwright/test';
import { file, makePng } from './ui/helpers';

const photo = () => file('photo.png', makePng(200, 100, (x) => (x < 100 ? [220, 30, 30, 255] : [30, 30, 220, 255])));
const px = (page: import('@playwright/test').Page, x: number, y: number) => page.getByTestId('edit-preview').evaluate((c: HTMLCanvasElement, [a, b]) => Array.from(c.getContext('2d')!.getImageData(a, b, 1, 1).data).slice(0, 3), [x, y] as [number, number]);

const PAGES = [
  { url: '/adjust-image-contrast/', h1: 'Adjust image contrast', test: async (page: import('@playwright/test').Page) => { await expect(page.getByTestId('contrast')).toHaveValue('30'); await expect.poll(async () => (await px(page, 20, 50))[0]).toBeGreaterThan(230); } },
  { url: '/adjust-image-brightness/', h1: 'Adjust image brightness', test: async (page: import('@playwright/test').Page) => { await expect(page.getByTestId('brightness')).toHaveValue('25'); await expect.poll(async () => (await px(page, 20, 50))[1]).toBeGreaterThan(80); } },
  { url: '/motion-blur-image/', h1: 'Add motion blur to an image', test: async (page: import('@playwright/test').Page) => { await expect(page.getByTestId('effect-motion')).toHaveAttribute('aria-pressed', 'true'); await expect.poll(async () => (await px(page, 97, 50))[2]).toBeGreaterThan(30); } },
  { url: '/deep-fry-image/', h1: 'Deep fry an image', test: async (page: import('@playwright/test').Page) => { await expect(page.getByTestId('effect-fry')).toHaveAttribute('aria-pressed', 'true'); await expect.poll(async () => (await px(page, 20, 50))[0]).toBeGreaterThan(230); } },
];

for (const p of PAGES) {
  test(`${p.url} opens with its own heading and applies its effect to a photo`, async ({ page }) => {
    await page.goto(p.url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${p.url}$`));
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    await page.getByTestId('slot-photo').getByTestId('file').setInputFiles(photo());
    await expect(page.getByTestId('edit-preview')).toBeVisible();
    await p.test(page);
  });
}
