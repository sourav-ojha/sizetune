import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

const PAGE = '/data-converter/';

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByTestId('tool')).toBeVisible();
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

const out = (page: Page) => page.getByTestId('dc-out');
const outText = (page: Page) => out(page).inputValue();

test('AC-1, AC-3: CSV converts to JSON as you type, and YAML goes to JSON and back to the same value', async ({ page }) => {
  await expect(page.getByTestId('dc-empty')).toBeVisible();
  await page.getByTestId('dc-in').fill('name,age\nAsha,30\nRaj,25');
  await expect.poll(async () => JSON.parse((await outText(page)) || 'null')).toEqual([{ name: 'Asha', age: '30' }, { name: 'Raj', age: '25' }]);
  await expect(page.getByTestId('dc-empty')).toHaveCount(0);
  await page.getByTestId('dc-from').selectOption('yaml');
  await page.getByTestId('dc-in').fill('a: 1\nb:\n  - x\n  - y');
  await expect.poll(async () => JSON.parse((await outText(page)) || 'null')).toEqual({ a: 1, b: ['x', 'y'] });
  await page.getByTestId('dc-swap').click();
  await expect(page.getByTestId('dc-from')).toHaveValue('json');
  await expect(page.getByTestId('dc-to')).toHaveValue('yaml');
  await expect.poll(() => outText(page)).toBe('a: 1\nb:\n  - x\n  - y');
});

test('AC-4: XML to JSON shows attributes and text in the documented shape, and the rule is on the page', async ({ page }) => {
  await page.getByTestId('dc-from').selectOption('xml');
  await page.getByTestId('dc-in').fill('<r><i id="1">a</i></r>');
  await expect.poll(async () => JSON.parse((await outText(page)) || 'null')).toEqual({ r: { i: { '@id': '1', '#text': 'a' } } });
  await expect(page.getByTestId('dc-rule-xml')).toContainText('#text');
});

test('AC-5, AC-6: bad input shows a linked message and no output; nested JSON to CSV shows the rule and flattened columns', async ({ page }) => {
  await page.getByTestId('dc-from').selectOption('json');
  await page.getByTestId('dc-to').selectOption('csv');
  await page.getByTestId('dc-in').fill('{"a":');
  const err = page.getByTestId('dc-error');
  await expect(err).toContainText('not valid JSON');
  await expect(err).toHaveAttribute('role', 'alert');
  await expect(page.getByTestId('dc-in')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('dc-in')).toHaveAttribute('aria-describedby', /dc-error/);
  expect(await outText(page)).toBe('');
  await page.getByTestId('dc-in').fill('[{"a":{"b":1},"tags":["x","y"]}]');
  await expect.poll(() => outText(page)).toBe('a.b,tags.0,tags.1\n1,x,y');
  await expect(page.getByTestId('dc-rule-csv')).toContainText('address.city');
  await expect(err).toHaveText('');
});

test('a file from the device is read in the browser, picks the From format and converts', async ({ page, baseURL }) => {
  const requests: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') requests.push(`${r.method()} ${r.url()}`); });
  await page.getByTestId('dc-file').setInputFiles({ name: 'people.json', mimeType: 'application/json', buffer: Buffer.from('[{"n":"Asha","q":"say \\"hi\\", ok"}]') });
  await expect(page.getByTestId('dc-from')).toHaveValue('json');
  await page.getByTestId('dc-to').selectOption('csv');
  await expect.poll(() => outText(page)).toBe('n,q\nAsha,"say ""hi"", ok"');
  expect(requests, baseURL).toEqual([]);
});

test('a binary file and an oversize file are refused with a message and nothing is converted', async ({ page }) => {
  await page.getByTestId('dc-file').setInputFiles({ name: 'photo.csv', mimeType: 'text/csv', buffer: Buffer.from([0x89, 0x50, 0x00, 0x01, 0x02]) });
  await expect(page.getByTestId('dc-error')).toContainText('does not look like a text file');
  await page.getByTestId('dc-file').setInputFiles({ name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.alloc(5_000_001, 'a') });
  await expect(page.getByTestId('dc-error')).toContainText('larger than 5 MB');
  expect(await outText(page)).toBe('');
});

test('Copy puts exactly the result on the clipboard, and Download offers a file named by the format', async ({ page }) => {
  await page.evaluate(() => {
    (window as unknown as { __copied: string[] }).__copied = [];
    document.execCommand = (cmd: string) => {
      const el = document.activeElement as HTMLTextAreaElement | null;
      if (cmd === 'copy' && el) (window as unknown as { __copied: string[] }).__copied.push(el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0));
      return true;
    };
  });
  await page.getByTestId('dc-in').fill('a,b\n1,2');
  await expect.poll(() => outText(page)).not.toBe('');
  const result = await outText(page);
  await page.getByTestId('dc-out-copy').click();
  await expect(page.getByTestId('dc-out-status')).toHaveText('Copied.');
  expect(await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)).toEqual([result]);
  const link = page.getByTestId('dc-out-download');
  await expect(link).toHaveAttribute('download', 'converted.json');
  await expect(link).toHaveAttribute('href', /^blob:/);
  const [dl] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(dl.suggestedFilename()).toBe('converted.json');
  expect(readFileSync((await dl.path())!, 'utf8')).toBe(result);
  await page.getByTestId('dc-to').selectOption('yaml');
  await expect(link).toHaveAttribute('download', 'converted.yaml');
});

test('AC-13: converting sends no request that carries the data', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await page.getByTestId('dc-in').fill('secret,value\nTOPSECRET-123,9');
  await expect.poll(() => outText(page)).toContain('TOPSECRET-123');
  expect(sent.filter((s) => /TOPSECRET/.test(decodeURIComponent(s)))).toEqual([]);
});
