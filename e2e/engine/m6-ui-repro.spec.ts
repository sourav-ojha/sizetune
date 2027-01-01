/**
 * UI review M6 investigation against the REAL built signature tool (runs under the repo-wide playwright.config.ts,
 * which builds and serves dist/ with wrangler). Skipped under the engine-only config (no baseURL there).
 */
import { test, expect } from '@playwright/test';
import { moreOptions, setLimit } from '../ui/helpers';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.resolve(import.meta.dirname, '../../package.json'));
test('M6 (real UI): 140×60 JPEG, min 10 KB, 3 runs incl. an immediate re-run', async ({ page, baseURL }) => {
  test.skip(!baseURL, 'needs the built site (repo-wide config)');
  test.setTimeout(200_000);
  const sharp = require('sharp');
  const jpeg: Buffer = await sharp({ create: { width: 140, height: 60, channels: 3, background: '#f4f4f4' } })
    .composite([{ input: Buffer.from('<svg width="140" height="60"><path d="M10 40 C 40 5, 70 55, 130 20" stroke="#123" stroke-width="3" fill="none"/></svg>'), top: 0, left: 0 }])
    .jpeg({ quality: 90 }).toBuffer();
  const tally: Record<string, number> = {};
  await page.goto('/resize-signature/');
  await expect(page.getByTestId('tool')).toBeVisible();
  await setLimit(page, 100);
  for (let i = 0; i < 3; i++) {
    await page.getByTestId('file').setInputFiles({ name: `s${i}.jpg`, mimeType: 'image/jpeg', buffer: jpeg });
    await expect(page.getByTestId('run')).toBeEnabled({ timeout: 15_000 });
    if (!(await page.getByTestId('min-size').isVisible())) await moreOptions(page);
    await page.getByTestId('min-size').fill('10', { timeout: 10_000 });
    await page.getByTestId('run').click();
    if (i === 0) await page.getByTestId('run').click({ timeout: 500 }).catch(() => {}); // immediate re-run
    const res = page.getByTestId('result'), err = page.getByTestId('error');
    await expect(res.or(err).first()).toBeVisible({ timeout: 60_000 });
    const k = (await err.count()) ? 'error: ' + (await err.first().innerText()).slice(0, 60) : 'status: ' + (await res.getAttribute('data-status'));
    tally[k] = (tally[k] ?? 0) + 1;
  }
  expect(Object.keys(tally).filter((k) => /memory/.test(k))).toEqual([]);
});
