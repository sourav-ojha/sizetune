import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { NOISE, bombPng, unreadablePng, file, flatPng, openTool, pick, resize, signaturePng, transparentPng, chooseFormat, moreOptions, setLimit } from './helpers';
import { format, runAxe, unexpected } from './axe-helper';
import { affects, pagesToVisit } from '../affected';
import { buildZip } from '../../tests/helpers/raw-zip';
import { photo } from '../../tests/helpers/exif-fixtures';
import { fixture } from '../../tests/helpers/meta-fixtures';

/** Fails on ANY axe violation (all impacts) not in the justified ALLOW list (e2e/ui/axe-helper.ts). */
async function expectClean(page: Page, label: string, scope?: string) {
  const bad = unexpected(await runAxe(page, scope));
  expect(bad, `${label}\n${format(bad)}`).toEqual([]);
}

const expectCleanIn = expectClean;
const PAGES = ['/', '/resize-image-to-20kb/', '/resize-image-to-100kb/', '/resize-image-to-25kb/', '/resize-image-to-1mb/', '/resize-image-to-a4-size/', '/resize-signature/', '/resize-signature-to-10kb/', '/upsc-photo-signature-resizer/', '/resize-thumb-impression/', '/rotate-image/', '/check-image-size/', '/remove-exif-data/', '/exif-viewer/', '/image-dpi-checker-converter/', '/webp-to-jpg/', '/png-to-jpg/', '/jpg-to-png/', '/image-to-jpg/', '/instagram-image-resizer/', '/instagram-grid-splitter/', '/linkedin-image-resizer/', '/youtube-thumbnail-resizer/', '/guides/photo-size-for-online-forms/', '/guides/reduce-pdf-to-100kb/', '/guides/social-image-sizes/', '/favicon-generator/', '/guides/icon-sizes-and-sources/', '/guides/reduce-pdf-to-200kb/', '/tools/', '/date-calculators/', '/price-and-cost-calculators/', '/text-tools/', '/fancy-text-generator/', '/data-converter/', '/code-formatter/', '/developer-converters/', '/qr-code-generator/', '/barcode-generator/', '/whatsapp-link-generator/', '/latex-to-image/', '/dummy-image-generator/', '/image-to-pdf/', '/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/', '/zip-and-unzip-files/', '/signature-maker/', '/add-name-date-to-photo/', '/meme-maker/', '/timers-and-notepad/', '/merge-photo-and-signature/', '/crop-shapes/', '/join-images/', '/blur-pixelate-censor/', '/photo-effects/', '/add-watermark-to-photo/', '/adjust-image-contrast/', '/adjust-image-brightness/', '/motion-blur-image/', '/deep-fry-image/', '/colour-picker-from-image/', '/kb-mb-size-converter/', '/avif-jfif-to-jpg/', '/text-to-handwriting/', '/privacy/', '/about/', '/terms/', '/definitely-missing/'];
const VIEWPORTS = [{ name: 'desktop', width: 1280, height: 800 }, { name: 'mobile 375', width: 375, height: 800 }];

// Chromium only: these scans read static pages, and none failed in another browser alone in December 2026. The tool states below still run in all three.
for (const vp of VIEWPORTS) {
  test.describe(`axe: launch pages, ${vp.name} @chromium-only`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    for (const url of pagesToVisit(PAGES, '/definitely-missing/')) {
      test(url, async ({ page }) => {
        await page.goto(url);
        await expect(page.locator('astro-island[ssr]')).toHaveCount(0); // Astro removes the mark when the component works
        await expectClean(page, `${url} @${vp.name}`);
      });
    }
  });
}

if (affects('/')) for (const vp of VIEWPORTS) {
  test.describe(`axe: image tool states, ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    // Audit the tool itself: the surrounding page is covered by the launch-page tests above, and auditing the whole long home page
    // with a loaded image crashed Firefox's content process inside axe.run (SIGSEGV, reproducible locally).
    const expectClean = (page: Page, label: string) => expectCleanIn(page, label, '[data-testid=tool]');

    test('initial, file loaded, Advanced open', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('tool')).toBeVisible();
      await expectClean(page, 'initial');
      await openTool(page);
      await pick(page, NOISE);
      await expectClean(page, 'file loaded');
      await moreOptions(page);
      await page.getByTestId('width').fill('300');
      await page.getByTestId('height').fill('100'); // shows the Fit select
      await page.getByTestId('min-size').fill('5');
      await expectClean(page, 'advanced open (min, dimensions, fit)');
      await page.getByTestId('lock-aspect').uncheck();
      await expectClean(page, 'advanced open, aspect lock off');
    });

    test('batch: running, finished with a failure, and the ZIP button', async ({ page }) => {
      await openTool(page);
      await page.getByTestId('file').setInputFiles([file('noise.png', fs.readFileSync(NOISE)), file('ok.png', transparentPng()), file('bad.png', Buffer.from('not an image at all'))]);
      await expect(page.getByTestId('batch-panel')).toBeVisible();
      await expectClean(page, 'batch started');
      await expect(page.getByTestId('download-zip')).toBeVisible({ timeout: 60_000 });
      await expectClean(page, 'batch finished (reached, failed rows, ZIP)');
    });

    test('invalid input (field errors)', async ({ page }) => {
      await openTool(page);
      await pick(page, NOISE);
      await page.getByTestId('target').fill('abc');
      await moreOptions(page);
      await page.getByTestId('width').fill('x');
      await expectClean(page, 'field errors');
    });

    test('processing (progress + Cancel)', async ({ page }) => {
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      await page.route('**/_astro/*worker*.js', async (route) => { await gate; await route.continue(); });
      await openTool(page);
      await pick(page, NOISE); // the run starts by itself
      await expect(page.getByTestId('progress')).toBeVisible();
      await expectClean(page, 'processing');
      release();
      await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
    });

    test('ok result with before/after compare', async ({ page }) => {
      await openTool(page);
      await pick(page, NOISE);
      await resize(page);
      await expect(page.getByTestId('result')).toHaveAttribute('data-status', 'ok');
      await expectClean(page, 'ok result');
      await page.getByTestId('compare-slider').focus();
      await page.keyboard.press('End');
      await expectClean(page, 'compare, original shown');
    });

    test('below_min warning', async ({ page }) => {
      await openTool(page);
      await pick(page, file('tiny.png', flatPng()));
      await chooseFormat(page, 'jpeg');
      await moreOptions(page);
      await page.getByTestId('min-size').fill('50');
      await setLimit(page, 100);
      await resize(page);
      await expect(page.getByTestId('result')).toHaveAttribute('data-status', 'below_min');
      await expectClean(page, 'below_min');
    });

    test('larger-than-original warning', async ({ page }) => {
      await openTool(page);
      await pick(page, file('tiny.png', flatPng()));
      await setLimit(page, 200);
      await resize(page);
      await expect(page.getByTestId('larger-note')).toBeVisible();
      await expectClean(page, 'larger than original');
    });

    test('error alert (unsupported file) and run error (damaged)', async ({ page }) => {
      await page.route('**/_astro/*worker*.js', (r) => r.abort()); // run-time failure reproducible in every browser
      await openTool(page);
      await page.getByTestId('file').setInputFiles(file('x.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/svg+xml'));
      await expect(page.getByRole('alert')).toBeVisible();
      await expectClean(page, 'unsupported file alert');
      await page.getByTestId('file').setInputFiles(file('broken.png', flatPng(200, 200).subarray(0, 60)));
      await expect(page.getByRole('alert')).toContainText(/incomplete or damaged/);
      await expectClean(page, 'truncated file alert');
      await pick(page, file('ok.png', flatPng(100, 100))); // the automatic run fails
      await expect(page.getByRole('alert')).toBeVisible({ timeout: 20_000 });
      await expectClean(page, 'run error');
    });

    test('transparency: note, JPEG fill choice, custom colour', async ({ page }) => {
      await openTool(page);
      await pick(page, file('logo.png', transparentPng()));
      await expect(page.getByTestId('alpha-note')).toBeVisible();
      await expectClean(page, 'transparency note');
      await chooseFormat(page, 'jpeg');
      await expect(page.getByTestId('flatten-choice')).toBeVisible();
      await expectClean(page, 'JPEG fill choice');
      await page.getByTestId('bg-custom').check();
      await expectClean(page, 'custom fill colour');
      await resize(page);
      await expectClean(page, 'flattened result with notes');
    });

    test('opaque PNG default-JPEG note', async ({ page }) => {
      await openTool(page);
      await pick(page, NOISE);
      await expect(page.getByTestId('default-format-note')).toBeVisible();
      await expectClean(page, 'default JPEG note');
    });
  });
}

if (affects('/resize-signature/')) for (const vp of VIEWPORTS) {
  test.describe(`axe: signature tool, ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    test('crop editor, auto-trim status, result on white', async ({ page }) => {
      await openTool(page, '/resize-signature/');
      await expectClean(page, 'signature initial');
      await pick(page, file('sig.png', signaturePng()));
      await expectClean(page, 'crop editor');
      await page.getByTestId('auto-trim').click();
      await expectClean(page, 'after auto-trim');
      await resize(page);
      await expectClean(page, 'signature result');
    });
  });
}

// Never limited: every accessibility answer depends on it.
test('axe harness self-test: it really detects missing names, missing alt, low contrast and tiny targets', async ({ page }) => {
  await page.goto('/privacy/');
  await page.evaluate(() => {
    const d = document.createElement('div');
    d.innerHTML = '<button id="t-empty"></button><img id="t-img" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /><p id="t-low">Low contrast text sample</p><a id="t-tiny" href="#x">.</a><a id="t-tiny2" href="#y">.</a>';
    document.body.prepend(d);
    const p = document.getElementById('t-low')!; p.style.color = '#bbbbbb'; p.style.background = '#ffffff';
    const a = document.getElementById('t-tiny')!; a.style.display = 'inline-block'; a.style.width = '10px'; a.style.height = '10px'; a.style.fontSize = '8px';
    const a2 = document.getElementById('t-tiny2')!; a2.style.display = 'inline-block'; a2.style.width = '10px'; a2.style.height = '10px'; a2.style.fontSize = '8px'; a2.style.marginLeft = '4px'; // two undersized targets close together: fails WCAG 2.5.8 whatever else is nearby
  });
  const ids = (await runAxe(page)).map((v) => v.id);
  for (const id of ['button-name', 'image-alt', 'color-contrast', 'target-size']) expect(ids, `axe must report ${id}`).toContain(id);
});

if (affects('/data-converter/', '/code-formatter/')) for (const vp of VIEWPORTS) {
  test(`axe: data converter and code formatter states, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const ready = () => page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    await page.goto('/data-converter/');
    await ready();
    await page.getByTestId('dc-in').fill('name,age\nAsha,30');
    await expect(page.getByTestId('dc-out')).not.toHaveValue('');
    await expectClean(page, 'converter result', scope);
    await page.getByTestId('dc-in').fill('a,"b');
    await expect(page.getByTestId('dc-error')).toContainText('not valid CSV');
    await expectClean(page, 'converter error', scope);
    await page.goto('/code-formatter/');
    await ready();
    await page.getByTestId('fmt-in').fill('select a from t');
    await expect(page.getByTestId('fmt-out')).not.toHaveValue('');
    await expectClean(page, 'sql result', scope);
    await page.getByTestId('fmt-tab-url').click();
    await page.getByTestId('urlaction-decode').click();
    await page.getByTestId('fmt-in').fill('%E0%A4%A');
    await expect(page.getByTestId('fmt-error')).toContainText('Malformed');
    await expectClean(page, 'url error', scope);
    await page.getByTestId('fmt-tab-rem').click();
    await page.getByTestId('fmt-in').fill('24');
    await expect(page.getByTestId('rem-result')).toHaveText('24 px = 1.5 rem');
    await expectClean(page, 'rem result', scope);
  });
}

if (affects('/developer-converters/')) for (const vp of VIEWPORTS) {
  test(`axe: developer converters states, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/developer-converters/');
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    await page.getByTestId('b64-in').fill('héllo');
    await expect(page.getByTestId('b64-out')).not.toHaveValue('');
    await expectClean(page, 'base64 result', scope);
    await page.getByTestId('b64action-decode').click();
    await page.getByTestId('b64-in').fill('!!!');
    await expect(page.getByTestId('b64-in-error')).toContainText('not valid base64');
    await expectClean(page, 'base64 error', scope);
    await page.getByTestId('dev-tab-image').click();
    await expectClean(page, 'image empty', scope);
    await page.getByTestId('dev-tab-hex').click();
    await page.getByTestId('hex-in').fill('#f80c');
    await expect(page.getByTestId('hex-css')).toHaveValue('rgba(255, 136, 0, 0.8)');
    await expectClean(page, 'hex result', scope);
    await page.getByTestId('dev-tab-json').click();
    await page.getByTestId('json-in').fill('{"a":1}');
    await page.getByTestId('json-format').click();
    await expect(page.getByTestId('json-out')).not.toHaveValue('');
    await expectClean(page, 'json result', scope);
    await page.getByTestId('dev-tab-uuid').click();
    await page.getByTestId('uuid-generate').click();
    await expect(page.getByTestId('uuid-out')).not.toHaveValue('');
    await expectClean(page, 'uuid result', scope);
    await page.getByTestId('dev-tab-hash').click();
    await page.getByTestId('hash-in').fill('abc');
    await expect(page.getByTestId('hash-out')).not.toHaveValue('');
    await expectClean(page, 'hash result', scope);
  });
}

if (affects('/fancy-text-generator/')) for (const vp of VIEWPORTS) {
  test(`axe: fancy text results in every mode, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/fancy-text-generator/');
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    await page.getByTestId('fancy-in').fill('Hello');
    await expect(page.getByTestId('fancy-out-bold')).toHaveText('𝐇𝐞𝐥𝐥𝐨');
    await expectClean(page, 'fancy results', scope);
    await page.getByTestId('mode-emoji').click();
    await expect(page.getByTestId('emoji-out')).not.toHaveValue('');
    await expectClean(page, 'emoji results', scope);
    await page.getByTestId('mode-username').click();
    await page.getByTestId('user-keywords').fill('sky, photo');
    await expect(page.getByTestId('user-list')).toBeVisible();
    await expectClean(page, 'username results', scope);
    await page.getByTestId('mode-bio').click();
    await page.getByTestId('bio-name').fill('Asha');
    await page.getByTestId('bio-work').fill('Photographer');
    await page.getByTestId('bio-text').fill('a'.repeat(160));
    await expect(page.getByTestId('bio-count')).toContainText('10 over');
    await expectClean(page, 'bio results', scope);
  });
}

if (affects('/price-and-cost-calculators/')) for (const vp of VIEWPORTS) {
  test(`axe: price and cost calculator states, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/price-and-cost-calculators/');
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    await page.getByTestId('sale-price').fill('2000');
    await page.getByTestId('sale-percent').fill('15');
    await page.getByTestId('off-price').fill('abc');
    await expect(page.getByTestId('sale-final')).toHaveText('₹1,700.00');
    await expect(page.getByTestId('off-price-msg')).toContainText('digits');
    await expectClean(page, 'discount result and error', scope);
    await page.getByTestId('tab-margin').click();
    await page.getByTestId('margin-cost').fill('80');
    await page.getByTestId('margin-price').fill('100');
    await expect(page.getByTestId('margin-markup')).toHaveText('25.00%');
    await expectClean(page, 'margin result', scope);
    await page.getByTestId('tab-tip').click();
    await page.getByTestId('tip-bill').fill('1000');
    await page.getByTestId('tip-quick-10').click();
    await page.getByTestId('tip-people').fill('3');
    await expect(page.getByTestId('tip-note')).toBeVisible();
    await expectClean(page, 'tip result', scope);
  });
}

if (affects('/exif-viewer/')) for (const vp of VIEWPORTS) {
  test(`axe: EXIF viewer and compare states, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/exif-viewer/');
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    const add = (panel: string, name: string, buffer: Buffer) => page.getByTestId(panel).getByTestId('file').setInputFiles(file(name, buffer));
    await add('panel-metadata', 'gps.jpg', await photo('jpeg', { gps: true }));
    await expect(page.getByTestId('location')).toHaveAttribute('data-state', 'found');
    await expectClean(page, 'location found', scope);
    await add('panel-metadata', 'plain.png', await photo('png', { exif: false }));
    await expect(page.getByTestId('no-exif')).toBeVisible();
    await expectClean(page, 'no EXIF', scope);
    await add('panel-metadata', 'x.gif', Buffer.from('GIF89a and some more bytes'));
    await expect(page.getByTestId('exif-error')).toBeVisible();
    await expectClean(page, 'error', scope);
    await page.getByTestId('tab-compare').click();
    await add('side-first', 'a.jpg', fixture('photo-1200x800.jpg'));
    await add('side-second', 'b.jpg', fixture('photo-200x230.jpg'));
    await expect(page.getByTestId('compare')).toBeVisible();
    await expectClean(page, 'compare', scope);
  });
}

if (affects('/zip-and-unzip-files/')) for (const vp of VIEWPORTS) {
  test(`axe: ZIP tool states, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/zip-and-unzip-files/');
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    const make = page.getByTestId('panel-make');
    const open = page.getByTestId('panel-open');
    const pick = (panel: typeof make, name: string, data: Uint8Array) => panel.getByTestId('file').setInputFiles({ name, mimeType: 'application/zip', buffer: Buffer.from(data) });
    const long = `${'a-very-long-name-without-any-space'.repeat(5)}.pdf`;
    await pick(make, long, new Uint8Array(10));
    await make.getByTestId('zip-create').click();
    await expect(make.getByTestId('zip-result')).toBeVisible();
    await expectClean(page, 'ZIP made', scope);
    await page.getByTestId('tab-open').click();
    await pick(open, 'a.zip', buildZip([{ name: long, data: new Uint8Array(10) }, { name: 'bomb', data: new Uint8Array(1e6) }, { name: 'bad', data: new Uint8Array(10), crc: 1 }]));
    await expect(open.getByTestId('open-problem')).toBeVisible();
    await page.getByRole('button', { name: 'Download bad' }).click();
    await expect(open.getByTestId('zip-error')).toBeVisible();
    await expectClean(page, 'archive listed, refused file and error', scope);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await pick(open, 'b.zip', buildZip([{ name: 'a', data: new Uint8Array(10), flags: 1 }]));
    await expect(open.getByTestId('zip-refused')).toBeVisible();
    await expectClean(page, 'archive refused', scope);
  });
}

if (affects('/dummy-image-generator/')) for (const vp of [...VIEWPORTS, { name: 'mobile 320', width: 320, height: 640 }]) {
  test(`axe: dummy image generator states, ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/dummy-image-generator/');
    await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
    const scope = '[data-testid=tool]';
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const add = async (w: string, h: string) => { await page.getByTestId('next-w').fill(w); await page.getByTestId('next-h').fill(h); await page.getByTestId('add').click(); };
    await add('16384', '900');
    await add('16384', '900');
    await expect(page.getByTestId('add-error')).toBeVisible();
    await page.getByTestId('main-w').fill('16384');
    await page.getByTestId('main-h').fill('900');
    await page.getByTestId('fg-hex').fill('#cbd5e1');
    await expect(page.getByTestId('same-colour')).toBeVisible();
    await page.getByTestId('exact-on').check();
    await page.getByTestId('exact-unit').selectOption('bytes');
    await page.getByTestId('exact-amount').fill('10');
    await page.getByTestId('download').click();
    await expect(page.getByTestId('failure')).toBeVisible();
    await expectClean(page, 'set, notes, refused size', scope);
    await fits();
    await page.getByTestId('exact-amount').fill('99999999999');
    await page.getByTestId('main-w').fill('0');
    await page.getByTestId('bg-hex').fill('blue');
    await expect(page.getByTestId('exact-error')).toBeVisible();
    await expectClean(page, 'errors beside the fields', scope);
    await fits();
  });
}
