import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { readIcoDirectory } from '../src/components/icons/ico';
import { page, routes } from './page-copy';

// FEATURE-076: what helps search engines find pages and readers trust them.
const hrefs = (route: string) => page(route).links.map((l) => l.href);

describe('IndexNow (AC-1)', () => {
  const run = (...args: string[]) => spawnSync('node', ['scripts/indexnow.mjs', ...args], { encoding: 'utf8' });
  it('publishes exactly one key file whose content is its own name', () => {
    const keys = readdirSync('dist').filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
    expect(keys).toHaveLength(1);
    expect(readFileSync(`dist/${keys[0]}`, 'utf8').trim()).toBe(keys[0].replace('.txt', ''));
  });
  it('lists every sitemap address in a dry run and sends nothing', () => {
    const r = run('--dry-run', '--dist');
    expect(r.status, r.stderr).toBe(0);
    const locs = [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThan(50);
    for (const u of locs) expect(r.stdout).toContain(u + '\n');
    expect(r.stdout).toMatch(/nothing was sent/i);
  });
  it('fails with a message when the service cannot be reached', () => {
    const r = run('--dist', '--endpoint', 'http://127.0.0.1:9/indexnow');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not submitted/i);
  });
});

it.each(['/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/', '/image-to-pdf/'])('%s links to a PDF size guide (AC-2)', (route) => {
  expect(hrefs(route).some((h) => /^\/guides\/reduce-pdf-to-(100|200)kb\/$/.test(h))).toBe(true);
});

it('every photo KB page links to the photo size guide (AC-3)', () => {
  const kb = routes().filter((r) => /^\/resize-image-to-\d+(kb|mb)\/$/.test(r));
  expect(kb.length).toBeGreaterThanOrEqual(10);
  for (const r of kb) expect(hrefs(r), r).toContain('/guides/photo-size-for-online-forms/');
});

it.each([
  ['/meme-maker/', '/deep-fry-image/', '/photo-effects/'], ['/guides/', '/kb-mb-size-converter/'], ['/fancy-text-generator/', '/text-tools/'], ['/latex-to-image/', '/text-to-handwriting/'],
  ['/developer-converters/', '/code-formatter/'], ['/image-dpi-checker-converter/', '/resize-image-to-a4-size/'], ['/resize-image-to-2mb/', '/kb-mb-size-converter/'],
  ['/resize-signature-to-6x2-cm/', '/resize-signature/'], ['/resize-signature-to-50x20-mm/', '/resize-signature/'],
])('%s is linked from the text of a related page (AC-3)', (target, ...from) => {
  // `around` reads paragraphs and list items; the related-tools cards hold no paragraph text, so a sentence is required
  expect(from.some((r) => page(r).around(target).some((t) => t.split(' ').length > 12))).toBe(true);
});

describe('icons (AC-4)', () => {
  it('the ICO holds 16, 32 and 48 px pictures and the touch icon is a 180 px PNG without transparency', () => {
    expect(readIcoDirectory(new Uint8Array(readFileSync('dist/favicon.ico'))).map((e) => e.width)).toEqual([16, 32, 48]);
    const png = readFileSync('dist/apple-touch-icon.png');
    expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([180, 180, 2]); // colour type 2 = RGB
  });
  it('are linked in the head', () => {
    const links = page('/').head('link');
    expect(links.find((l) => l.rel === 'icon' && l.href === '/favicon.ico')).toBeTruthy();
    expect(links.find((l) => l.rel === 'apple-touch-icon')?.href).toBe('/apple-touch-icon.png');
    expect(existsSync('dist/favicon.svg')).toBe(true);
  });
});

it.each(['/guides/photo-size-for-online-forms/', '/guides/reduce-pdf-to-100kb/', '/guides/reduce-pdf-to-200kb/'])('%s cites a primary source (AC-5)', (route) => {
  expect(hrefs(route).some((h) => /^https:\/\/(physics\.nist\.gov|support\.apple\.com|support\.microsoft\.com|www\.w3\.org|developers\.google\.com)\//.test(h))).toBe(true);
});

it('every guide names its author in the text and in structured data (AC-6)', () => {
  const guides = routes().filter((r) => r.startsWith('/guides/') && r !== '/guides/');
  expect(guides.length).toBeGreaterThanOrEqual(5);
  for (const r of guides) {
    const p = page(r);
    const article = p.jsonLd().find((b) => b['@type'] === 'Article');
    expect(article.author, r).toEqual({ '@type': 'Person', name: 'Sourav', url: 'https://sizetune.com/about/' });
    expect(p.links.some((l) => l.href === '/about/' && l.text === article.author.name), r).toBe(true);
    expect(p.text, r).not.toMatch(/by SizeTune\./);
  }
});
