// The measured example files, the links between KB pages, and the share pictures. Page checks read dist (verify builds first).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { LIMIT_PAGES, NOTES, SIGNATURE, SUBJECTS, shownKb } from '../src/data/examples';
import { formatKb } from '../src/components/tool/format';
import og from '../src/data/og.json';
import { getAttr, isHtmlEl, loadPages, textOf, walkNodes } from '../scripts/verify-lib.mjs';

const sharp = createRequire(import.meta.url)('sharp');
const share = og as Record<string, { file: string; h1: string; caption?: string }>;
const built = fs.existsSync('dist/index.html');
const pages = built ? loadPages('dist') : [];
const page = (route: string) => {
  const p = pages.find((x: { route: string }) => x.route === route);
  if (!p) throw new Error(`${route} is not in dist`);
  return p;
};
const els = (route: string, tag: string) => [...walkNodes(page(route).doc)].filter((n) => isHtmlEl(n, tag));
const hrefs = (route: string) => els(route, 'a').map((a) => getAttr(a, 'href'));

describe('measured examples', () => {
  const files = [...Object.values(SUBJECTS).flatMap((s) => Object.entries(s.limits).map(([kb, m]) => ({ ...m, kb: Number(kb) }))), { ...SIGNATURE['20'], kb: 20, file: '/examples/signature-20kb.jpg' }, { ...SIGNATURE['10'], kb: 10, file: '/examples/signature-10kb.jpg' }].filter((m) => m.file);
  it('says exactly what each published file is, and every file is within its limit', async () => {
    expect(files.length).toBe(LIMIT_PAGES.filter((l) => l.kb <= 100).length * 2 + 2);
    for (const m of files) {
      const buf = fs.readFileSync(`public${m.file}`);
      const meta = await sharp(buf).metadata();
      expect([buf.length, meta.width, meta.height], m.file).toEqual([m.bytes, m.width, m.height]);
      expect(m.bytes, m.file).toBeLessThanOrEqual(m.kb * 1000);
    }
  });
  it('has a run for every limit page and a written note wherever a file is shown', () => {
    for (const { kb } of LIMIT_PAGES) for (const s of Object.values(SUBJECTS)) {
      expect(s.limits[kb], `${kb}`).toBeDefined();
      expect(Boolean(s.limits[kb].file), `${kb}`).toBe(Boolean(NOTES[kb]));
    }
  });
  it('shows a size exactly as the tool does', () => {
    for (const m of files) expect(`${shownKb(m.bytes)} KB`).toBe(formatKb(m.bytes));
  });
});

describe.skipIf(!built)('built pages', () => {
  it.each(LIMIT_PAGES.map((l) => l.href))('%s shows its example and links to every other limit', (href) => {
    const main = [...walkNodes(els(href, 'main')[0])];
    expect(main.some((n) => getAttr(n, 'data-testid') === 'kb-example')).toBe(true);
    const links = main.filter((n) => isHtmlEl(n, 'a')).map((a) => getAttr(a, 'href'));
    for (const l of LIMIT_PAGES) if (l.href !== href) expect(links, l.href).toContain(l.href);
  });
  it('has something after the tool on every page with a hero, or the lead would stay hidden on phones (global.css)', () => {
    const has = (n: unknown, c: string) => (getAttr(n, 'class') ?? '').split(' ').includes(c);
    let heroes = 0;
    for (const p of pages) {
      const kids = [...walkNodes(p.doc)].find((n) => isHtmlEl(n, 'main'))!.childNodes.filter((n: { tagName?: string }) => n.tagName);
      const hero = kids.findIndex((n: unknown) => has(n, 'hero'));
      if (hero < 0) continue;
      heroes++;
      const after = kids.slice(hero + 1).filter((n: { tagName: string }) => !['style', 'script'].includes(n.tagName) && !has(n, 'hero-keep'));
      expect(after.length, p.route).toBeGreaterThan(1);
    }
    expect(heroes).toBeGreaterThan(50);
  });
  it('links to every limit page from the footer of an unrelated page', () => {
    const links = hrefs('/about/');
    for (const l of LIMIT_PAGES) expect(links).toContain(l.href);
  });
  it('names the main task in the home title and makes no claim the 25 MB cap breaks', () => {
    const title = textOf(els('/', 'title')[0]);
    expect(title).toMatch(/Resize Image to KB/);
    expect(title).not.toMatch(/no upload limit/i);
  });
  it('prints the current pixel size on the share picture of each limit page (stale: run scripts/gen-og.mjs)', () => {
    for (const { href, kb } of LIMIT_PAGES.filter((l) => NOTES[l.kb])) {
      const m = SUBJECTS.portrait.limits[kb];
      expect(share[href].caption, href).toBe(`${m.width} × ${m.height} px`);
    }
  });
  it('has a current share picture for every indexable page (stale: run scripts/gen-og.mjs)', async () => {
    const routes = pages.map((p: { route: string }) => p.route).filter((r: string) => !r.includes('404'));
    expect(Object.keys(share).sort()).toEqual([...routes].sort());
    for (const r of routes) {
      const h1 = textOf(els(r, 'h1')[0]).replace(/\s+/g, ' ').trim();
      expect(share[r].h1, r).toBe(h1);
      const meta = await sharp(`public${share[r].file}`).metadata();
      expect([meta.width, meta.height], r).toEqual([1200, 630]);
      expect(els(r, 'meta').find((m) => getAttr(m, 'property') === 'og:image') && getAttr(els(r, 'meta').find((m) => getAttr(m, 'property') === 'og:image'), 'content'), r).toBe(`https://sizetune.com${share[r].file}`);
    }
  });
});
