import { test, expect, type Page } from '@playwright/test';
import { watchNetwork } from './ui/helpers';

const KEY = 'sizetune-notepad';
const ready = (page: Page) => page.waitForFunction(() => { const i = [...document.querySelectorAll('astro-island')]; return i.length === 2 && i.every((x) => !x.hasAttribute('ssr')); });
const text = (page: Page, id: string) => page.getByTestId(id).innerText();

// Timers run on Playwright's fake clock (performance.now and setInterval included), paused so time moves only when a test moves it:
// no real waiting and no load sensitivity.
async function open(page: Page) {
  await page.clock.install({ time: 0 });
  await page.goto('/timers-and-notepad/');
  await expect(page.getByTestId('tool')).toBeVisible();
  await ready(page);
  await page.clock.pauseAt(1000);
}

test('AC-1: one page offers the three timers and the notepad', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle(/Countdown, Pomodoro, Stopwatch, Notepad/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  for (const t of ['tab-countdown', 'tab-pomodoro', 'tab-stopwatch']) await expect(page.getByTestId(t)).toBeVisible();
  await expect(page.getByTestId('notepad')).toBeVisible();
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/timers-and-notepad\/$/);
});

test('AC-3, AC-4: a countdown ends at 00:00:00 with "Time is up"; pause resumes from the paused value; reset restores', async ({ page }) => {
  await open(page);
  await page.getByTestId('cd-m').fill('0');
  await page.getByTestId('cd-s').fill('10');
  await expect(page.getByTestId('cd-readout')).toHaveText('00:00:10');
  await page.getByTestId('cd-start').click();
  await page.clock.runFor(4500);
  await page.getByTestId('cd-pause').click();
  const paused = await text(page, 'cd-readout');
  expect(paused).toBe('00:00:06');
  await page.clock.runFor(5000); // paused: the clock moves, the timer does not
  await expect(page.getByTestId('cd-readout')).toHaveText(paused);
  await page.getByTestId('cd-start').click();
  await page.clock.runFor(2500);
  await expect(page.getByTestId('cd-readout')).toHaveText('00:00:04');
  await page.clock.runFor(5000);
  await expect(page.getByTestId('cd-readout')).toHaveText('00:00:00');
  await expect(page.getByTestId('cd-done')).toHaveText('Time is up');
  await expect(page.getByTestId('cd-live')).toHaveText('Time is up');
  await page.getByTestId('cd-reset').click();
  await expect(page.getByTestId('cd-readout')).toHaveText('00:00:10');
  await expect(page.getByTestId('cd-done')).toHaveCount(0);
});

test('AC-7 in the browser: a clock that jumps a whole minute ends the countdown at 0, not 59', async ({ page }) => {
  await open(page);
  await page.getByTestId('cd-m').fill('1');
  await page.getByTestId('cd-s').fill('0');
  await page.getByTestId('cd-start').click();
  await page.clock.runFor(100); // lets the island register its interval before the jump
  await page.clock.fastForward(60_000);
  await page.clock.runFor(100); // the end is handled in an effect, which runs on the next frame
  await expect(page.getByTestId('cd-readout')).toHaveText('00:00:00');
  await expect(page.getByTestId('cd-done')).toBeVisible();
});

test('edge cases: zero time cannot start, and more than 99:59:59 is rejected', async ({ page }) => {
  await open(page);
  await page.getByTestId('cd-m').fill('0');
  await expect(page.getByTestId('cd-start')).toBeDisabled();
  await expect(page.getByTestId('cd-hint')).toHaveText('Set a time above zero');
  await page.getByTestId('cd-h').fill('100');
  await expect(page.getByTestId('cd-error')).toContainText('99:59:59');
  await expect(page.getByTestId('cd-start')).toBeDisabled();
});

test('AC-8: the page title shows the remaining time while a countdown runs, and is restored after', async ({ page }) => {
  await open(page);
  const base = await page.title();
  await page.getByTestId('cd-m').fill('2');
  await page.getByTestId('cd-s').fill('0');
  await page.getByTestId('cd-start').click();
  await page.clock.runFor(30_500);
  await expect.poll(() => page.title()).toMatch(/^00:01:30 · Countdown/);
  // the tab goes to the background: the title keeps the time and the readout refreshes when the tab is shown again
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.clock.runFor(10_000);
  await expect.poll(() => page.title()).toMatch(/^00:01:20 · Countdown/);
  await page.getByTestId('cd-pause').click();
  await page.clock.runFor(100); // the title is reset in an effect, which runs on the next frame
  await expect.poll(() => page.title()).toBe(base);
});

test('FR-4: pomodoro moves from work to a labelled 5 minute break, and the live region speaks once a minute', async ({ page }) => {
  await open(page);
  await page.getByTestId('tab-pomodoro').click();
  await expect(page.getByTestId('pm-label')).toContainText('Work');
  await expect(page.getByTestId('pm-readout')).toHaveText('00:25:00');
  await page.getByTestId('pm-start').click();
  await page.clock.runFor(61_000);
  await expect(page.getByTestId('pm-live')).toHaveText('Work, 24 minutes left');
  await page.clock.runFor(30_000); // still inside the same minute: nothing new is announced
  await expect(page.getByTestId('pm-live')).toHaveText('Work, 24 minutes left');
  await page.clock.runFor(30_000);
  await expect(page.getByTestId('pm-live')).toHaveText('Work, 23 minutes left');
  await page.clock.fastForward(23 * 60_000);
  await expect(page.getByTestId('pm-label')).toContainText('Short break');
  await expect(page.getByTestId('pm-readout')).toHaveText(/^00:0(4:5\d|5:00)$/);
});

test('FR-3: a countdown that ends while another tab is open still shows the message and can be muted from there', async ({ page }) => {
  await open(page);
  await page.getByTestId('cd-m').fill('0');
  await page.getByTestId('cd-s').fill('3');
  await page.getByTestId('cd-start').click();
  await page.getByTestId('tab-stopwatch').click();
  await expect(page.getByTestId('mute')).toBeVisible();
  await page.clock.runFor(4000);
  await expect(page.getByTestId('cd-done')).toHaveText('Time is up');
  await expect(page.getByTestId('cd-live')).toHaveText('Time is up');
});

test('AC-6: two laps are listed in order with split and total', async ({ page }) => {
  await open(page);
  await page.getByTestId('tab-stopwatch').click();
  await expect(page.getByTestId('sw-lap')).toBeDisabled();
  await page.getByTestId('sw-start').click();
  await page.clock.runFor(1500);
  await page.getByTestId('sw-lap').click();
  await page.clock.runFor(2500);
  await page.getByTestId('sw-lap').click();
  const rows = page.getByTestId('sw-lap-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveText(/1\s*00:00:01\.50\s*00:00:01\.50/);
  await expect(rows.nth(1)).toHaveText(/2\s*00:00:02\.50\s*00:00:04\.00/);
  await page.getByTestId('sw-stop').click();
  await page.getByTestId('sw-reset').click();
  await expect(page.getByTestId('sw-readout')).toHaveText('00:00:00.00');
  await expect(rows).toHaveCount(0);
});

test.describe('notepad', () => {
  test('AC-2: text is still there after a reload, under one key, and is gone when site data is cleared', async ({ page }) => {
    await page.goto('/timers-and-notepad/');
    await ready(page);
    await page.getByTestId('notepad-text').fill('buy milk');
    await expect(page.getByTestId('notepad-status')).toHaveText('Saved on this device');
    await expect(page.getByTestId('notepad-count')).toHaveText('8 characters');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEY]);
    await page.reload();
    await ready(page);
    await expect(page.getByTestId('notepad-text')).toHaveValue('buy milk');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await ready(page);
    await expect(page.getByTestId('notepad-text')).toHaveValue('');
  });

  test('AC-9: Clear asks first; keeping leaves the text, confirming empties the field and removes the key', async ({ page }) => {
    await page.goto('/timers-and-notepad/');
    await ready(page);
    await page.getByTestId('notepad-text').fill('keep me');
    await expect(page.getByTestId('notepad-status')).toHaveText('Saved on this device');
    await page.getByTestId('notepad-clear').click();
    await expect(page.getByTestId('notepad-confirm')).toBeVisible();
    await expect(page.getByTestId('notepad-confirm-no')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('notepad-text')).toHaveValue('keep me');
    await expect(page.getByTestId('notepad-clear')).toBeFocused();
    await page.getByTestId('notepad-clear').click();
    await page.getByTestId('notepad-confirm-yes').click();
    await expect(page.getByTestId('notepad-text')).toHaveValue('');
    expect(await page.evaluate(() => localStorage.getItem('sizetune-notepad'))).toBeNull();
  });

  test('blocked storage: the notepad still works in memory and says it could not save', async ({ page }) => {
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('quota'); }; });
    await page.goto('/timers-and-notepad/');
    await ready(page);
    await page.getByTestId('notepad-text').fill('still typing');
    await expect(page.getByTestId('notepad-status')).toHaveText('Could not save on this device. Copy your text before leaving.');
    await expect(page.getByTestId('notepad-text')).toHaveValue('still typing');
  });

  test('blocked storage is reported as soon as the page loads', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
    await page.goto('/timers-and-notepad/');
    await ready(page);
    await expect(page.getByTestId('notepad-status')).toHaveText('Could not save on this device. Copy your text before leaving.');
  });
});

test('AC-11: using the page and finishing a timer makes no network request, notification prompt or service worker', async ({ page, baseURL }) => {
  const net = watchNetwork(page, baseURL!);
  await open(page);
  await page.evaluate(() => {
    (window as any).__calls = [];
    const note = (n: string) => () => { (window as any).__calls.push(n); return Promise.reject(new Error('blocked by test')); };
    if ('Notification' in window) Notification.requestPermission = note('notification') as never;
    navigator.serviceWorker.register = note('service worker') as never;
  });
  const swBefore = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
  await page.getByTestId('cd-m').fill('0');
  await page.getByTestId('cd-s').fill('3');
  await page.getByTestId('cd-start').click();
  await page.clock.runFor(4000);
  await expect(page.getByTestId('cd-done')).toBeVisible();
  const after = await page.evaluate(async () => ({ sw: (await navigator.serviceWorker.getRegistrations()).length, notif: 'Notification' in window ? Notification.permission : 'none' }));
  expect(after.sw).toBe(swBefore);
  expect(after.notif).not.toBe('granted');
  expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
  expect(net.external).toEqual([]);
  expect(net.nonGet).toEqual([]);
});
