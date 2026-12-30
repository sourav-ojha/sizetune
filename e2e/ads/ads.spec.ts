import { test, expect, type Page } from '@playwright/test';

// FEATURE-002: consent-gated ads on guide pages only. Google is simulated; nothing leaves the machine.
const GUIDE = '/guides/photo-size-for-online-forms/';
const SHORT_GUIDE = '/guides/icon-sizes-and-sources/';
const AD_HOST = /(googlesyndication|fundingchoicesmessages|doubleclick|googletagservices|adtrafficquality)/;

// Fake consent tool: defines the IAB TCF API like Google's would. `region` decides gdprApplies; in the EEA nothing resolves
// until the test calls window.__answer(true|false) (the visitor clicking the dialog).
const cmpScript = (eea: boolean) => `
  (function () {
    var listeners = [], id = 0, state = ${eea ? 'null' : '{ gdprApplies: false, eventStatus: "tcloaded" }'};
    function fire(l) { if (state) l.cb(Object.assign({ listenerId: l.id }, state), true); }
    window.__tcfapi = function (cmd, v, cb, lid) {
      if (cmd === 'addEventListener') { var l = { id: ++id, cb: cb }; listeners.push(l); fire(l); }
      if (cmd === 'removeEventListener') listeners = listeners.filter(function (l) { return l.id !== lid; });
    };
    window.__answer = function (ok) { state = { gdprApplies: true, eventStatus: 'useractioncomplete', purpose: { consents: { 1: ok } } }; listeners.slice().forEach(fire); };
  })();`;

async function simulate(page: Page, opts: { eea?: boolean; cmp?: 'ok' | 'blocked' } = {}) {
  const hits: string[] = [];
  const violations: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
  await page.route(/cloudflareinsights\.com/, (route) => route.abort()); // visit counts: analytics.spec.ts
  await page.route(AD_HOST, async (route) => {
    const url = route.request().url();
    hits.push(url);
    if (/fundingchoicesmessages/.test(url)) {
      if (opts.cmp === 'blocked') return route.abort();
      return route.fulfill({ contentType: 'text/javascript', body: cmpScript(!!opts.eea) });
    }
    return route.fulfill({ contentType: 'text/javascript', body: 'window.__adTagLoaded = true;' });
  });
  return { hits, violations, adRequests: () => hits.filter((u) => /pagead2\.googlesyndication/.test(u)) };
}

test('EEA visitor: no ad request until consent is given, then the slot appears (AC-2)', async ({ page }) => {
  const s = await simulate(page, { eea: true });
  await page.goto(GUIDE);
  await expect(page.locator('[data-ad-box]')).toBeHidden();
  await page.waitForFunction(() => typeof (window as any).__tcfapi === 'function');
  await page.waitForTimeout(400);
  expect(s.adRequests(), 'ad tag requested before consent').toEqual([]);
  await page.evaluate(() => (window as any).__answer(true));
  await expect(page.locator('[data-ad-box]')).toBeVisible();
  expect(s.adRequests().length).toBe(1);
  expect(s.violations, 'CSP must allow exactly what the loader needs').toEqual([]);
});

test('EEA visitor who declines: no ad request, page stays fully usable', async ({ page }) => {
  const s = await simulate(page, { eea: true });
  await page.goto(GUIDE);
  await page.waitForFunction(() => typeof (window as any).__tcfapi === 'function');
  await page.evaluate(() => (window as any).__answer(false));
  await page.waitForTimeout(400);
  expect(s.adRequests()).toEqual([]);
  await expect(page.locator('[data-ad-box]')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('consent tool fails to load: no ad script, no layout break', async ({ page }) => {
  const s = await simulate(page, { cmp: 'blocked' });
  await page.goto(GUIDE);
  await page.waitForTimeout(600);
  expect(s.adRequests()).toEqual([]);
  await expect(page.locator('[data-ad-box]')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Resize an image' })).toBeVisible();
});

test('short guides and tool pages carry no ad slot, consent script or Google request (AC-1, AC-6)', async ({ page }) => {
  const s = await simulate(page, { eea: false });
  for (const path of [SHORT_GUIDE, '/', '/resize-image-to-20kb/', '/privacy/']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-ad-box]'), path).toHaveCount(0);
    expect(await page.locator('body').getAttribute('data-ads'), path).toBeNull();
  }
  expect(s.hits).toEqual([]);
});

for (const [name, size] of [['phone', { width: 375, height: 800 }], ['desktop', { width: 1280, height: 900 }]] as const) {
  test(`ad keeps clear of every button and link at ${name} width (AC-5)`, async ({ page }) => {
    await page.setViewportSize(size);
    await simulate(page, { eea: false });
    await page.goto(GUIDE);
    const box = page.locator('[data-ad-box]');
    await expect(box).toBeVisible();
    const gaps = await page.evaluate(() => {
      const ad = document.querySelector('[data-ad-box]')!.getBoundingClientRect();
      return [...document.querySelectorAll('a, button, input, select')]
        .filter((el) => !el.closest('[data-ad-box]'))
        .map((el) => { const r = el.getBoundingClientRect(); return { el: (el.textContent || el.tagName).trim().slice(0, 30), gap: Math.max(r.top - ad.bottom, ad.top - r.bottom) }; })
        .filter((g) => g.gap > -1e6);
    });
    for (const g of gaps) expect(g.gap, `${g.el} is only ${g.gap}px from the ad`).toBeGreaterThanOrEqual(48);
  });
}
