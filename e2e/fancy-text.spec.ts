import { test, expect, type Page } from '@playwright/test';

const PAGE = '/fancy-text-generator/';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

/** Replaces execCommand so the test sees exactly what the page selected for the clipboard. */
const spyCopy = (page: Page, ok: boolean) => page.evaluate((result) => {
  (window as unknown as { __copied: string[] }).__copied = [];
  document.execCommand = (cmd: string) => {
    const el = document.activeElement as HTMLTextAreaElement | null;
    if (cmd === 'copy' && el) (window as unknown as { __copied: string[] }).__copied.push(el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0));
    return result;
  };
}, ok);
const copied = (page: Page) => page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);

test('AC-1, AC-4: empty shows a hint and no copy button; Hello gives 10+ rows with bold and double-struck', async ({ page }) => {
  await expect(page.getByTestId('fancy-empty')).toBeVisible();
  await expect(page.locator('[data-testid^=fancy-copy-]')).toHaveCount(0);
  await page.getByTestId('fancy-in').fill('Hello');
  await expect(page.getByTestId('fancy-out-bold')).toHaveText('𝐇𝐞𝐥𝐥𝐨');
  await expect(page.getByTestId('fancy-out-double-struck')).toHaveText('ℍ𝕖𝕝𝕝𝕠');
  expect(await page.locator('[data-testid^=fancy-copy-]').count()).toBeGreaterThanOrEqual(10);
  await page.getByTestId('fancy-in').fill('');
  await expect(page.locator('[data-testid^=fancy-copy-]')).toHaveCount(0);
});

test('AC-2: Copy places exactly that style on the clipboard and a live message confirms it', async ({ page }) => {
  await spyCopy(page, true);
  await page.getByTestId('fancy-in').fill('Hello');
  await page.getByTestId('fancy-copy-double-struck').click();
  await expect(page.getByTestId('status')).toHaveText('Copied Double-struck.');
  expect(await copied(page)).toEqual(['ℍ𝕖𝕝𝕝𝕠']);
  await expect(page.getByTestId('status')).toHaveAttribute('aria-live', 'polite');
});

test('a blocked clipboard shows the text selected for the keyboard', async ({ page }) => {
  await spyCopy(page, false);
  await page.getByTestId('fancy-in').fill('Hello');
  await page.getByTestId('fancy-copy-bold').click();
  await expect(page.getByTestId('status')).toContainText('Ctrl+C');
  const manual = page.getByTestId('manual-copy');
  await expect(manual).toHaveValue('𝐇𝐞𝐥𝐥𝐨');
  await expect.poll(() => manual.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe('𝐇𝐞𝐥𝐥𝐨');
});

test('AC-9: the accessibility note is visible above the results, and a weak style says it may not be readable aloud', async ({ page }) => {
  await page.getByTestId('fancy-in').fill('Hello');
  const note = page.getByTestId('a11y-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Screen readers');
  await expect(page.getByTestId('fancy-row-upside-down')).toContainText('may not be readable aloud');
  const n = await note.boundingBox();
  const list = await page.getByTestId('fancy-list').boundingBox();
  expect(n!.y + n!.height).toBeLessThanOrEqual(list!.y);
  await expect(page.getByTestId('fancy-out-bold')).toHaveAttribute('role', 'img');
});

test('AC-5: emoji letters for "Hi 2" use regional letters, a keycap 2 and keep the space', async ({ page }) => {
  await page.getByTestId('mode-emoji').click();
  await page.getByTestId('fancy-in').fill('Hi 2');
  await expect(page.getByTestId('emoji-out')).toHaveValue('\u{1F1ED}‌\u{1F1EE} 2️⃣');
  await page.getByTestId('emoji-kind-squared').click();
  await expect(page.getByTestId('emoji-out')).toHaveValue('\u{1F177}\u{1F178} 2️⃣');
});

test('AC-7: keywords give 5 to 20 distinct ideas within the cap, the same each time, with an availability note', async ({ page }) => {
  await page.getByTestId('mode-username').click();
  await page.getByTestId('user-keywords').fill('sky, photo');
  await expect(page.getByTestId('user-note')).toContainText('does not check');
  await expect.poll(() => page.getByTestId('user-item').count()).toBeGreaterThanOrEqual(5);
  const read = () => page.getByTestId('user-item').allInnerTexts();
  const first = (await read()).map((t) => t.split('\n')[0].trim());
  expect(first.length).toBeLessThanOrEqual(20);
  expect(new Set(first).size).toBe(first.length);
  for (const u of first) expect(u.length).toBeLessThanOrEqual(20);
  await page.getByTestId('user-keywords').fill('photo,sky');
  await page.getByTestId('user-keywords').fill('sky, photo');
  await expect.poll(async () => (await read()).map((t) => t.split('\n')[0].trim())).toEqual(first);
});

test('AC-8: a 160 character bio against the 150 limit reads over the limit in a live region', async ({ page }) => {
  await page.getByTestId('mode-bio').click();
  await page.getByTestId('bio-text').fill('a'.repeat(160));
  const count = page.getByTestId('bio-count');
  await expect(count).toContainText('10 over');
  await expect(count).toHaveAttribute('aria-live', 'polite');
  await page.getByTestId('bio-text').fill('a'.repeat(100));
  await expect(count).toContainText('100 of 150');
});

test('bio lines are filled from the typed words and can be used as the bio', async ({ page }) => {
  await page.getByTestId('mode-bio').click();
  await page.getByTestId('bio-name').fill('Asha');
  await page.getByTestId('bio-work').fill('Photographer');
  await page.getByTestId('bio-place').fill('Pune');
  await expect(page.getByTestId('bio-line-0')).toHaveText('Asha | Photographer | Pune');
  await page.getByTestId('bio-use-0').click();
  await expect(page.getByTestId('bio-text')).toHaveValue('Asha | Photographer | Pune');
});

test('AC-10: nothing typed in any mode is sent anywhere', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('fancy-in').fill('secret-xyz');
  await expect(page.getByTestId('fancy-out-bold')).not.toBeEmpty();
  await page.getByTestId('mode-username').click();
  await page.getByTestId('user-keywords').fill('secretkw');
  await expect(page.getByTestId('user-list')).toBeVisible();
  await page.getByTestId('mode-bio').click();
  await page.getByTestId('bio-text').fill('secret-bio');
  await expect(page.getByTestId('bio-count')).toContainText('10 of');
  expect(seen.filter((s) => /secret/i.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin) && !s.startsWith('GET blob:'))).toEqual([]);
});
