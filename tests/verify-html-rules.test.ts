// The second half of verify-html.test.ts (same method: one mutation of a good build per rule). Two files, so that vitest can run them on two cores.
import { describe, it, expect, beforeAll } from 'vitest';
import { cpSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { verifyDist } from '../scripts/verify-html.mjs';
import { requireDist, copyDist, edit, read, write, has, hasNot, withDist, firstOf, pagesOf, headEnd, mainEnd, appChunk, cssChunk, jsChunks, preactChunk, clientChunk, toolFile } from './verify-helpers';

type R = ReturnType<typeof verifyDist>;
const run = (d: string, strict: boolean | number = false): R => verifyDist(d, { strict: strict as never });
const mutate = (file: string, fn: (s: string) => string, strict: boolean | number = false) => withDist((d) => edit(d, file, fn), (d) => run(d, strict).fails as string[]);
const mutateDir = (fn: (d: string) => void, strict: boolean | number = false) => withDist(fn, (d) => run(d, strict));
const PRIV = 'privacy/index.html';

beforeAll(requireDist);

describe('verify-html: canonical / robots meta / sitemap / robots.txt', () => {
  it('canonical with attributes in the other order and without trailing slash', () => has(mutate(PRIV, (s) => s.replace(/<link rel="canonical" href="([^"]*)\/">/, '<link href="$1" rel=canonical>')), /canonical/));
  it('relative canonical', () => has(mutate(PRIV, (s) => s.replace(/<link rel="canonical" href="https:\/\/sizetune\.com([^"]*)">/, '<link rel="canonical" href="$1">')), /canonical/));
  it('rel="canonical alternate" counts as a second canonical', () => has(mutate(PRIV, (s) => headEnd(s, '<link rel="alternate canonical" href="https://sizetune.com/x/">')), /canonical links/));
  it.each([
    ['content before name', '<meta content="noindex" name="robots">'],
    ['upper case unquoted', '<META NAME=ROBOTS CONTENT=NOINDEX>'],
    ['googlebot', '<meta name="googlebot" content="noindex">'],
    ['none', '<meta name="robots" content="none">'],
  ])('robots meta any attribute order: %s', (_n, tag) => has(mutate(PRIV, (s) => headEnd(s, tag)), /noindex page/));
  it('nofollow on an indexable page', () => has(mutate(PRIV, (s) => headEnd(s, '<meta name="robots" content="nofollow">')), /nofollow/));
  it('og:url differs from canonical', () => has(mutate(PRIV, (s) => s.replace(/(<meta property="og:url" content=")[^"]*/, '$1https://sizetune.com/zzz/')), /og:url/));
  it('404 robots meta with reversed attributes is still noindex (passes)', () => hasNot(mutate('404.html', (s) => s.replace(/<meta name="robots" content="([^"]*)">/, '<meta content="$1" name="robots">')), /404/));
  it('sitemap: duplicate loc, non-canonical loc, lists 404, missing indexable page, loc without file', () => {
    has(mutate('sitemap-0.xml', (s) => s.replace('</urlset>', s.match(/<url>.*?<\/url>/)![0] + '</urlset>')), /duplicate <loc>/);
    has(mutate('sitemap-0.xml', (s) => s.replace('</urlset>', '<url><loc>https://sizetune.com/privacy</loc></url></urlset>')), /non-canonical|no file/);
    has(mutate('sitemap-0.xml', (s) => s.replace('</urlset>', '<url><loc>https://sizetune.com/404/</loc></url></urlset>')), /404|no file/);
    has(mutate('sitemap-0.xml', (s) => s.replace(/<url><loc>https:\/\/sizetune\.com\/privacy\/<\/loc>.*?<\/url>/, '')), /missing indexable \/privacy\//);
    has(mutate('sitemap-0.xml', (s) => s.replace('</urlset>', '<url><loc>https://sizetune.com/ghost/</loc></url></urlset>')), /has no file/);
  });
  it('sitemap-index: references a missing sitemap / lists itself / external', () => {
    has(mutate('sitemap-index.xml', (s) => s.replace('</sitemapindex>', '<sitemap><loc>https://sizetune.com/sitemap-9.xml</loc></sitemap></sitemapindex>')), /sitemap-9\.xml has no file/);
    has(mutate('sitemap-index.xml', (s) => s.replace('</sitemapindex>', '<sitemap><loc>https://sizetune.com/sitemap-index.xml</loc></sitemap></sitemapindex>')), /lists itself/);
    has(mutate('sitemap-index.xml', (s) => s.replace('</sitemapindex>', '<sitemap><loc>https://evil.example/s.xml</loc></sitemap></sitemapindex>')), /not a same-site/);
  });
  it('sitemap-0.xml removed while sitemap-index still names it', () => { const d = copyDist(); rmSync(join(d, 'sitemap-0.xml')); has(run(d).fails as string[], /sitemap-0\.xml has no file/); rmSync(d, { recursive: true, force: true }); });
  it('robots.txt: Disallow of an indexable page, multi-UA group, specific-UA group is fine, wrong Sitemap line', () => {
    has(mutate('robots.txt', (s) => s + '\nUser-agent: *\nDisallow: /privacy/\n'), /blocks indexable page \/privacy\//);
    has(mutate('robots.txt', (s) => s.replace('User-agent: *', 'User-agent: *\nUser-agent: googlebot').replace('Allow: /', 'Disallow: /')), /Disallow: \//);
    hasNot(mutate('robots.txt', (s) => s + '\nUser-agent: GPTBot\nDisallow: /\n'), /robots/);
    has(mutate('robots.txt', (s) => s.replace('sitemap-index.xml', 'sitemap.xml')), /Sitemap line/);
    has(mutate('robots.txt', (s) => s + '\nUser-agent: *\nDisallow: /*_astro\n'), /blocks indexable|_astro/);
  });
});

describe('verify-html: JSON-LD per type', () => {
  const ld = (file: string, fn: (j: any) => void) => mutate(file, (s) => s.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_m, a, b, c) => { const j = JSON.parse(b); fn(j); return a + JSON.stringify(j) + c; }));
  it('invalid JSON', () => has(mutate('index.html', (s) => s.replace(/(<script type="application\/ld\+json">)/, '$1{oops')), /invalid JSON-LD/));
  it.each(['name', 'url', 'applicationCategory'])('WebApplication missing %s', (k) => has(ld('index.html', (j) => { const n = j['@graph'] ? j['@graph'].find((x: any) => x['@type'] === 'WebApplication') : j; delete n[k]; }), new RegExp(`WebApplication missing ${k}`)));
  it('WebApplication url off-site', () => has(ld('index.html', (j) => { const n = j['@graph'] ? j['@graph'].find((x: any) => x['@type'] === 'WebApplication') : j; n.url = 'https://evil.example/'; }), /url is not on/));
  it.each(['headline', 'dateModified', 'mainEntityOfPage'])('Article missing %s', (k) => {
    const g = firstOf(copyDist(), 'guide');
    has(mutate(g, (s) => s.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, (m) => { const j = JSON.parse(m.replace(/<[^>]+>/g, '')); const arr = j['@graph'] ?? [j]; for (const n of arr) if (n['@type'] === 'Article') delete n[k]; return `<script type="application/ld+json">${JSON.stringify(j)}</script>`; })), new RegExp(`Article missing ${k}`));
  });
  it('Article with a bad date / wrong mainEntityOfPage', () => {
    const g = firstOf(copyDist(), 'guide');
    const f = (fn: (n: any) => void) => mutate(g, (s) => s.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, (m) => { const j = JSON.parse(m.replace(/<[^>]+>/g, '')); for (const n of j['@graph'] ?? [j]) if (n['@type'] === 'Article') fn(n); return `<script type="application/ld+json">${JSON.stringify(j)}</script>`; }));
    has(f((n) => { n.dateModified = 'yesterday'; }), /not ISO 8601/);
    has(f((n) => { n.mainEntityOfPage = 'https://sizetune.com/other/'; }), /mainEntityOfPage .* != page URL/);
  });
  it.each(['QAPage', 'Review', 'AggregateRating'])('%s type is banned', (t) => has(mutate('index.html', (s) => s.replace('"@type":"WebApplication"', `"@type":"${t}"`)), /rating\/review|FAQPage/));
  it.each([['review', '"review":{"@type":"Review"}'], ['ratingValue', '"ratingValue":4'], ['reviewCount', '"reviewCount":3']])('no %s key anywhere in JSON-LD', (_k, frag) => has(mutate('index.html', (s) => s.replace('"offers"', `${frag},"offers"`)), /rating\/review/));
  it('JSON-LD @context must be schema.org', () => has(mutate('index.html', (s) => s.replace('"@context":"https://schema.org"', '"@context":"https://evil.example"')), /@context/));
  it('unreviewed @type is a LAUNCH item (strict only)', () => { const f = (st: boolean) => mutate('index.html', (s) => s.replace('"@type":"WebApplication"', '"@type":"WebApplication","additionalType":"x"').replace('</head>', '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Recipe"}</script></head>'), st); has(f(true), /\[LAUNCH\].*unreviewed @type Recipe/); hasNot(f(false), /unreviewed/); });
  it('JSON-LD in an odd-case type attribute is still parsed', () => has(mutate('index.html', (s) => s.replace('</head>', '<script TYPE=" APPLICATION/LD+JSON ">{"@type":"FAQPage"}</script></head>')), /FAQPage/));
});

describe('verify-html: JS referenced by tool pages (network capability)', () => {
  const cases: [string, string][] = [
    ['fetch', 'fetch("/api")'], ['XMLHttpRequest', 'new XMLHttpRequest()'], ['sendBeacon', 'navigator.sendBeacon("/b",x)'], ['WebSocket', 'new WebSocket("wss://x")'],
    ['EventSource', 'new EventSource("/s")'], ['importScripts', 'importScripts("/x.js")'], ['pixel beacon', 'new Image().src="/p?"+1'], ['WebRTC', 'new RTCPeerConnection()'],
    ['dynamic import', 'import("/_astro/x.js")'], ['eval', 'eval("1")'], ['Function ctor', 'new Function("1")'], ['document.write', 'document.write("x")'],
    ['cookie', 'document.cookie="a=b"'], ['window.open', 'window.open("/")'], ['location redirect', 'location.href="/x"'], ['external URL', 'var u="https://collect.example/x"'],
    ['protocol-relative URL', 'var u="//collect.example.com/x"'], ['serviceWorker', 'navigator.serviceWorker.register("/sw.js")'], ['localStorage', 'localStorage.setItem("a","b")'],
  ];
  it.each(cases)('%s in the app chunk', (_n, code) => has(mutateDir((d) => edit(d, appChunk(d), (s) => s + `\n;${code};`)).fails as string[], /\[tool JS\]/));
  it('network primitive in the web worker chunk', () => has(mutateDir((d) => { const w = jsChunks(d).find((f) => /compress\.worker/.test(f))!; edit(d, w, (s) => s + ';self.fetch("/x");'); }).fails as string[], /\[tool JS\].*fetch/));
  it('fetch added to the Preact chunk is NOT covered by the allow-list', () => has(mutateDir((d) => edit(d, preactChunk(d), (s) => s + ';fetch("/x");')).fails as string[], /\[tool JS\].*'fetch'/));
  it('allow-listed Preact namespace URL appearing more often than audited', () => has(mutateDir((d) => edit(d, preactChunk(d), (s) => s + ';var a="http://www.w3.org/2000/svg";')).fails as string[], /re-audit/));
  it('a second dynamic import in the island client is NOT covered by the allow-list', () => has(mutateDir((d) => edit(d, clientChunk(d), (s) => s + ';import("/_astro/x.js");')).fails as string[], /\[tool JS\].*dyn-import|re-audit/));
  it('a non-literal dynamic import in the island client is NOT covered (proof of literal form)', () => has(mutateDir((d) => edit(d, clientChunk(d), (s) => s.replace(/import\(`\.\/signals\.module\.[\w-]+\.js`\)/, 'import(location.hash.slice(1))'))).fails as string[], /dyn-import/));
  it('the audited allow-list entries do not hide the same token in app code', () => has(mutateDir((d) => edit(d, appChunk(d), (s) => s + ';var a="preconnect";')).fails as string[], /resource-hint/));
  it('Worker constructed from a non-literal URL', () => has(mutateDir((d) => edit(d, appChunk(d), (s) => s + ';new Worker(location.hash.slice(1));')).fails as string[], /non-literal URL/));
  it('unreferenced JS chunk with fetch is still scanned', () => has(mutateDir((d) => write(d, '_astro/stray.js', 'fetch("/x")')).fails as string[], /\[unreferenced JS\]/));
  it('referenced chunk missing from dist', () => has(mutateDir((d) => rmSync(join(d, jsChunks(d).find((f) => /compress\.worker/.test(f))!))).fails as string[], /referenced but missing/));
  it('network primitive in an inline script on a tool page', () => has(mutate('index.html', (s) => headEnd(s, '<script>navigator.sendBeacon("/x")</script>')), /sendBeacon|CSP/));
  it('inline script network capability named explicitly', () => has(mutate('index.html', (s) => headEnd(s, '<script>new WebSocket("wss://x")</script>')), /inline script network\/side-channel capability 'websocket'/));
  it('external @import / url() in a stylesheet file', () => {
    has(mutateDir((d) => edit(d, cssChunk(d), (s) => s + '@import url(https://evil.example/a.css);')).fails as string[], /\[css\].*@import/);
    has(mutateDir((d) => edit(d, cssChunk(d), (s) => s + '@font-face{font-family:x;src:url(https://fonts.gstatic.com/x.woff2)}')).fails as string[], /\[css\].*url\(\)/);
  });
});

describe('verify-html: HUMAN placeholders and strictness levels', () => {
  const PH = '<p>[[HUMAN: owner contact email]]</p>';
  const withPh = (strict: boolean | number, extra: (s: string) => string = (s) => s) => mutate(PRIV, (s) => extra(mainEnd(s, PH)), strict);
  it('placeholders are collected and listed separately', () => {
    const r = mutateDir((d) => edit(d, PRIV, (s) => mainEnd(s, PH)));
    expect(r.placeholders).toContain('/privacy/: owner contact email');
    expect(r.hardFails.filter((x: string) => /PLACEHOLDER|HUMAN/.test(x))).toEqual([]);
  });
  it('level 0 and STRICT=1 do not fail on a placeholder', () => { hasNot(withPh(false), /PLACEHOLDER|HUMAN/); hasNot(withPh(true), /PLACEHOLDER|HUMAN/); hasNot(withPh(1), /PLACEHOLDER/); });
  it('STRICT=2 fails on every remaining placeholder', () => has(withPh(2), /^\[PLACEHOLDER\] \/privacy\/: owner contact email/));
  it('STRICT=1 still fails on non-placeholder LAUNCH rules even when placeholders are present', () => has(withPh(1, (s) => s.replace(/<meta property="og:image"[^>]*>/g, '')), /^\[LAUNCH\].*og:image/));
  it('STRICT=2 reports LAUNCH and PLACEHOLDER together', () => { const f = withPh(2, (s) => s.replace(/<meta property="og:image"[^>]*>/g, '')); has(f, /\[LAUNCH\]/); has(f, /\[PLACEHOLDER\]/); });
  it('a placeholder in an attribute / JSON-LD / title is found', () => {
    const r = mutateDir((d) => edit(d, PRIV, (s) => s.replace('</head>', '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"[[HUMAN: legal entity name]]"}</script></head>')));
    expect(r.placeholders).toContain('/privacy/: legal entity name');
  });
  it.each(['[[human: x]]', '[[HUMAN]]', '[[HUMAN:]]', '[[ HUMAN : x ]]', '[[HUMAN: unterminated'])('malformed marker %s is always a FAIL', (m) => has(mutate(PRIV, (s) => mainEnd(s, `<p>${m}</p>`)), /malformed HUMAN placeholder/));
  it('contact-method launch rule is satisfied by a mailto: link or a contact placeholder, otherwise strict-only', () => {
    const base = (s: string) => s.replace(/<a [^>]*href="mailto:[^"]*"[^>]*>/gi, '<a href="/">').replace(/\[\[HUMAN: [^\]]*(contact|email)[^\]]*\]\]/gi, 'x');
    has(mutate(PRIV, base, true), /\[LAUNCH\].*no contact method/); hasNot(mutate(PRIV, base, false), /no contact method/);
    hasNot(mutate(PRIV, (s) => mainEnd(base(s), '<p>[[HUMAN: contact email]]</p>'), true), /no contact method/);
  });
  it('orphan page is a LAUNCH item', () => {
    const r = mutateDir((d) => { for (const f of pagesOf(d, ['home', 'tool', 'guide', 'policy'])) if (f !== PRIV && /<main[\s\S]*?href="\/privacy\/"[\s\S]*?<\/main>/.test(read(d, f))) edit(d, f, (s) => s.replace(/(<main[\s\S]*?<\/main>)/, (m) => m.replace(/href="\/privacy\/"/g, 'href="/about/"'))); }, true);
    has(r.fails as string[], /\[LAUNCH\].*\/privacy\/: orphan/);
  });
  it('FAQ heading missing on a tool page is a LAUNCH item', () => {
    const f = toolFile(copyDist());
    has(mutate(f, (s) => s.replace(/(<h2[^>]*>)([^<]*(FAQ|[Qq]uestions)[^<]*)/g, '$1Other'), true), /\[LAUNCH\].*FAQ/);
  });
  it('CLI: exit codes and output for the three levels', () => {
    const d = copyDist(); edit(d, PRIV, (s) => mainEnd(s, PH));
    // the CLI reads ./dist, so run it from a directory whose `dist` is the (mutated) temp copy
    const root = mkdtempSync(join(tmpdir(), 'verify-cli-')); cpSync(d, join(root, 'dist'), { recursive: true });
    const go = (args: string[], env: Record<string, string> = {}) => spawnSync(process.execPath, [join(process.cwd(), 'scripts/verify-html.mjs'), ...args], { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' });
    const a = go([]); expect(a.status, a.stderr).toBe(0); expect(a.stdout).toMatch(/HUMAN-PLACEHOLDER: pending human input/);
    const b = go(['--strict']); expect(b.status, b.stderr).toBe(0); expect(b.stdout).toMatch(/owner contact email/);
    const c = go([], { STRICT: '1' }); expect(c.status, c.stderr).toBe(0);
    const f = go(['--final']); expect(f.status).toBe(1); expect(f.stderr).toMatch(/\[PLACEHOLDER\] \/privacy\/: owner contact email/);
    const g = go([], { STRICT: '2' }); expect(g.status).toBe(1);
    rmSync(root, { recursive: true, force: true }); rmSync(d, { recursive: true, force: true });
  }, 30_000); // copies dist and starts the verifier five times; the 5 s default is too tight on a busy machine
});
