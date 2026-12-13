import { test, expect } from '@playwright/test';

const FIXTURE = "The quick brown fox.  It jumped over the lazy dog!\n\nIsn't that well-known?";

test.beforeEach(async ({ page }) => {
  await page.goto('/text-tools/');
  await expect(page.getByTestId('tool')).toBeVisible();
  // Server-rendered, so visible before the island hydrates; input typed before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

test('AC-1: counts update live and match the fixture', async ({ page }) => {
  await expect(page.getByTestId('count-words')).toHaveText('0');
  await page.getByTestId('text-in').fill(FIXTURE);
  await expect(page.getByTestId('count-words')).toHaveText('13');
  await expect(page.getByTestId('count-chars')).toHaveText('74');
  await expect(page.getByTestId('count-nospace')).toHaveText('60');
  await expect(page.getByTestId('count-sentences')).toHaveText('3');
  await expect(page.getByTestId('count-paragraphs')).toHaveText('2');
  await page.getByTestId('text-in').fill('one two');
  await expect(page.getByTestId('count-words')).toHaveText('2');
});

test('AC-2: each case option follows its rule, accented letters included', async ({ page }) => {
  await page.getByTestId('text-in').fill('école ÉLAN. hello THERE');
  await page.getByTestId('case-upper').click();
  await expect(page.getByTestId('case-out')).toHaveValue('ÉCOLE ÉLAN. HELLO THERE');
  await page.getByTestId('case-lower').click();
  await expect(page.getByTestId('case-out')).toHaveValue('école élan. hello there');
  await page.getByTestId('case-title').click();
  await expect(page.getByTestId('case-out')).toHaveValue('École Élan. Hello There');
  await page.getByTestId('case-sentence').click();
  await expect(page.getByTestId('case-out')).toHaveValue('École élan. Hello there');
});

test('AC-3: filler text has exactly the requested words, sentences or characters', async ({ page }) => {
  await page.getByTestId('filler-amount').fill('25');
  await page.getByTestId('filler-go').click();
  await expect(page.getByTestId('filler-note')).toContainText('Generated 25 words');
  const words = (await page.getByTestId('filler-out').inputValue()).trim().split(/\s+/).length;
  expect(words).toBe(25);
  await page.getByTestId('filler-unit').selectOption('characters');
  await page.getByTestId('filler-amount').fill('120');
  await page.getByTestId('filler-go').click();
  expect([...(await page.getByTestId('filler-out').inputValue())].length).toBe(120);
  await page.getByTestId('filler-unit').selectOption('sentences');
  await page.getByTestId('filler-amount').fill('4');
  await page.getByTestId('filler-go').click();
  expect((await page.getByTestId('filler-out').inputValue()).match(/\./g)?.length).toBe(4);
});

test('AC-3: an invalid amount is explained, and a huge one is shortened', async ({ page }) => {
  await page.getByTestId('filler-amount').fill('0');
  await page.getByTestId('filler-go').click();
  await expect(page.getByTestId('filler-note')).toContainText(/whole number/);
  await page.getByTestId('filler-amount').fill('99999999');
  await page.getByTestId('filler-go').click();
  await expect(page.getByTestId('filler-note')).toContainText('Shortened to the limit of 5,000 words');
});

test('AC-4: using every tool makes no request that carries the text', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('text-in').fill('secret-sentence-xyz');
  await page.getByTestId('case-upper').click();
  await page.getByTestId('filler-go').click();
  await expect(page.getByTestId('case-out')).toHaveValue('SECRET-SENTENCE-XYZ');
  expect(seen.filter((s) => /secret-sentence-xyz/i.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin))).toEqual([]);
});

// FEATURE-065
test('FEATURE-065: remove duplicates, sort and copy work from the tabs', async ({ page }) => {
  await page.getByTestId('kit-in').fill('b\na\nb\nA');
  await page.getByTestId('dedupe-case').uncheck();
  await expect(page.getByTestId('dedupe-out')).toHaveValue('b\na');
  await expect(page.getByTestId('dedupe-note')).toContainText('2 lines removed');
  await page.getByTestId('kit-tab-sort').click();
  await page.getByTestId('kit-in').fill('10\n9\n2');
  await page.getByTestId('sort-az').click();
  await expect(page.getByTestId('sort-out')).toHaveValue('10\n2\n9');
  await page.getByTestId('sort-numeric').click();
  await expect(page.getByTestId('sort-out')).toHaveValue('2\n9\n10');
});

test('FEATURE-065: diff, replace with a bad pattern, slug and reading time', async ({ page }) => {
  await page.getByTestId('kit-tab-diff').click();
  await page.getByTestId('kit-in').fill('one\ntwo\nthree');
  await page.getByTestId('diff-b').fill('one\n2\nthree');
  await expect(page.getByTestId('diff-note')).toContainText('1 line removed, 1 line added');
  await expect(page.locator('[data-diff="remove"]')).toHaveText('- two');
  await page.getByTestId('diff-b').fill('one\ntwo\nthree');
  await expect(page.getByTestId('diff-note')).toHaveText('No differences');

  await page.getByTestId('kit-tab-replace').click();
  await page.getByTestId('kit-in').fill('cat Cat concat');
  await page.getByTestId('replace-find').fill('cat');
  await page.getByTestId('replace-with').fill('dog');
  await page.getByTestId('replace-word').check();
  await expect(page.getByTestId('replace-out')).toHaveValue('dog Cat concat');
  await page.getByTestId('replace-case').uncheck();
  await expect(page.getByTestId('replace-out')).toHaveValue('dog dog concat');
  await page.getByTestId('replace-case').check();
  await expect(page.getByTestId('replace-out')).toHaveValue('dog Cat concat');
  await expect(page.getByTestId('replace-note')).toContainText('1 replacement made');
  await page.getByTestId('replace-regex').check();
  await page.getByTestId('replace-find').fill('(');
  await expect(page.getByTestId('replace-note')).toHaveText('That pattern is not valid');
  await expect(page.getByTestId('replace-out')).toHaveValue('cat Cat concat');

  await page.getByTestId('kit-tab-slug').click();
  await page.getByTestId('kit-in').fill('  Héllo, Wörld!! 2026  ');
  await expect(page.getByTestId('slug-out')).toHaveValue('hello-world-2026');

  await page.getByTestId('kit-tab-time').click();
  await page.getByTestId('kit-in').fill(Array(400).fill('word').join(' '));
  await expect(page.getByTestId('time-silent')).toHaveText('2 minutes');
  await expect(page.getByTestId('time-result')).toContainText('200 words a minute');
});

test('FEATURE-065: repeat caps the count and reverse keeps the emoji whole', async ({ page }) => {
  await page.getByTestId('kit-tab-repeat').click();
  await page.getByTestId('kit-in').fill('ab');
  await page.getByTestId('repeat-times').fill('3');
  await expect(page.getByTestId('repeat-out')).toHaveValue('ab ab ab');
  await page.getByTestId('repeat-times').fill('5000');
  await expect(page.getByTestId('repeat-note')).toContainText('the limit is 1,000 copies');
  await page.getByTestId('kit-tab-reverse').click();
  await page.getByTestId('kit-in').fill('a👍b');
  await expect(page.getByTestId('reverse-out')).toHaveValue('b👍a');
});

test('FEATURE-065 AC-12: tabs move with arrow keys and every control has a name', async ({ page }) => {
  const first = page.getByTestId('kit-tab-dedupe');
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('kit-tab-sort')).toBeFocused();
  await expect(page.getByTestId('kit-tab-sort')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByTestId('kit-tab-time')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('kit-tab-dedupe')).toBeFocused();
  await page.keyboard.press('Tab'); // into the panel
  await expect(page.getByTestId('kit-in')).toBeFocused();
  await expect(page.getByRole('tablist', { name: 'More text tools' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Lines to clean' })).toBeVisible();
});

test('FEATURE-065 AC-2: the new tools send no request carrying the text', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  for (const t of ['dedupe', 'sort', 'diff', 'replace', 'repeat', 'reverse', 'slug', 'time']) {
    await page.getByTestId(`kit-tab-${t}`).click();
    await page.getByTestId('kit-in').fill('secret-line-xyz');
  }
  expect(seen.filter((s) => /secret-line-xyz/i.test(s))).toEqual([]);
  expect(seen.filter((s) => !s.includes(new URL(page.url()).origin))).toEqual([]);
});
