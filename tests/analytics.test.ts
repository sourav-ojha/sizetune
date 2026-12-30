// Visit counts (Cloudflare Web Analytics, src/config/analytics.mjs). Builds the site once WITH a test token into a temp dir, then checks the
// verifiers accept exactly that script and nothing near it (mutations run on temp copies). The default build in dist/ has none.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ANALYTICS_ENDPOINT, ANALYTICS_SCRIPT, analyticsConfig } from '../src/config/analytics.mjs';
import { verifyPrivacy } from '../scripts/verify-privacy.mjs';
import { verifyDist } from '../scripts/verify-html.mjs';
import { edit, has, headEnd, htmlFiles, read, requireDist } from './verify-helpers';

const TOKEN = '0123456789abcdef0123456789abcdef';
const TAG = /<script type="module" src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js"[^>]*><\/script>/;
let built: string;
function privacyWith(mutate: (d: string) => void): string[] {
  const d = mkdtempSync(join(tmpdir(), 'analytics-mut-'));
  try { cpSync(built, d, { recursive: true }); mutate(d); return verifyPrivacy(d).fails as string[]; } finally { rmSync(d, { recursive: true, force: true }); }
}
const home = (fn: (s: string) => string) => privacyWith((d) => edit(d, 'index.html', fn));

beforeAll(() => {
  requireDist();
  built = mkdtempSync(join(tmpdir(), 'analytics-build-'));
  const r = spawnSync('pnpm', ['exec', 'astro', 'build', '--outDir', built], { env: { ...process.env, PUBLIC_CF_ANALYTICS_TOKEN: TOKEN }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stdout + r.stderr);
}, 120_000);
afterAll(() => rmSync(built, { recursive: true, force: true }));

describe('analytics config', () => {
  it('is off without a token, on with a site token, and stops the build on anything else', () => {
    expect(analyticsConfig({}).enabled).toBe(false);
    expect(analyticsConfig({ PUBLIC_CF_ANALYTICS_TOKEN: '' }).enabled).toBe(false);
    expect(analyticsConfig({ PUBLIC_CF_ANALYTICS_TOKEN: ` ${TOKEN} ` })).toEqual({ enabled: true, token: TOKEN });
    for (const bad of ['abc', TOKEN + '0', `${TOKEN}" onload="x`]) expect(() => analyticsConfig({ PUBLIC_CF_ANALYTICS_TOKEN: bad })).toThrow(/32-character/);
  });
});

describe('default build', () => {
  it('has no trace of the script, and says so', () => {
    for (const f of htmlFiles('dist')) expect(read('dist', f), f).not.toMatch(/cloudflareinsights/);
    expect(read('dist', 'privacy/index.html')).toMatch(/no analytics scripts/);
  });
});

describe('build with a token', () => {
  it('both verifiers pass, every page carries the script once and may contact only its two addresses', () => {
    expect(verifyPrivacy(built).fails).toEqual([]);
    expect(verifyDist(built, { strict: true }).fails).toEqual([]);
    for (const f of htmlFiles(built)) {
      const s = read(built, f);
      expect(s.match(new RegExp(TAG, 'g')), f).toHaveLength(1);
      const csp = s.match(/http-equiv="content-security-policy" content="([^"]*)"/i)![1];
      expect([...csp.matchAll(/https?:[^\s;]+/g)].map((m) => m[0]).sort(), f).toEqual([ANALYTICS_ENDPOINT, ANALYTICS_SCRIPT].sort());
    }
  });

  it('the policy, About and home pages describe it and no longer deny it', () => {
    for (const f of ['index.html', 'about/index.html', 'privacy/index.html']) {
      expect(read(built, f), f).toMatch(/Cloudflare Web Analytics/);
      expect(read(built, f), f).not.toMatch(/no analytics|advertising or analytics scripts|None in the code/i);
    }
  });

  it('fails when the script is changed, repeated, moved, or missing on one page', () => {
    has(home((s) => s.replace('beacon.min.js"', 'other.js"')), /third-party origin/);
    has(home((s) => s.replace('&quot;spa&quot;:false', '&quot;spa&quot;:false,&quot;forward&quot;:{&quot;url&quot;:&quot;https://evil.example&quot;}')), /third-party origin/);
    has(home((s) => s.replace(TAG, (t) => t + t)), /third-party origin/);
    has(home((s) => { const t = s.match(TAG)![0]; return headEnd(s.replace(t, ''), t); }), /third-party origin/);
    has(home((s) => s.replace(TAG, '')), /non-self source|analytics script on/);
  });

  it('fails when the CSP names a wider or an extra address, or when a second tracker rides along', () => {
    has(home((s) => s.replace(ANALYTICS_ENDPOINT, 'https://cloudflareinsights.com')), /non-self source|must be exactly/);
    has(home((s) => s.replace(ANALYTICS_ENDPOINT, `${ANALYTICS_ENDPOINT} https://evil.example`)), /non-self source https:\/\/evil\.example/);
    has(home((s) => headEnd(s, '<script src="https://www.googletagmanager.com/gtm.js"></script>')), /tracker/);
  });

  it('fails when a page says there is no analytics, or names it in a build without it', () => {
    has(privacyWith((d) => edit(d, 'about/index.html', (s) => s.replace('</main>', '<p>This site has no analytics.</p></main>'))), /\/about\/ says there is no analytics/);
    has(privacyWith((d) => { for (const f of htmlFiles(d)) edit(d, f, (s) => s.replace(TAG, '').replace(` ${ANALYTICS_ENDPOINT}`, '').replace(` ${ANALYTICS_SCRIPT}`, '')); }), /names Cloudflare Web Analytics, which this build does not load/);
  });
});
