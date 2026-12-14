import { test, expect, type Page } from '@playwright/test';

const PAGE = '/code-formatter/';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

const out = (page: Page) => page.getByTestId('fmt-out');

test('AC-7, AC-8: SQL and HTML are formatted, with the indent and keyword case options', async ({ page }) => {
  await page.getByTestId('fmt-in').fill('select a,b from t where x=1');
  await expect(out(page)).toHaveValue('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1');
  await page.getByTestId('kwcase-keep').click();
  await expect(out(page)).toHaveValue('select\n  a,\n  b\nfrom\n  t\nwhere\n  x = 1');
  await page.getByTestId('indent-4').click();
  await expect(out(page)).toHaveValue('select\n    a,\n    b\nfrom\n    t\nwhere\n    x = 1');
  await page.getByTestId('fmt-tab-html').click();
  await expect(page.getByTestId('fmt-tab-html')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('fmt-in')).toHaveValue('');
  await page.getByTestId('fmt-in').fill('<div><p>Hi</p></div>');
  await expect(out(page)).toHaveValue('<div>\n    <p>Hi</p>\n</div>');
  await page.getByTestId('fmt-tab-sql').click();
  await expect(page.getByTestId('fmt-in')).toHaveValue('select a,b from t where x=1');
});

test('an unclosed SQL string is a linked message and the output is empty', async ({ page }) => {
  await page.getByTestId('fmt-in').fill("select 'abc");
  await expect(page.getByTestId('fmt-error')).toContainText('never closed');
  await expect(page.getByTestId('fmt-in')).toHaveAttribute('aria-describedby', /fmt-error/);
  await expect(out(page)).toHaveValue('');
});

test('AC-9: JSON is minified, with the saving shown, and invalid JSON is reported', async ({ page }) => {
  await page.getByTestId('fmt-tab-minify').click();
  await page.getByTestId('fmt-in').fill('{\n  "a": [1, 2],\n  "b": "x y"\n}');
  await expect(out(page)).toHaveValue('{"a":[1,2],"b":"x y"}');
  await expect(page.getByTestId('min-size')).toContainText('smaller');
  await expect(page.getByTestId('fmt-out-download')).toHaveAttribute('download', 'minified.json');
  await page.getByTestId('fmt-in').fill('{"a":');
  await expect(page.getByTestId('fmt-error')).toContainText('not valid JSON');
  await expect(out(page)).toHaveValue('');
  await page.getByTestId('lang-css').click();
  await page.getByTestId('fmt-in').fill('a  {\n color: red;\n}\n');
  await expect(out(page)).toHaveValue('a{color:red}');
});

test('AC-10: URL encode in both modes, and decode reports a malformed sequence', async ({ page }) => {
  await page.getByTestId('fmt-tab-url').click();
  await page.getByTestId('fmt-in').fill('a b&c');
  await expect(out(page)).toHaveValue('a%20b%26c');
  await page.getByTestId('urlmode-uri').click();
  await expect(out(page)).toHaveValue('a%20b&c');
  await page.getByTestId('urlmode-component').click();
  await page.getByTestId('urlaction-decode').click();
  await page.getByTestId('fmt-in').fill('%E0%A4%A');
  await expect(page.getByTestId('fmt-error')).toContainText('Malformed percent sequence');
  await expect(out(page)).toHaveValue('');
  await page.getByTestId('fmt-in').fill('a+b%20c');
  await expect(out(page)).toHaveValue('a+b c');
  await page.getByTestId('url-plus').check();
  await expect(out(page)).toHaveValue('a b c');
});

test('AC-11: px to rem both ways, an invalid root shows an error, and the table follows the root', async ({ page }) => {
  await page.getByTestId('fmt-tab-rem').click();
  await page.getByTestId('fmt-in').fill('24');
  await expect(page.getByTestId('rem-result')).toHaveText('24 px = 1.5 rem');
  await page.getByTestId('remdir-rem').click();
  await page.getByTestId('fmt-in').fill('0.75');
  await expect(page.getByTestId('rem-result')).toHaveText('0.75 rem = 12 px');
  await expect(page.getByTestId('rem-table')).toContainText('16 px');
  await page.getByTestId('rem-root').fill('10');
  await expect(page.getByTestId('rem-result')).toHaveText('0.75 rem = 7.5 px');
  await page.getByTestId('rem-root').fill('0');
  await expect(page.getByTestId('rem-error')).toContainText('above 0');
  await expect(page.getByTestId('rem-result')).toHaveText('');
  await expect(page.getByTestId('rem-table')).toHaveCount(0);
});

test('Copy puts the result on the clipboard through a selection', async ({ page }) => {
  await page.evaluate(() => {
    (window as unknown as { __copied: string[] }).__copied = [];
    document.execCommand = (cmd: string) => {
      const el = document.activeElement as HTMLTextAreaElement | null;
      if (cmd === 'copy' && el) (window as unknown as { __copied: string[] }).__copied.push(el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0));
      return true;
    };
  });
  await page.getByTestId('fmt-in').fill('select 1');
  await expect(out(page)).toHaveValue('SELECT\n  1');
  await page.getByTestId('fmt-out-copy').click();
  await expect(page.getByTestId('fmt-out-status')).toHaveText('Copied.');
  expect(await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)).toEqual(['SELECT\n  1']);
  await expect(page.getByTestId('fmt-out-download')).toHaveAttribute('download', 'formatted.sql');
});

test('tabs use the arrow keys', async ({ page }) => {
  await page.getByTestId('fmt-tab-sql').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('fmt-tab-html')).toBeFocused();
  await expect(page.getByTestId('fmt-tab-html')).toHaveAttribute('aria-selected', 'true');
});
