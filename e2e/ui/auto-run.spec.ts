import { test, expect } from '@playwright/test';
import { NOISE, openTool, setLimit } from './helpers';

// The automatic run waits on a timer. If a setting changes just before that timer fires, the timer can go off after the new setting is on
// screen but before the effect that would cancel it: the tool then ran twice and the first result vanished while people reached for it.
test('a setting changed at the moment the automatic run starts gives one run, with the new setting', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { limits: number[]; armed: boolean };
    w.limits = [];
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...a: unknown[]) {
      const m = a[0] as { type?: string; opts?: { maxKb: number } };
      if (m?.type === 'process') w.limits.push(m.opts!.maxKb);
      return (post as (...x: unknown[]) => void).apply(this, a);
    };
    // hold the start timer of a new file (the only 0 ms one) and let it go right after the typed limit has been drawn
    const real = window.setTimeout, held: Array<() => void> = [];
    window.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
      if (ms === 0 && w.armed) { held.push(fn); return -1; }
      return real(fn, ms, ...rest);
    }) as typeof window.setTimeout;
    document.addEventListener('input', () => { if (held.length) queueMicrotask(() => held.splice(0).forEach((f) => f())); });
  });
  await openTool(page);
  await page.evaluate(() => { (window as unknown as { armed: boolean }).armed = true; });
  await page.getByTestId('file').setInputFiles(NOISE);
  await expect(page.getByTestId('file-info')).toContainText('noise.png');
  const limits = () => page.evaluate(() => (window as unknown as { limits: number[] }).limits);
  expect(await limits()).toEqual([]); // still waiting
  await setLimit(page, 20);
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(800); // longer than the 350 ms pause that would start a second run
  expect(await limits()).toEqual([20]);
});

test('changing a setting never scrolls it away, even when the new result has Download below the fold', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await openTool(page);
  await page.getByTestId('file').setInputFiles(NOISE);
  await expect(page.getByTestId('download')).toBeInViewport({ timeout: 60_000 }); // a new picture does bring its result on screen
  const target = page.getByTestId('target');
  await target.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await expect(page.getByTestId('download')).not.toBeInViewport({ ratio: 1 });
  await target.fill('30');
  const top = await target.evaluate((e) => e.getBoundingClientRect().top);
  await expect(page.getByTestId('result-target')).toContainText('below 30 × 1,000', { timeout: 60_000 });
  await page.waitForTimeout(300); // the scroll, if any, follows the result
  expect(Math.abs((await target.evaluate((e) => e.getBoundingClientRect().top)) - top)).toBeLessThanOrEqual(2);
});
