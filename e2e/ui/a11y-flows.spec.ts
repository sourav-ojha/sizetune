import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { NOISE, bombPng, unreadablePng, tab, file, flatPng, isJpeg, openTool, pick, resize, signaturePng } from './helpers';

/** Presses Tab until the element with this data-testid has focus (fails if it takes more than `max` presses = unreachable by keyboard). */
async function tabTo(page: Page, testId: string, max = 120, back = false) {
  const path: string[] = [];
  for (let i = 0; i < max; i++) {
    const at = await page.evaluate(() => {
      const w = window as unknown as { lastFocus: Element | null };
      w.lastFocus = document.activeElement;
      return document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName ?? 'none';
    });
    if (at === testId) return i;
    path.push(at);
    await tab(page, back);
    // let this press land before the next one, or a stop can be passed without being seen
    await page.waitForFunction(() => document.activeElement !== (window as unknown as { lastFocus: Element | null }).lastFocus, undefined, { timeout: 500 }).catch(() => undefined);
  }
  throw new Error(`"${testId}" not reachable by Tab within ${max} presses. Path: ${path.join(' > ')}`);
}

const focusVisible = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement;
  const has = (e: Element | null) => { if (!e) return false; const c = getComputedStyle(e); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0; };
  return has(el) || has(el.closest('label')) || has(el.closest('summary'));
});

test.describe('keyboard only', () => {
  test('pick (file chooser opened from the keyboard) -> preset (resizes by itself) -> download, without a mouse', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('preset-100').click(); // hydration barrier only (the mouse is not used afterwards)
    await page.reload();
    await expect(page.getByTestId('tool')).toBeVisible();
    await page.waitForLoadState('networkidle');
    // networkidle does not mean hydrated: Tabbing to the SSR'd input and then hydrating drops focus, so Enter opens no chooser
    await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
    await tabTo(page, 'file');
    expect(await focusVisible(page), 'file chooser shows a focus ring').toBe(true);
    // arm the chooser interception and round-trip to the page BEFORE the key: the listener enables interception asynchronously,
    // and a keypress that wins that race opens the native (invisible) dialog, so no 'filechooser' event ever arrives
    const chooserEvent = page.waitForEvent('filechooser');
    await page.evaluate(() => undefined);
    await page.keyboard.press('Enter');
    const chooser = await chooserEvent;
    await chooser.setFiles(NOISE);
    await expect(page.getByTestId('file-info')).toContainText('noise.png');
    await tabTo(page, 'preset-20');
    expect(await focusVisible(page)).toBe(true);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('preset-20')).toHaveAttribute('aria-pressed', 'true');
    // the change resizes by itself; focus stays on the setting the keyboard user just changed (it is not pulled to the result)
    await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('preset-20')).toBeFocused();
    await expect(page.getByTestId('status')).toContainText(/Finished/);
    await tabTo(page, 'download', 120, true);
    expect(await focusVisible(page)).toBe(true);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    expect(isJpeg(fsRead(await dl.path()))).toBe(true);
    // and back to the start with the keyboard
    await tabTo(page, 'reset');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('file')).toBeFocused();
  });

  const TOOLS = [
    { name: 'image tool', url: '/', auto: true, pickFile: () => NOISE as string | { name: string; mimeType: string; buffer: Buffer } },
    { name: 'signature tool', url: '/resize-signature/', auto: false, pickFile: () => file('sig.png', signaturePng()) },
  ];
  for (const tool of TOOLS) {
    // the image tool starts by itself, so there is no click to vary; the signature tool still starts from its Resize button
    for (const how of (tool.auto ? ['the automatic run'] : ['mouse click on Resize', 'Enter on Resize', 'Space on Resize']) as string[]) {
      test(`${tool.name}: Escape cancels a run started by ${how} (no need to focus Cancel first); focus is on Cancel, then back on Resize`, async ({ page }) => {
        let release!: () => void;
        const gate = new Promise<void>((r) => (release = r));
        await page.route('**/_astro/*worker*.js', async (route) => { await gate; await route.continue(); });
        await openTool(page, tool.url);
        if (tool.auto) { await page.getByTestId('preset-30').click(); await pick(page, tool.pickFile()); }
        else {
          await pick(page, tool.pickFile());
          await page.getByTestId('preset-30').click();
          if (how === 'mouse click on Resize') await page.getByTestId('run').click();
          else { await page.getByTestId('run').focus(); await page.keyboard.press(how === 'Enter on Resize' ? 'Enter' : 'Space'); }
        }
        await expect(page.getByTestId('progress')).toBeVisible();
        // signature tool: focus moves to Cancel when its Resize button unmounts. Automatic runs leave focus where the user is (a setting, the file chooser).
        if (!tool.auto) await expect(page.getByTestId('cancel'), 'focus moves to Cancel when the run starts (the Resize button unmounted)').toBeFocused();
        await page.evaluate(() => (document.activeElement as HTMLElement).blur()); // worst case: focus lost to <body>
        expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
        await page.keyboard.press('Escape');
        await expect(page.getByTestId('progress')).toHaveCount(0);
        await expect(page.getByTestId('run')).toBeFocused();
        await expect(page.getByTestId('file-info')).toContainText(/noise\.png|sig\.png/);
        await expect(page.getByTestId('preset-30')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByRole('alert')).toHaveCount(0);
        release();
        await page.waitForTimeout(800);
        await expect(page.getByTestId('result')).toHaveCount(0); // the cancelled run never shows up later
      });
    }
    test(`${tool.name}: the Cancel button works by keyboard`, async ({ page }) => {
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      await page.route('**/_astro/*worker*.js', async (route) => { await gate; await route.continue(); });
      await openTool(page, tool.url);
      await pick(page, tool.pickFile());
      if (!tool.auto) await page.getByTestId('run').click();
      await expect(page.getByTestId('progress')).toBeVisible();
      if (tool.auto) await page.getByTestId('cancel').focus(); // reached by Tab in real use; automatic runs do not move focus
      await expect(page.getByTestId('cancel')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('progress')).toHaveCount(0);
      await expect(page.getByTestId('run')).toBeFocused();
      release();
    });
    test(`${tool.name}: Escape works at once: pressed right after clicking Resize (no waiting for the progress UI)`, async ({ page }) => {
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      await page.route('**/_astro/*worker*.js', async (route) => { await gate; await route.continue(); });
      await openTool(page, tool.url);
      await pick(page, tool.pickFile());
      if (tool.auto) await expect(page.getByTestId('progress')).toBeVisible(); else await page.getByTestId('run').click();
      await page.keyboard.press('Escape'); // immediately: nothing awaited in between
      await expect(page.getByTestId('progress')).toHaveCount(0);
      await expect(page.getByTestId('run')).toBeEnabled();
      release();
      await page.waitForTimeout(800);
      await expect(page.getByTestId('result')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
    if (!tool.auto) test(`${tool.name}: Escape in the SAME task as the click (0 ms) still cancels`, async ({ page }) => {
      await openTool(page, tool.url);
      await pick(page, tool.pickFile());
      await page.evaluate(() => {
        (document.querySelector('[data-testid=run]') as HTMLButtonElement).click();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      await page.waitForTimeout(2000);
      await expect(page.getByTestId('result')).toHaveCount(0); // the run never delivered a result
      await expect(page.getByTestId('progress')).toHaveCount(0);
      await expect(page.getByTestId('run')).toBeEnabled();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
    test(`${tool.name}: Escape does nothing when no run is in progress`, async ({ page }) => {
      await openTool(page, tool.url);
      await pick(page, tool.pickFile());
      if (tool.auto) await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('file-info')).toBeVisible();
      if (tool.auto) await expect(page.getByTestId('result')).toBeVisible(); else await expect(page.getByTestId('run')).toBeEnabled();
    });
  }

  test('crop editor by keyboard: reachable, visible focus, move + resize + typed numbers', async ({ page }) => {
    await openTool(page, '/resize-signature/');
    await pick(page, file('sig.png', signaturePng()));
    await page.getByTestId('file').focus(); // start from the file chooser (Firefox continues from the last clicked control, which is below the crop box)
    await tabTo(page, 'crop-box');
    expect(await focusVisible(page), 'crop box has a visible focus indicator').toBe(true);
    const crop = async () => ({ x: await page.getByTestId('crop-x').inputValue(), w: await page.getByTestId('crop-width').inputValue() });
    await page.getByTestId('crop-width').fill('300');
    await page.getByTestId('crop-box').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Alt+ArrowRight');
    expect(await crop()).toEqual({ x: '1', w: '301' });
    await tabTo(page, 'crop-x'); // next stop after the box is the numeric fields
    expect(await focusVisible(page)).toBe(true);
    await tab(page);
    await expect(page.getByTestId('crop-y')).toBeFocused();
    // the box announces its geometry
    expect(await page.getByTestId('crop-box').getAttribute('aria-label')).toMatch(/Crop box: left \d+, top \d+, \d+ by \d+ pixels/);
  });

  test('every control in every state shows a focus indicator, and Tab never gets stuck', async ({ page }) => {
    await openTool(page);
    await pick(page, NOISE);
    await page.getByTestId('advanced').locator('summary').click();
    await page.getByTestId('width').fill('300');
    await page.getByTestId('height').fill('100');
    await resize(page);
    await expect(page.getByTestId('result-heading')).not.toBeFocused(); // the user is typing in a setting: an automatic run never takes focus away
    await page.getByTestId('file').focus();
    const seen = new Set<string>();
    const missing: string[] = [];
    for (let i = 0; i < 90; i++) {
      await tab(page);
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return { id: el.getAttribute('data-testid') ?? el.tagName, inTool: !!document.querySelector('[data-testid=tool]')?.contains(el) };
      });
      if (!info.inTool) break;
      seen.add(info.id);
      if (!(await focusVisible(page))) missing.push(info.id);
    }
    expect(missing, 'controls without a visible focus indicator').toEqual([]);
    expect(seen.size, [...seen].join(', ')).toBeGreaterThan(25);
    expect(await page.evaluate(() => !document.querySelector('[data-testid=tool]')!.contains(document.activeElement)), 'Tab left the tool (no trap)').toBe(true);
    // and Shift+Tab goes back in
    await tab(page, true);
    expect(await page.evaluate(() => document.querySelector('[data-testid=tool]')!.contains(document.activeElement))).toBe(true);
  });
});

const fsRead = (p: string) => fs.readFileSync(p);

test.describe('reduced motion', () => {
  test('nothing animates or transitions in any tool state with prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openTool(page);
    await pick(page, NOISE);
    await resize(page);
    const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.transitionDuration) > 0 || (c.animationName !== 'none' && parseFloat(c.animationDuration) > 0); }).map((e) => e.tagName + '.' + String(e.className).slice(0, 40)));
    expect(moving).toEqual([]);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).not.toBe('smooth');
  });
});

for (const vp of [{ name: '320 px wide (400% zoom reflow)', width: 320, height: 640 }, { name: '640 px wide (200% zoom)', width: 640, height: 400 }]) {
  test.describe(`reflow: ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    const layout = (page: Page) => page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const clipped: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('[data-testid=tool] :is(button, a[href], input:not(.sr-only), select, summary, [role=group][tabindex], progress, img)')) {
        if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.left < -0.5 || r.right > vw + 0.5) clipped.push(`${el.getAttribute('data-testid') ?? el.tagName} [${Math.round(r.left)}..${Math.round(r.right)}] of ${vw}`);
      }
      return { overflow: document.documentElement.scrollWidth - vw, clipped };
    });
    for (const url of ['/', '/resize-signature/']) {
      test(`${url}: no horizontal scroll and no clipped controls in empty, loaded, advanced and result states`, async ({ page }) => {
        await openTool(page, url);
        const check = async (label: string) => { const l = await layout(page); expect(l.overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(0); expect(l.clipped, `${label}: clipped controls`).toEqual([]); };
        await check('empty');
        await pick(page, url === '/' ? NOISE : file('s.png', signaturePng()));
        await check('file loaded');
        await page.getByTestId('advanced').locator('summary').click();
        await check('advanced open');
        await resize(page);
        await check('result');
        if (url === '/') { await page.getByTestId('compare-slider').focus(); await check('compare'); }
      });
    }
    test('long file names and long messages wrap instead of overflowing', async ({ page }) => {
      await openTool(page);
      await pick(page, file(`${'a-very-long-photo-name-'.repeat(8)}.png`, flatPng(200, 100)));
      await page.getByTestId('advanced').locator('summary').click();
      await page.getByTestId('min-size').fill('90');
      await page.getByTestId('preset-100').click();
      await resize(page);
      const l = await layout(page);
      expect(l.overflow).toBeLessThanOrEqual(0);
      expect(l.clipped).toEqual([]);
    });
  });
}

test.describe('screen-reader semantics (accessibility tree)', () => {
  test('ok result: heading + status only; no alert; one live region; the result panel itself is not live', async ({ page }) => {
    await openTool(page);
    await pick(page, NOISE);
    await resize(page);
    const snap = await page.getByTestId('result').ariaSnapshot();
    expect(snap).toMatch(/heading "✓ Your image is ready"|heading "Your image is ready"/);
    expect(snap).toContain('link "Download');
    expect(snap).toContain('button "Process another image"');
    expect(snap).not.toMatch(/\balert\b/);
    expect(await page.getByRole('alert').count()).toBe(0);
    expect(await page.getByRole('status').count()).toBe(1);
    expect(await page.getByTestId('result').evaluate((el) => !!el.querySelector('[aria-live],[role=status],[role=alert]') || el.hasAttribute('aria-live'))).toBe(false);
    await expect(page.getByRole('status')).toContainText(/^Finished\. The result is/);
  });

  test('warnings (below_min, larger than original) are announced once, via the status region, never as alerts', async ({ page }) => {
    await openTool(page);
    await pick(page, file('tiny.png', flatPng()));
    await page.getByTestId('format-jpeg').check();
    await page.getByTestId('advanced').locator('summary').click();
    await page.getByTestId('min-size').fill('50');
    await page.getByTestId('preset-100').click();
    await resize(page);
    const snap = await page.getByTestId('result').ariaSnapshot();
    expect(snap).toContain('Minimum size not reached');
    expect(snap).toContain('link "Download anyway');
    expect(snap).not.toMatch(/link "Download:/); // no primary download for a failed target
    expect(await page.getByRole('alert').count()).toBe(0);
    await expect(page.getByRole('status')).toContainText('target was not met');
    // the status text is not the same sentence as the focused heading (no duplicate announcement of identical text)
    const heading = (await page.getByTestId('result-heading').textContent())!.replace(/^[^A-Za-z]+/, '').trim();
    expect((await page.getByRole('status').textContent())!).not.toContain(heading);
  });

  test('errors: exactly one alert, and the status region stays silent', async ({ page }) => {
    await page.route('**/_astro/*worker*.js', (r) => r.abort()); // a run-time failure that every browser reproduces (decoders differ in how strict they are)
    await openTool(page);
    await page.getByTestId('file').setInputFiles(file('x.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/svg+xml'));
    await expect(page.getByRole('alert')).toHaveCount(1);
    expect((await page.getByRole('status').textContent())!.trim()).toBe('');
    await pick(page, file('ok.png', flatPng(100, 100))); // the automatic run fails (worker blocked)
    await expect(page.getByRole('alert')).toHaveCount(1, { timeout: 20_000 });
    expect((await page.getByRole('status').textContent())!.trim()).toBe('');
  });

  test('form semantics: groups have legends, toggle buttons expose pressed state, errors are tied to their fields', async ({ page }) => {
    await openTool(page);
    await pick(page, NOISE);
    await page.getByTestId('target').fill('abc');
    const snap = await page.getByTestId('tool').ariaSnapshot();
    expect(snap).toContain('group "Maximum file size"');
    expect(snap).toContain('group "Output format"');
    expect(snap).toMatch(/button "10 KB"/);
    expect(await page.getByTestId('target').getAttribute('aria-invalid')).toBe('true');
    const described = await page.getByTestId('target').getAttribute('aria-describedby');
    expect(await page.locator(`[id="${described}"]`).textContent()).toContain('Enter a size');
    for (const kb of [10, 20, 30, 50, 100, 200]) expect(await page.getByTestId(`preset-${kb}`).getAttribute('aria-pressed')).toMatch(/true|false/);
  });

  test('compare control: slider has a name, a value text, and the quick buttons expose pressed state', async ({ page }) => {
    await openTool(page);
    await pick(page, NOISE);
    await resize(page);
    const snap = await page.getByTestId('compare').ariaSnapshot();
    expect(snap).toMatch(/slider "Comparison slider/);
    expect(snap).toContain('img "Original image"');
    expect(snap).toContain('img "Result image"');
    await expect(page.getByTestId('compare-slider')).toHaveAttribute('aria-valuetext', /on the left/);
  });
});
