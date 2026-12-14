import { test, expect } from '@playwright/test';
import { featuredByFamily } from '../src/data/tools';

// FEATURE-072 AC-4: a compact directory below the resizer, not the full list.
test('home: the resizer comes first, then a capped directory that links to /tools/', async ({ page }) => {
  await page.goto('/');
  const tool = page.getByTestId('tool');
  const dir = page.getByTestId('home-directory');
  await expect(dir.getByRole('heading', { level: 2, name: 'Browse all tools' })).toBeVisible();
  const toolBox = (await tool.boundingBox())!;
  const dirBox = (await dir.boundingBox())!;
  expect(dirBox.y).toBeGreaterThan(toolBox.y + toolBox.height);

  const groups = featuredByFamily(4);
  await expect(dir.locator('h3')).toHaveCount(groups.length);
  const links = dir.locator('ul a');
  expect(await links.count()).toBe(groups.reduce((n, g) => n + g.tools.length, 0));
  for (const g of groups) {
    const section = dir.getByTestId('home-family').filter({ has: page.getByRole('heading', { level: 3, name: g.label, exact: true }) });
    expect(await section.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(g.tools.map((t) => t.href));
  }
  await expect(dir.getByRole('link', { name: 'See all tools' })).toHaveAttribute('href', '/tools/');
});
