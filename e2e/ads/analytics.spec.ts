import { test, expect } from '@playwright/test';

// Visit counts (src/config/analytics.mjs) in a real browser. Cloudflare is simulated; nothing leaves the machine. The stand-in reports the way
// the real script does (a JSON POST to the same address), so a CSP that blocks either address fails here.
const SCRIPT = 'https://static.cloudflareinsights.com/beacon.min.js';
const ENDPOINT = 'https://cloudflareinsights.com/cdn-cgi/rum';
const STAND_IN = `
  const s = document.querySelector('script[data-cf-beacon]');
  const x = new XMLHttpRequest(); x.open('POST', '${ENDPOINT}'); x.setRequestHeader('content-type', 'application/json');
  x.send(JSON.stringify({ siteToken: JSON.parse(s.dataset.cfBeacon).token, location: location.origin + location.pathname }));`;

for (const path of ['/', '/merge-pdf/', '/guides/photo-size-for-online-forms/', '/privacy/']) {
  test(`${path} loads the script and may report to Cloudflare, once and to nobody else`, async ({ page, baseURL }) => {
    const reports: string[] = [], scripts: string[] = [], others: string[] = [], blocked: string[] = [];
    page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) blocked.push(m.text()); });
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };
    await page.route((u) => u.origin !== baseURL && u.protocol.startsWith('http'), (route) => {
      const r = route.request();
      if (r.url() === SCRIPT) { scripts.push(r.url()); return route.fulfill({ contentType: 'text/javascript', headers: cors, body: STAND_IN }); }
      if (r.url() === ENDPOINT) { if (r.method() === 'POST') reports.push(r.postData() ?? ''); return route.fulfill({ status: 204, headers: cors }); }
      others.push(r.url()); return route.abort();
    });
    await page.goto(path);
    await expect.poll(() => reports.length).toBe(1);
    expect(JSON.parse(reports[0])).toEqual({ siteToken: '0123456789abcdef0123456789abcdef', location: `${baseURL}${path}` });
    expect(scripts).toHaveLength(1);
    expect(blocked).toEqual([]);
    expect(others.filter((u) => !/googlesyndication|fundingchoicesmessages/.test(u)), 'the guide also has test ads in this build').toEqual([]);
  });
}

test('a blocked script (ad blocker, offline) does not stop a tool', async ({ page, baseURL }) => {
  await page.route((u) => u.origin !== baseURL && u.protocol.startsWith('http'), (route) => route.abort());
  await page.goto('/');
  await page.getByTestId('file').setInputFiles('public/examples/portrait-100kb.jpg');
  await expect(page.getByTestId('download')).toBeVisible({ timeout: 30_000 });
});
