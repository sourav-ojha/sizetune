// Shared helpers for scripts/verify-html.mjs and scripts/verify-privacy.mjs.
// Parser: parse5 (WHATWG-conformant HTML5 parser, the one used by jsdom/Angular/lit). It tokenises exactly like a
// browser, so unquoted/odd-case/duplicate attributes, comments, <template>, raw-text elements and mis-nested tags
// cannot hide markup from the checks the way they could from the previous regexes. Nothing here executes JS.
//
// Scanning is deliberately CONSERVATIVE: anything that merely *looks* like a risky capability is reported, and the
// only way to silence it is an explicit, justified entry in the allow-lists below (reviewed in docs/verification/VERIFIERS.md).
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative, dirname, posix } from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import { AD_CSP_ALLOW, AD_ORIGINS } from '../src/config/ads.mjs';
import { ANALYTICS_CSP, ANALYTICS_SCRIPT, TOKEN_RE, beaconData } from '../src/config/analytics.mjs';

export const SITE = 'https://sizetune.com';
export const HTML_NS = 'http://www.w3.org/1999/xhtml';

export const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

/* ------------------------------------------------------------------ allow-lists (all empty or evidence-backed) */

// External (non-SITE) RESOURCES (script/img/link/iframe/css url()...) on NON-tool pages. Tool routes never get exceptions.
// Entry: { origin: 'https://example.com', tags: ['img'], pageTypes: ['guide'], reason: '...' }. NONE today (ad-free, self-hosted).
export const EXTERNAL_RESOURCE_ALLOWLIST = [];

// Embedding tags (<iframe>/<object>/<embed>/...) are banned everywhere unless listed here. NONE today.
// Entry: { tag: 'iframe', origin: 'https://...', pageTypes: [...], reason: '...' }
export const EMBED_ALLOWLIST = [];

// Network/side-channel capability found in tool-page JS. Entry applies only to a file whose source matches `signature`
// and only up to `max` occurrences (so growth must be re-audited). Optional `only` restricts WHICH matched strings are
// covered; optional `proof` (global regex) must match at least as many times as the entry covers, i.e. every covered
// occurrence must be a recognised, literal, same-site form. `file` (regex on the dist path, leading slash stripped) pins an entry
// to the one chunk it was audited in, so app code that merely contains the signature strings gets no allowance.
// `proof` is a STICKY-style pattern (source in `proof`, group 1 = target chunk) run AT THE OFFSET of EACH covered match
// (never file-wide, so decoy strings elsewhere cannot vouch for a different call), and the target chunk must exist in dist.
// Evidence was gathered by reading the built chunks (Preact 11 + preact/compat + @astrojs/preact client, bundled by
// Astro/Vite into _astro/preact.*.js and _astro/client.*.js); full audit in docs/experiments/PREACT.md.
// Everything else the old React 19 react-dom list covered (preconnect/dns-prefetch, script injection, navigator.connection,
// react.dev error URLs) does NOT exist in the Preact chunks, so those four entries were REMOVED, not carried over.
export const JS_PRIMITIVE_ALLOWLIST = [
  { id: 'external-url', file: /^_astro\/preact\.[\w-]+\.js$/, signature: /(?=[\s\S]*foreignObject)(?=[\s\S]*http:\/\/www\.w3\.org\/1998\/Math\/MathML)(?=[\s\S]*dangerouslySetInnerHTML)/, max: 6,
    only: /^http:\/\/www\.w3\.org\/(1998\/Math\/MathML|2000\/svg|1999\/xhtml)$/,
    reason: 'preact core (diff/createElementNS) uses the SVG, MathML and XHTML XML-namespace identifiers (svg x2, MathML x2, xhtml x2 in this build) as namespace strings for createElementNS/foreignObject handling. They are identifiers, never fetched (CSP connect-src \'self\' would block it anyway).' },
  { id: 'external-url', file: /^_astro\/(QrTool|qr)\.[\w-]+\.js$/, signature: /(?=[\s\S]*createSvgTag)(?=[\s\S]*shape-rendering)/, max: 2,
    only: /^http:\/\/www\.w3\.org\/2000\/svg$/,
    reason: 'QR tool chunk (FEATURE-018): the qrcode-generator library carries the SVG XML-namespace identifier in its own SVG helper (never called here) and src/lib/qr.ts writes the same identifier as the xmlns attribute of the downloadable SVG file. Two occurrences in this build, both namespace strings that are never fetched (CSP connect-src \'self\' would block it anyway). Pinned to this chunk (named QrTool, or qr when the bundler splits the shared lib out for the WhatsApp tool, FEATURE-066), this one URL and these two signature strings; any other URL or a third occurrence still fails.' },
  { id: 'storage', file: /^_astro\/Notepad\.[\w-]+\.js$/, signature: /(?=[\s\S]*sizetune-notepad)(?=[\s\S]*pagehide)/, max: 1,
    only: /^localStorage$/,
    reason: 'Notepad chunk (FEATURE-071): the one place the site keeps anything in the browser. It reads window.localStorage once and passes it to the pure helpers in src/lib/notepad.ts, which use the single key sizetune-notepad for the text of the note, on this device only, never sent anywhere (CSP connect-src would block it anyway). One occurrence in this build; pinned to this one chunk, this one primitive and these two signature strings, so localStorage in any other chunk, any cookie, sessionStorage or IndexedDB, or a second occurrence in the notepad chunk still fails.' },
  { id: 'external-url', file: /^_astro\/BarcodeTool\.[\w-]+\.js$/, signature: /(?=[\s\S]*shape-rendering)(?=[\s\S]*text-anchor)/, max: 1,
    only: /^http:\/\/www\.w3\.org\/2000\/svg$/,
    reason: 'Barcode tool chunk (FEATURE-066): src/lib/barcode.ts writes the SVG XML-namespace identifier as the xmlns attribute of the downloadable SVG file. One occurrence in this build, a namespace string that is never fetched (CSP connect-src \'self\' would block it anyway). Pinned to this one chunk, this one URL and these two signature strings; any other URL or a second occurrence still fails.' },
  { id: 'external-url', file: /^_astro\/WhatsAppTool\.[\w-]+\.js$/, signature: /(?=[\s\S]*wa\.me)(?=[\s\S]*noopener)/, max: 1,
    only: /^https:\/\/wa\.me\/\$\{/,
    reason: 'WhatsApp link tool chunk (FEATURE-066): src/lib/whatsapp.ts builds the text of a click-to-chat link with the literal prefix https://wa.me/ (a template string). The page only shows that text and offers it as a link for the person to open; no code in the chunk fetches it, and CSP connect-src \'self\' would block it anyway. One occurrence in this build; pinned to this one chunk, this prefix and the noopener signature, so any other URL or a second occurrence still fails.' },
  { id: 'fetch', file: /^_astro\/LatexTool\.[\w-]+\.js$/, signature: /(?=[\s\S]*parseFunction)(?=[\s\S]*consumeSpaces)(?=[\s\S]*KaTeX parse error)/, max: 28,
    reason: 'LaTeX tool chunk (FEATURE-056): the bundled KaTeX 0.19.1 parser and macro expander read their next token with a method named fetch() (this.fetch().text, e.fetch(), parser.fetch(); 28 occurrences in this build, all member calls or the method definition on the Parser/MacroExpander). There is no fetch(url), XMLHttpRequest, sendBeacon or WebSocket in the chunk (read and grepped), and CSP connect-src \'self\' would block any request anyway. Pinned to this one chunk and these KaTeX signature strings; a 29th occurrence fails.' },
  { id: 'external-url', file: /^_astro\/LatexTool\.[\w-]+\.js$/, signature: /(?=[\s\S]*parseFunction)(?=[\s\S]*KaTeX parse error)(?=[\s\S]*foreignObject)/, max: 8,
    only: /^http:\/\/www\.w3\.org\/(1998\/Math\/MathML|2000\/svg)$/,
    reason: 'LaTeX tool chunk (FEATURE-056): the MathML namespace (x3) and the SVG namespace (x5) appear as namespace strings for createElementNS in KaTeX and as the xmlns that src/lib/latex.ts writes on the downloadable SVG; 8 occurrences in this build, all XML-namespace identifiers that are never fetched (CSP connect-src \'self\' would block it anyway). Pinned to this one chunk and these two URLs; any other URL or a ninth occurrence still fails.' },
  { id: 'dyn-import', file: /^_astro\/LatexTool\.[\w-]+\.js$/, signature: /latex-assets/, max: 1, proof: /import\(`\.\/(latex-assets\.[\w-]+\.js)`\)/y,
    reason: 'LaTeX tool chunk (FEATURE-056): src/components/LatexTool.tsx imports its own bundled latex-assets chunk (the KaTeX stylesheet and fonts as data URIs) when a download is made. Same-site literal relative specifier ./latex-assets.<hash>.js; `proof` requires the single import() to be exactly that literal form and the target chunk to exist in dist, so any other dynamic import or non-literal specifier still fails.' },
  { id: 'external-url', file: /^_astro\/es\.[\w-]+\.js$/, signature: /(?=[\s\S]*updateInfoDict)(?=[\s\S]*embedJpg)(?=[\s\S]*PDFDocument)/, max: 1,
    only: /^https:\/\/github\.com\/Hopding\/pdf-lib$/,
    reason: 'PDF tool chunk (FEATURE-058, FEATURE-059): the bundler puts the bundled pdf-lib 1.17.1 in the chunk named es (shared by the image-to-PDF and the four PDF page tools). pdf-lib writes its own project address into the default Producer field of a new document (PDFDocument.updateInfoDict, a string literal). src/lib/pdf-images.ts and src/lib/pdf-pages.ts then overwrite the producer with "SizeTune", so the address is never written into a PDF and never fetched (CSP connect-src \'none\' would block it anyway). One occurrence in this build; pinned to the chunk named es, the pdf-lib signature and this one URL, so any other URL or a second occurrence still fails.' },
  { id: 'dyn-import', file: /^_astro\/DataConverter\.[\w-]+\.js$/, signature: /(?=[\s\S]*papaparse\.min)(?=[\s\S]*parseAllDocuments)/, max: 3, proof: /import\(`\.\/((?:papaparse\.min|browser)\.[\w-]+\.js)`\)/y,
    reason: 'Data converter chunk (FEATURE-068): src/lib/dataconv.ts loads papaparse (MIT) and yaml (ISC) with import() so they reach only the converter page and only when text is converted (one papaparse import, two yaml imports: parse and write). Same-site literal relative specifiers ./papaparse.min.<hash>.js and ./browser.<hash>.js; `proof` requires each import() to be exactly one of those literal forms and the target chunk to exist in dist, so any other dynamic import or a non-literal specifier still fails.' },
  { id: 'xhr', file: /^_astro\/papaparse\.min\.[\w-]+\.js$/, signature: /(?=[\s\S]*UndetectableDelimiter)(?=[\s\S]*withCredentials)/, max: 1,
    reason: 'Data converter chunk (FEATURE-068): the bundled papaparse 5.7.1 contains one XMLHttpRequest, inside its NetworkStreamer, which is only used when parse() is given a URL with the download option. src/lib/dataconv.ts only passes pasted or file text and never sets download, so it cannot run (read and grepped; no fetch, sendBeacon or WebSocket in the chunk), and CSP connect-src would block a request anyway. Pinned to the papaparse chunk and these two signature strings; a second occurrence or any other primitive still fails.' },
  { id: 'dyn-import', file: /^_astro\/client\.[\w-]+\.js$/, signature: /data-preact-island-id/, max: 1, proof: /import\(`\.\/(signals\.module\.[\w-]+\.js)`\)/y,
    reason: '@astrojs/preact client hydrator lazily imports its own bundled @preact/signals chunk (same-site, literal relative specifier ./signals.module.<hash>.js) only when an island carries data-preact-signals, which SizeTune never emits (asserted by tests). `proof` requires the single import() to be exactly that literal form, so any other dynamic import (or a non-literal specifier) still fails.' },
];

/* ------------------------------------------------------------------ parsing */

export const parseDoc = (html) => parse(html, { scriptingEnabled: false }); // noscript content becomes real elements => scanned too

export function* walkNodes(node) {
  for (const c of node.childNodes ?? []) { yield c; yield* walkNodes(c); }
  if (node.content) yield* walkNodes(node.content); // <template>
}
export const isEl = (n) => typeof n.tagName === 'string';
export const isHtmlEl = (n, tag) => isEl(n) && n.namespaceURI === HTML_NS && (tag === undefined || n.tagName === tag);
export const getAttr = (el, name) => el.attrs?.find((a) => a.name === name)?.value;
export const hasAttr = (el, name) => el.attrs?.some((a) => a.name === name) ?? false;
export const tokens = (v) => (v ?? '').toLowerCase().split(/\s+/).filter(Boolean);
export const textOf = (node, skip = () => false) => {
  const out = [];
  (function rec(n) {
    for (const c of n.childNodes ?? []) {
      if (c.nodeName === '#text') out.push(c.value);
      else if (isEl(c) && !skip(c)) rec(c);
    }
  })(node);
  return out.join(' ');
};
const SKIP_TEXT = (el) => ['astro-island', 'noscript', 'script', 'style', 'template'].includes(el.tagName);
export const mainWords = (main) => (main ? textOf(main, SKIP_TEXT) : '').split(/\s+/).filter(Boolean);

export const EXEC_TYPES = /^(|module|text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript|text\/jscript|application\/x-javascript|text\/x-javascript)$/;
export const scriptType = (el) => (getAttr(el, 'type') ?? '').trim().toLowerCase();
export const isJsonLd = (el) => isHtmlEl(el, 'script') && scriptType(el) === 'application/ld+json';
export const isExecutableScript = (el) => isHtmlEl(el, 'script') && EXEC_TYPES.test(scriptType(el));
export const scriptText = (el) => (el.childNodes ?? []).map((c) => c.value ?? '').join('');

export const routeOf = (rel) => (rel === '404.html' ? '/404/' : '/' + rel.replace(/index\.html$/, ''));

/**
 * Take the one permitted analytics script (src/config/analytics.mjs) and its two CSP addresses out of a parsed page, so every other rule
 * stays exactly as strict as without it. Only the exact form is taken out: one empty <script> at the end of <body> with the expected
 * address and settings, on a page whose CSP names exactly the two addresses. Anything else stays in and fails the normal rules.
 * -> the site token, or null when nothing was taken out.
 */
export function takeAnalytics(doc) {
  const els = [...walkNodes(doc)].filter(isEl);
  const found = els.filter((e) => isHtmlEl(e, 'script') && getAttr(e, 'src') === ANALYTICS_SCRIPT);
  const metas = els.filter((e) => isHtmlEl(e, 'meta') && (getAttr(e, 'http-equiv') ?? '').toLowerCase() === 'content-security-policy');
  if (found.length !== 1 || metas.length !== 1) return null;
  const [s] = found;
  let token; try { token = JSON.parse(getAttr(s, 'data-cf-beacon') ?? '').token; } catch { return null; }
  if (typeof token !== 'string' || !TOKEN_RE.test(token) || getAttr(s, 'data-cf-beacon') !== beaconData(token)) return null;
  if (s.attrs.length !== 3 || getAttr(s, 'type') !== 'module' || scriptText(s) || !isHtmlEl(s.parentNode, 'body')) return null;
  const policy = metas[0].attrs.find((a) => a.name === 'content');
  const parts = (policy?.value ?? '').split(';').map((d) => d.trim().split(/\s+/));
  for (const [name, url] of Object.entries(ANALYTICS_CSP)) {
    const d = parts.filter(([n]) => n === name);
    if (d.length !== 1 || d[0].filter((v) => v === url).length !== 1) return null;
    d[0].splice(d[0].indexOf(url), 1);
  }
  policy.value = parts.map((d) => d.join(' ')).join('; ');
  s.parentNode.childNodes.splice(s.parentNode.childNodes.indexOf(s), 1);
  return token;
}

/** Read and parse every .html in dist. */
export function loadPages(dist) {
  const all = walk(dist);
  return all.filter((f) => f.endsWith('.html')).map((f) => {
    const html = readFileSync(f, 'utf8');
    const rel = relative(dist, f).split('\\').join('/');
    const route = routeOf(rel);
    const doc = parseDoc(html);
    const analytics = takeAnalytics(doc);
    const els = [...walkNodes(doc)].filter(isEl);
    const first = (tag) => els.find((e) => isHtmlEl(e, tag));
    const body = first('body');
    const robotsMetas = els.filter((e) => isHtmlEl(e, 'meta') && ['robots', 'googlebot'].includes((getAttr(e, 'name') ?? '').trim().toLowerCase()));
    const robotsDirs = robotsMetas.flatMap((m) => (getAttr(m, 'content') ?? '').toLowerCase().split(/[,\s]+/).filter(Boolean));
    const type = body ? getAttr(body, 'data-page-type') : undefined;
    const isTool = els.some((e) => getAttr(e, 'data-testid') === 'tool');
    const ads = !!body && getAttr(body, 'data-ads') === 'on';
    return { f, rel, route, html, doc, els, type, isTool, ads, analytics, toolRoute: type === 'tool' || type === 'home' || isTool,
      noindex: robotsDirs.includes('noindex') || robotsDirs.includes('none'), robotsDirs, robotsMetas, main: els.filter((e) => isHtmlEl(e, 'main')) };
  });
}

/* ------------------------------------------------------------------ URLs */

/** Classify a raw attribute URL relative to a page route. Browsers strip tabs/newlines and leading C0/space. */
export function classifyUrl(raw, route = '/') {
  const v = String(raw ?? '').replace(/[\t\n\r]/g, '').replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '');
  if (v === '') return { kind: 'empty', v };
  let u; try { u = new URL(v, SITE + route); } catch { return { kind: 'invalid', v }; }
  const scheme = u.protocol;
  if (scheme === 'javascript:') return { kind: 'javascript', v, u };
  if (scheme === 'data:') return { kind: 'data', v, u };
  if (scheme === 'blob:') return { kind: 'blob', v, u };
  if (scheme === 'mailto:' || scheme === 'tel:') return { kind: 'contact', v, u };
  if (scheme !== 'http:' && scheme !== 'https:') return { kind: 'other-scheme', v, u };
  if (u.origin === SITE) return { kind: 'internal', v, u, path: decodeURIComponent(u.pathname), hash: u.hash.slice(1), scheme };
  return { kind: 'external', v, u, scheme };
}
export const toFile = (dist, path) => (path.endsWith('/') ? join(dist, path, 'index.html') : join(dist, path));

export function parseSrcset(s) {
  const urls = []; let i = 0; const n = s.length;
  while (i < n) {
    while (i < n && /[\s,]/.test(s[i])) i++;
    if (i >= n) break;
    let j = i; while (j < n && !/\s/.test(s[j])) j++;
    let url = s.slice(i, j); i = j;
    if (/,+$/.test(url)) url = url.replace(/,+$/, ''); // no descriptor
    else { while (i < n && s[i] !== ',') { if (s[i] === '(') { while (i < n && s[i] !== ')') i++; } i++; } }
    if (url) urls.push(url);
  }
  return urls;
}

const NAV_LINK_RELS = new Set(['canonical', 'alternate', 'author', 'license', 'help', 'me', 'prev', 'next', 'search', 'bookmark', 'amphtml', 'sitemap']);
/** Every URL-bearing attribute of an element => [{tag, attr, url, nav}] (nav = navigation, not a subresource fetch). */
export function urlRefs(el) {
  const tag = el.tagName, out = [];
  const add = (attr, url, nav = false) => { if (url !== undefined) out.push({ tag, attr, url, nav, el }); };
  for (const a of el.attrs ?? []) {
    const name = a.name.replace(/^xlink:/, '');
    if (name === 'srcset' || name === 'imagesrcset') for (const u of parseSrcset(a.value)) add(name, u);
    else if (name === 'ping') for (const u of a.value.split(/\s+/).filter(Boolean)) add('ping', u);
    else if (['src', 'poster', 'data', 'background', 'manifest', 'longdesc', 'codebase', 'cite'].includes(name)) add(name, a.value);
    else if (name === 'href') {
      const nav = tag === 'a' || tag === 'area' || (tag === 'link' && tokens(getAttr(el, 'rel')).every((r) => NAV_LINK_RELS.has(r)));
      add('href', a.value, nav);
    } else if (name === 'action' || name === 'formaction') add(name, a.value, true);
  }
  if (tag === 'meta' && (getAttr(el, 'http-equiv') ?? '').toLowerCase() === 'refresh') {
    const m = (getAttr(el, 'content') ?? '').match(/url\s*=\s*['"]?([^'"]*)/i); if (m) add('content', m[1], true);
  }
  return out;
}

/* ------------------------------------------------------------------ CSP */

export function parseCsp(s) {
  const list = s.split(';').map((x) => x.trim()).filter(Boolean).map((d) => { const [n, ...v] = d.split(/\s+/); return [n.toLowerCase(), v]; });
  const dirs = new Map(); for (const [n, v] of list) if (!dirs.has(n)) dirs.set(n, v); // browsers honour the first occurrence
  return { list, dirs, dupes: dirs.size !== list.length };
}
const SOURCE_OK = /^('self'|'none'|'sha(256|384|512)-[A-Za-z0-9+/=]+')$/;
const NON_SOURCE_DIRECTIVES = ['report-uri', 'report-to', 'sandbox', 'upgrade-insecure-requests', 'frame-ancestors', 'require-trusted-types-for', 'trusted-types', 'block-all-mixed-content'];
// Strict policy REQUIRED on tool routes (the ad-free, file-handling pages): value must be exactly one of the listed sets.
export const TOOL_CSP_EXACT = {
  'default-src': ["'self'", "'none'"], 'connect-src': ["'self'", "'none'"], 'object-src': ["'none'"], 'base-uri': ["'none'"],
  'frame-src': ["'none'"], 'form-action': ["'self'", "'none'"], 'worker-src': ["'self'", "'none'"],
};
const TOOL_CSP_REQUIRED = ['default-src', 'script-src', 'object-src', 'base-uri', 'connect-src', 'form-action', 'frame-src', 'worker-src'];

/** CSP problems for one policy string. `tool` => strict tool-route profile; `ad` => the guide-with-ads profile (extra sources only from AD_CSP_ALLOW). */
export function cspIssues(csp, { tool = false, ad = false } = {}) {
  const out = []; const { list, dirs, dupes } = parseCsp(csp);
  if (/unsafe-inline|unsafe-eval|unsafe-hashes|\*/.test(csp)) out.push("CSP contains 'unsafe-inline'/'unsafe-eval'/wildcard");
  if (dupes) out.push('CSP has duplicate directives');
  for (const need of ['default-src', 'script-src', 'object-src', 'base-uri']) if (!dirs.has(need)) out.push(`CSP missing ${need}`);
  if (dirs.has('object-src') && dirs.get('object-src').join(' ') !== "'none'") out.push("CSP object-src must be 'none'");
  if (dirs.has('base-uri') && dirs.get('base-uri').join(' ') !== "'none'") out.push("CSP base-uri must be 'none'");
  for (const [name, vals] of list) {
    if (NON_SOURCE_DIRECTIVES.includes(name)) continue;
    for (const v of vals) {
      const okExtra = name === 'img-src' && /^(blob:|data:)$/.test(v); // blob:/data: only for images
      const okAd = ad && (AD_CSP_ALLOW[name] ?? []).includes(v); // ad pages: the fixed list in src/config/ads.mjs, nothing else
      if (!SOURCE_OK.test(v) && !okExtra && !okAd) out.push(`CSP ${name} allows non-self source ${v}`);
    }
  }
  for (const n of ['report-uri', 'report-to']) for (const v of dirs.get(n) ?? []) {
    const c = classifyUrl(v); if (c.kind === 'external' || c.kind === 'other-scheme') out.push(`CSP ${n} sends violation reports to a third party: ${v}`);
  }
  if (tool) {
    for (const need of TOOL_CSP_REQUIRED) if (!dirs.has(need)) out.push(`CSP (tool route) missing ${need}`);
    for (const [name, allowed] of Object.entries(TOOL_CSP_EXACT)) {
      const v = dirs.get(name); if (v && !(v.length === 1 && allowed.includes(v[0]))) out.push(`CSP (tool route) ${name} must be exactly ${allowed.join(' or ')}, got ${v.join(' ')}`);
    }
    for (const name of ['script-src', 'style-src', 'font-src', 'manifest-src', 'media-src', 'child-src', 'script-src-elem', 'style-src-elem', 'script-src-attr']) {
      for (const v of dirs.get(name) ?? []) if (/^(blob:|data:|https?:.*|\*)$/.test(v)) out.push(`CSP (tool route) ${name} must not allow ${v}`);
    }
    for (const v of dirs.get('img-src') ?? []) if (!/^('self'|'none'|blob:|data:)$/.test(v)) out.push(`CSP (tool route) img-src allows ${v}`);
  }
  return out;
}
export const cspHash = (text, alg) => `'${alg}-${createHash(alg).update(text, 'utf8').digest('base64')}'`;
export const cspAllowsInline = (csp, directive, text) => {
  const { dirs } = parseCsp(csp);
  const vals = dirs.get(directive) ?? dirs.get('default-src') ?? [];
  return ['sha256', 'sha384', 'sha512'].some((a) => vals.includes(cspHash(text, a)));
};

/* ------------------------------------------------------------------ JS / CSS scanning */

export const JS_PATTERNS = [
  ['fetch', /\bfetch\b/g, 'fetch()'],
  ['xhr', /\bXMLHttpRequest\b/g, 'XMLHttpRequest'],
  ['beacon', /\bsendBeacon\b/g, 'navigator.sendBeacon'],
  ['websocket', /\bWebSocket(Stream)?\b/g, 'WebSocket'],
  ['eventsource', /\bEventSource\b/g, 'EventSource (SSE)'],
  ['webtransport', /\bWebTransport\b/g, 'WebTransport'],
  ['webrtc', /\b(webkit)?RTC(PeerConnection|DataChannel)\b/g, 'WebRTC'],
  ['importscripts', /\bimportScripts\b/g, 'importScripts'],
  ['serviceworker', /\bserviceWorker\b|\bServiceWorker/g, 'ServiceWorker'],
  ['sharedworker', /\bSharedWorker\b/g, 'SharedWorker'],
  ['broadcast', /\bBroadcastChannel\b/g, 'BroadcastChannel'],
  ['image-beacon', /\bnew\s+Image\s*\(/g, 'new Image() (pixel beacon)'],
  ['dyn-import', /(?<![\w$.])import\s*\(/g, 'dynamic import()'],
  ['eval', /(?<![\w$.])eval\s*\(|\bnew\s+Function\s*\(|(?<![\w$.])Function\s*\(/g, 'eval/Function constructor'],
  ['doc-write', /\bdocument\.write(ln)?\s*\(/g, 'document.write'],
  ['script-inject', /createElement\(\s*[`'"]script[`'"]/g, 'dynamic <script> injection'],
  ['embed-inject', /createElement\(\s*[`'"](iframe|embed|object|frame)[`'"]/g, 'dynamic iframe/embed/object injection'],
  ['resource-hint', /dns-prefetch|preconnect/g, 'preconnect/dns-prefetch resource hint'],
  ['navigation', /(?<![\w$])location\s*\.\s*(assign|replace)\s*\(|(?<![\w$])location\s*\.\s*href\s*=(?!=)|\bwindow\.open\s*\(/g, 'programmatic navigation / window.open'],
  ['navigator-api', /\bnavigator\.(connection|sendBeacon|serviceWorker|mediaDevices|geolocation|clipboard|getBattery|credentials|bluetooth|usb|hid|serial|storage)\b/g, 'sensitive navigator API'],
  ['storage', /\b(document\.cookie|localStorage|sessionStorage|indexedDB)\b/g, 'cookie/web-storage/IndexedDB'],
  ['cross-window', /\b(parent|top|opener)\.postMessage\b/g, 'cross-window postMessage'],
];
const EXT_URL = /(?:https?|wss?|ftp):\/\/[^\s`'"\\)<>]+|[`'"]\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}[^\s`'"]*/gi;

/** -> [{id, desc, items: [matched strings]}] (every match; no allow-list applied). */
export function scanJs(src) {
  const found = [];
  for (const [id, re, desc] of JS_PATTERNS) { const items = [...src.matchAll(re)].map((m) => m[0]); if (items.length) found.push({ id, desc, items }); }
  const urls = [...src.matchAll(EXT_URL)].map((m) => m[0].replace(/^[`'"]/, ''));
  if (urls.length) found.push({ id: 'external-url', desc: 'hard-coded external URL', items: urls });
  return found;
}
/** Worker constructors must point at a literal same-site module chunk; returns {literals, bad}. */
export function workerRefs(src) {
  const literals = [], bad = [];
  for (const m of src.matchAll(/\bnew\s+(?:Shared)?Worker\s*\(/g)) {
    const rest = src.slice(m.index + m[0].length, m.index + m[0].length + 160);
    const lit = rest.match(/^\s*new\s+URL\(\s*[`'"]([^`'"]+\.js)[`'"]/) ?? rest.match(/^\s*[`'"]([^`'"]+\.js)[`'"]/);
    if (lit) literals.push(lit[1]); else bad.push(rest.slice(0, 60));
  }
  return { literals, bad };
}
/** Apply the allow-list; returns failure strings (prefixed with file). `dist` (dist root) is needed to prove literal-import targets exist. */
export function jsIssues(file, src, dist) {
  const out = [];
  const rel = file.replace(/^\/+/, '');
  for (const f of scanJs(src)) {
    let items = f.items;
    const rules = JS_PRIMITIVE_ALLOWLIST.filter((r) => r.id === f.id && (!r.file || r.file.test(rel)) && r.signature.test(src));
    if (rules.length) {
      const r = rules[0]; let cand = r.only ? items.filter((x) => r.only.test(x)) : items;
      if (r.proof) {
        // anchor the proof to every occurrence of this primitive; unproven occurrences stay flagged (not covered)
        const pat = JS_PATTERNS.find((x) => x[0] === f.id)[1];
        const proven = [];
        for (const m of src.matchAll(pat)) {
          const sticky = new RegExp(r.proof.source, 'y'); sticky.lastIndex = m.index;
          const hit = sticky.exec(src);
          if (hit && dist && existsSync(join(dist, dirname(rel), hit[1]))) proven.push(m[0]);
        }
        cand = proven;
      }
      if (cand.length <= r.max) { const left = [...items]; for (const c of cand) left.splice(left.indexOf(c), 1); items = left; }
      else out.push(`${file}: allow-listed '${f.id}' appears ${cand.length}x (> ${r.max} audited) — re-audit`);
    }
    if (items.length) out.push(`${file}: network/side-channel capability '${f.id}' (${f.desc}) x${items.length}: ${[...new Set(items)].slice(0, 3).join(' | ').slice(0, 120)}`);
  }
  const w = workerRefs(src); for (const b of w.bad) out.push(`${file}: Worker created from a non-literal URL: ${b}`);
  return out;
}
/** CSS: external @import / url(), javascript: url. Comments stripped (they hold licence URLs). */
export function cssIssues(file, css) {
  const out = []; const c = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of c.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/gi)) { const k = classifyUrl(m[1]); if (k.kind === 'external' || k.kind === 'javascript' || k.kind === 'data') out.push(`${file}: CSS @import of ${k.kind} URL ${m[1].slice(0, 60)}`); }
  for (const m of c.matchAll(/url\(\s*["']?([^"')]+)/gi)) { const k = classifyUrl(m[1]); if (k.kind === 'external' || k.kind === 'javascript') out.push(`${file}: CSS url() to ${k.kind} URL ${m[1].slice(0, 60)}`); if (k.kind === 'data' && !/^data:(image|font)\//i.test(k.v)) out.push(`${file}: CSS url() data: URL of non-image type`); }
  return out;
}
export const externalAllowed = (url, tag, pageType) => EXTERNAL_RESOURCE_ALLOWLIST.some((a) => { try { return new URL(url, SITE).origin === a.origin && (!a.tags || a.tags.includes(tag)) && (!a.pageTypes || a.pageTypes.includes(pageType)); } catch { return false; } });
export const embedAllowed = (tag, url, pageType) => EMBED_ALLOWLIST.some((a) => a.tag === tag && (!a.origin || (url && new URL(url, SITE).origin === a.origin)) && (!a.pageTypes || a.pageTypes.includes(pageType)));

/**
 * JS files a page loads (script src, modulepreload, astro-island component/renderer urls) plus, transitively, every
 * same-site .js path literal inside those files (static imports, `new Worker(new URL('/_astro/x.js', ...))`).
 * -> Map<distRelativePath, {src, via}>. Missing files are reported in `missing`.
 */
export function jsClosure(dist, pages) {
  const files = new Map(), missing = [];
  const queue = [];
  const resolve = (url, fromRoute) => { const c = classifyUrl(url, fromRoute); return c.kind === 'internal' && /\.m?js$/.test(c.path) ? c.path : null; };
  for (const p of pages) for (const el of p.els) {
    const cands = [];
    if (isHtmlEl(el, 'script') && hasAttr(el, 'src')) cands.push(getAttr(el, 'src'));
    if (isHtmlEl(el, 'link') && /modulepreload|preload|prefetch/.test(getAttr(el, 'rel') ?? '')) cands.push(getAttr(el, 'href'));
    if (el.tagName === 'astro-island') for (const a of ['component-url', 'renderer-url']) cands.push(getAttr(el, a));
    if (isExecutableScript(el) && !hasAttr(el, 'src')) for (const m of scriptText(el).matchAll(/[`'"]([^`'"\s]+\.m?js)[`'"]/g)) cands.push(m[1]);
    for (const c of cands) { const r = c && resolve(c, p.route); if (r) queue.push({ path: r, via: p.route }); }
  }
  while (queue.length) {
    const { path, via } = queue.shift(); if (files.has(path)) continue;
    const abs = join(dist, path);
    if (!existsSync(abs) || !statSync(abs).isFile()) { missing.push({ path, via }); continue; }
    const src = readFileSync(abs, 'utf8'); files.set(path, { src, via });
    for (const m of src.matchAll(/[`'"]((?:\/|\.\/|\.\.\/)[^`'"\s]*?\.m?js)[`'"]/g)) {
      const r = m[1].startsWith('/') ? m[1] : posix.normalize(posix.join(dirname(path), m[1]));
      queue.push({ path: r.startsWith('/') ? r : '/' + r, via: path });
    }
  }
  return { files, missing };
}


/* ------------------------------------------------------------------ ad pages (FEATURE-002) */

// Ad / consent hosts that may appear in an ad page's markup or in the JS only ad pages load. Everything else in TRACKER_PATTERNS still fails.
const AD_ID_RE = /adsbygoogle|googlesyndication\.com|doubleclick\.net|googletagservices\.com|fundingchoicesmessages\.google\.com/gi;
export const stripAdIds = (text) => text.replace(AD_ID_RE, '');
const AD_JS_PRIMITIVES = ['script-inject', 'external-url']; // the loader injects the consent + AdSense <script> tags; nothing else

/** Problems with an ad page's own scripts: only script injection and the fixed ad origins; any other capability (fetch, beacon, eval, ...) fails. */
export function adScriptIssues(label, src) {
  const out = [];
  for (const f of scanJs(src)) {
    if (!AD_JS_PRIMITIVES.includes(f.id)) { out.push(`${label}: ad script uses '${f.id}' (${f.desc})`); continue; }
    if (f.id === 'external-url') for (const u of f.items) {
      let origin = ''; try { origin = new URL(u).origin; } catch { /* handled below */ }
      if (!AD_ORIGINS.includes(origin)) out.push(`${label}: ad script references non-allowed origin ${u.slice(0, 80)}`);
    }
  }
  return out;
}

/** JS files loaded by ad pages and by NO tool page (path -> {src, via}). Only these may carry ad identifiers. */
export function adOnlyJs(dist, pages) {
  const ad = jsClosure(dist, pages.filter((p) => p.ads && !p.toolRoute)).files;
  const tool = jsClosure(dist, pages.filter((p) => p.toolRoute)).files;
  return new Map([...ad].filter(([k]) => !tool.has(k)));
}

/** Structural rules for a page that carries data-ads="on". An ad may only live on a content (guide) page with no file input. */
export function adPageIssues(p) {
  const out = [];
  if (p.type !== 'guide') out.push(`ad slot on a '${p.type}' page (ads are allowed on guide pages only)`);
  if (p.toolRoute) out.push('ad slot on a tool route');
  if (p.els.some((e) => isHtmlEl(e, 'input') && (getAttr(e, 'type') ?? '').toLowerCase() === 'file')) out.push('ad slot on a page with a file input');
  const meta = p.els.filter((x) => isHtmlEl(x, 'meta') && (getAttr(x, 'http-equiv') ?? '').toLowerCase() === 'content-security-policy');
  if (meta.length === 1) for (const m of cspIssues(getAttr(meta[0], 'content') ?? '', { ad: true })) out.push(m);
  for (const s of p.els.filter((x) => isExecutableScript(x) && !hasAttr(x, 'src'))) for (const m of adScriptIssues('inline <script>', scriptText(s))) out.push(m);
  for (const el of p.els) if (isHtmlEl(el, 'iframe')) out.push('<iframe> in page markup');
  return out;
}

/** Visit counts are on for every page or for none, with one token, and the policy, About and home pages must say which. */
export function analyticsIssues(pages) {
  const out = []; const on = pages.filter((p) => p.analytics);
  if (on.length && on.length !== pages.length) out.push(`analytics script on ${on.length} of ${pages.length} pages (missing or malformed on ${pages.find((p) => !p.analytics).route})`);
  if (new Set(on.map((p) => p.analytics)).size > 1) out.push('analytics script with more than one site token');
  for (const route of ['/', '/about/', '/privacy/']) {
    const p = pages.find((x) => x.route === route); if (!p) continue;
    const text = textOf(p.doc).replace(/\s+/g, ' '); const names = /Cloudflare Web Analytics/.test(text);
    if (on.length && !names) out.push(`${route} does not name Cloudflare Web Analytics, which this build loads`);
    if (on.length && /no analytics|no advertising or analytics|(^|\W)None in the code/i.test(text)) out.push(`${route} says there is no analytics, but this build loads it`);
    if (!on.length && names) out.push(`${route} names Cloudflare Web Analytics, which this build does not load`);
  }
  return out;
}

/* ------------------------------------------------------------------ misc shared rules */

// Ad / analytics / tracking / CMP identifiers that must appear NOWHERE in dist (policy P1: tool routes are ad-free; today the whole site is).
export const TRACKER_PATTERNS = [
  /adsbygoogle/i, /googlesyndication/i, /\bdoubleclick/i, /* \b: React's "onDoubleClick" is not the ad network */ /googletagmanager/i, /google-analytics/i, /googletagservices/i, /\bgtag\b/i, /\bgtm\.js\b/i, /analytics\.google\./i, /\bga\(\s*['"]create/i,
  /plausible\.io|\bplausible\.js\b|data-domain=/i, /usefathom|cdn\.usefathom|\bfathom\.js\b/i, /hotjar/i, /clarity\.ms/i,
  /cdn\.segment\.|api\.segment\.|segment\.io|segment\.com/i, /mixpanel/i, /amplitude\.com|cdn\.amplitude/i, /heapanalytics|heap-\d+\.js/i, /fullstory/i, /logrocket/i,
  /sentry\.io|sentry-cdn|ingest\.sentry/i, /datadoghq|datadog-rum|dd-rum/i, /newrelic|nr-data\.net/i, /cloudflareinsights|static\.cloudflareinsights|beacon\.min\.js/i,
  /matomo|piwik/i, /posthog/i, /umami\.is|umami\.js/i, /statcounter/i, /mc\.yandex|metrika/i, /connect\.facebook\.net|facebook\.net\/|\bfbq\(/i, /ads-twitter|static\.ads-twitter/i,
  /snap\.licdn|px\.ads\.linkedin/i, /\bpintrk\b|ct\.pinterest/i, /analytics\.tiktok|tiktok\.com\/i18n\/pixel/i, /taboola|outbrain|criteo|adnxs|pubmatic|amazon-adsystem|quantserve|scorecardresearch/i,
  /onetrust|cookiebot|quantcast|consensu\.org|fundingchoicesmessages|usercentrics|osano|trustarc|iubenda/i, /\bdataLayer\b/,
];
export const findTrackers = (text) => TRACKER_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);

// HUMAN placeholders: `[[HUMAN: description]]`. Valid form is exact; any other `[[HUMAN...]]` spelling is a FAIL (typo would hide it).
export function findPlaceholders(text) {
  const valid = [], bad = [];
  for (const m of text.matchAll(/\[\[\s*HUMAN[^\]]*\]\]|\[\[\s*human\b[^\]]*\]\]/gi)) {
    if (/^\[\[HUMAN: [^\[\]]*\S[^\[\]]*\]\]$/.test(m[0])) valid.push(m[0].slice(9, -2).trim()); else bad.push(m[0]);
  }
  if (/\[\[\s*HUMAN(?![^\]]*\]\])/i.test(text)) bad.push('[[HUMAN (unterminated)');
  return { valid, bad };
}

/** Everything in a page that is CODE/MARKUP rather than visible prose: tag names, attribute values, script/style bodies, comments. */
export function markupText(page) {
  const parts = [];
  for (const n of walkNodes(page.doc)) {
    if (n.nodeName === '#comment') parts.push(n.data);
    else if (isEl(n)) { parts.push(n.tagName); for (const a of n.attrs ?? []) parts.push(a.name, a.value); if (['script', 'style'].includes(n.tagName)) parts.push(scriptText(n)); }
  }
  return parts.join('\n');
}
