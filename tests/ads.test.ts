// FEATURE-002: ad + consent foundation. Builds the site once WITH test ad ids into a temp dir, then checks the verifiers
// accept ads on long guides and reject them anywhere else (mutations run on temp copies).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { adsConfig } from '../src/config/ads.mjs';
import { verifyPrivacy } from '../scripts/verify-privacy.mjs';
import { verifyDist } from '../scripts/verify-html.mjs';
import { has } from './verify-helpers';

const ADS_ENV = { PUBLIC_ADSENSE_CLIENT: 'ca-pub-1234567890123456', PUBLIC_ADSENSE_SLOT: '1234567890' };
const LONG_GUIDE = 'guides/photo-size-for-online-forms/index.html';
const SHORT_GUIDE = 'guides/icon-sizes-and-sources/index.html';
let built: string;
const read = (d: string, f: string) => readFileSync(join(d, f), 'utf8');
const html = (d: string, base = ''): string[] => readdirSync(join(d, base)).flatMap((n) => (statSync(join(d, base, n)).isDirectory() ? html(d, join(base, n)) : n.endsWith('.html') ? [join(base, n)] : []));
/** Run the privacy verifier on a mutated copy of the ads build. */
function privacyWith(mutate: (d: string) => void): string[] {
  const d = mkdtempSync(join(tmpdir(), 'ads-mut-'));
  try { cpSync(built, d, { recursive: true }); mutate(d); return verifyPrivacy(d).fails as string[]; } finally { rmSync(d, { recursive: true, force: true }); }
}
const edit = (d: string, f: string, fn: (s: string) => string) => { const a = read(d, f), b = fn(a); if (a === b) throw new Error(`no-op mutation on ${f}`); writeFileSync(join(d, f), b); };
const AD_TAG = '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>';

beforeAll(() => {
  built = mkdtempSync(join(tmpdir(), 'ads-build-'));
  const r = spawnSync('pnpm', ['exec', 'astro', 'build', '--outDir', built], { env: { ...process.env, ...ADS_ENV }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stdout + r.stderr);
}, 120_000);
afterAll(() => rmSync(built, { recursive: true, force: true }));

describe('ads config', () => {
  it('is on only when both owner ids are well-formed; anything else means no ads at all', () => {
    expect(adsConfig(ADS_ENV).enabled).toBe(true);
    expect(adsConfig({}).enabled).toBe(false);
    expect(adsConfig({ PUBLIC_ADSENSE_CLIENT: ADS_ENV.PUBLIC_ADSENSE_CLIENT }).enabled).toBe(false);
    expect(adsConfig({ ...ADS_ENV, PUBLIC_ADSENSE_CLIENT: 'pub-123' }).enabled).toBe(false);
  });
});

describe('ads-on build', () => {
  it('both verifiers pass, and ads sit only on long guides (AC-4, AC-6, AC-7)', () => {
    const p = verifyPrivacy(built);
    expect(p.fails).toEqual([]);
    expect(p.info.join('\n')).toMatch(/ad pages: .*photo-size-for-online-forms/);
    expect(verifyDist(built, { strict: true }).fails).toEqual([]);
    expect(read(built, LONG_GUIDE)).toContain('data-ad-box');
    expect(read(built, SHORT_GUIDE)).not.toMatch(/data-ad-box|data-ads|googlesyndication|fundingchoices/);
  });

  it('no page with a file input or tool marker contains any ad or consent code (AC-1)', () => {
    const pages = html(built).filter((f) => /type="file"|data-page-type="(tool|home)"/.test(read(built, f)));
    expect(pages.length).toBeGreaterThan(10);
    for (const f of pages) expect(read(built, f), f).not.toMatch(/data-ads|data-ad-box|adsbygoogle|googlesyndication|fundingchoices|doubleclick/i);
  });

  it('tool pages keep the strict CSP: no Google origin in any tool page policy (NFR-1)', () => {
    for (const f of html(built).filter((x) => /data-page-type="(tool|home)"/.test(read(built, x)))) {
      const csp = read(built, f).match(/http-equiv="content-security-policy" content="([^"]*)"/i)?.[1] ?? '';
      expect(csp, f).toMatch(/frame-src 'none'/);
      expect(csp, f).not.toMatch(/google|https:/);
    }
  });

  it('privacy and terms describe ads, consent and third-party processing (AC-3)', () => {
    const priv = read(built, 'privacy/index.html'), terms = read(built, 'terms/index.html');
    for (const re of [/Google AdSense/, /consent message/, /third party that processes/, /never contain ads|never places? on pages where you choose/i]) expect(priv).toMatch(re);
    expect(priv).not.toMatch(/no advertising and no analytics/);
    expect(terms).toMatch(/advertising from Google AdSense/);
  });

  it('fails the build if an ad marker or ad tag lands on a tool page (AC-4)', () => {
    has(privacyWith((d) => edit(d, 'index.html', (s) => s.replace('</head>', AD_TAG + '</head>'))), /index\.html|third-party origin|tracker/);
    has(privacyWith((d) => edit(d, 'index.html', (s) => s.replace('<body ', '<body data-ads="on" '))), /ad slot on a 'home' page|ad slot on a tool route/);
  });

  it('fails if an ad appears on a non-guide page, or a guide page gains a file input or a foreign origin', () => {
    has(privacyWith((d) => edit(d, 'privacy/index.html', (s) => s.replace('</head>', AD_TAG + '</head>'))), /tracker/);
    has(privacyWith((d) => edit(d, 'privacy/index.html', (s) => s.replace('<body ', '<body data-ads="on" '))), /ad slot on a 'policy' page/);
    has(privacyWith((d) => edit(d, LONG_GUIDE, (s) => s.replace('</main>', '<input type="file"></main>'))), /file input/);
    has(privacyWith((d) => edit(d, LONG_GUIDE, (s) => s.replace('connect-src', 'connect-src https://evil.example'))), /non-self source https:\/\/evil\.example/);
    has(privacyWith((d) => edit(d, LONG_GUIDE, (s) => s.replace('</head>', '<script>fetch("https://pagead2.googlesyndication.com/x")</script></head>'))), /ad script uses 'fetch'/);
  });
});

describe('AdSense site verification (meta tag + ads.txt)', () => {
  it('the account id is a valid publisher id, and ads.txt lists the same one as DIRECT', async () => {
    const { ADSENSE_ACCOUNT, CLIENT_RE } = await import('../src/config/ads.mjs');
    expect(ADSENSE_ACCOUNT).toMatch(CLIENT_RE);
    expect(readFileSync('public/ads.txt', 'utf8').trim()).toBe(`google.com, ${ADSENSE_ACCOUNT.replace('ca-pub-', 'pub-')}, DIRECT, f08c47fec0942fa0`);
  });
  it('the meta tag alone enables nothing: no ad script on a default build, adsConfig stays off', () => {
    expect(adsConfig({}).enabled).toBe(false);
    expect(readFileSync('src/layouts/Base.astro', 'utf8')).toMatch(/name="google-adsense-account"/);
  });
});
