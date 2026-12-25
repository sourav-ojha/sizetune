import { test, expect } from '@playwright/test';
import { photo } from '../tests/helpers/exif-fixtures';
import { affects, onlyAffected } from './affected';

// Kept apart from exif-viewer.spec.ts because it opens other tools' pages: a change to one of those needs this test and not the viewer's own.
const VIEWER = '/exif-viewer/';
const OTHERS = ['/', '/remove-exif-data/', '/check-image-size/', '/tools/'];

if (affects(VIEWER, ...OTHERS)) test('AC-8: exifr is requested only by the viewer, and only after a photo is added', async ({ page }) => {
  const withExifr: string[] = [];
  const pending: Promise<void>[] = [];
  page.context().on('response', (r) => {
    if (!new URL(r.url()).pathname.endsWith('.js')) return;
    pending.push(r.text().catch(() => '').then((t) => { if (t.includes('Malformed EXIF data')) withExifr.push(r.url()); })); // a message inside exifr
  });
  for (const path of [...onlyAffected(OTHERS), VIEWER]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
  await Promise.all(pending);
  expect(withExifr).toEqual([]);
  await page.getByTestId('panel-metadata').getByTestId('file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await photo('jpeg') });
  await expect(page.getByTestId('exif-report')).toBeVisible();
  await expect.poll(() => withExifr.length, 'the check is able to see exifr').toBe(1);
});
