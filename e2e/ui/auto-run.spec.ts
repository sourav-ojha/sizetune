import { test, expect } from '@playwright/test';
import { NOISE, openTool } from './helpers';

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
    // hold the start timer of a new file (the only 0 ms one) and let it go right after the click has been drawn
    const real = window.setTimeout, held: Array<() => void> = [];
    window.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
      if (ms === 0 && w.armed) { held.push(fn); return -1; }
      return real(fn, ms, ...rest);
    }) as typeof window.setTimeout;
    document.addEventListener('click', () => { if (held.length) queueMicrotask(() => held.splice(0).forEach((f) => f())); });
  });
  await openTool(page);
  await page.evaluate(() => { (window as unknown as { armed: boolean }).armed = true; });
  await page.getByTestId('file').setInputFiles(NOISE);
  await expect(page.getByTestId('file-info')).toContainText('noise.png');
  const limits = () => page.evaluate(() => (window as unknown as { limits: number[] }).limits);
  expect(await limits()).toEqual([]); // still waiting
  await page.getByTestId('preset-20').click();
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(800); // longer than the 350 ms pause that would start a second run
  expect(await limits()).toEqual([20]);
});
