// FEATURE-081: which browser tests run for a change. The first group runs against this repository, the second against small made-up sites.
import { afterAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseChanges } from '../scripts/ci/plan.mjs';
import { SHARED_ABOVE, readMaps, selectTests } from '../scripts/ci/select.mjs';

const root = process.cwd();
const changed = (...files: string[]) => files.map((f) => ({ status: 'M', path: f }));
const LOOPS = ['e2e/katex-only-on-latex-page.spec.ts', 'e2e/tools-hub.spec.ts', 'e2e/ui/axe.spec.ts'];

describe('this repository', () => {
  const maps = readMaps(root); // read once: it parses every page and test file
  it('AC-1: a change in the QR tool picks the QR tests and the QR page of the tests that visit every page', () => {
    const r = selectTests({ root, maps, changes: changed('src/components/QrTool.tsx') });
    expect(r).toMatchObject({ mode: 'some', pages: ['/qr-code-generator/'] });
    expect(r.specs).toEqual([...LOOPS, 'e2e/qr-tool.spec.ts'].sort());
  });

  it.each(['src/components/tool/Dropzone.tsx', 'src/layouts/Base.astro', 'package.json', 'pnpm-lock.yaml', 'playwright.config.ts', 'astro.config.mjs', 'e2e/ui/helpers.ts', 'e2e/affected.ts', 'e2e/ui/axe.spec.ts', 'src/data/tools.ts', 'src/content.config.ts.new', 'tests/fixtures/photo-1200x800.jpg', 'public/_headers', '.github/workflows/ci.yml', 'scripts/ci/select.mjs'])('AC-2, AC-3: %s runs every browser test and is named as the cause', (file) => {
    const r = selectTests({ root, maps, changes: changed('src/components/QrTool.tsx', file) });
    expect(r.mode).toBe('all');
    expect(r.reasons.join('\n')).toContain(file);
  });

  it('EC-3: a change in two tools runs the tests of both', () => {
    const r = selectTests({ root, maps, changes: changed('src/components/QrTool.tsx', 'src/components/BarcodeTool.tsx') });
    expect(r.pages).toEqual(['/barcode-generator/', '/qr-code-generator/']);
    expect(r.specs).toEqual([...LOOPS, 'e2e/barcode-tool.spec.ts', 'e2e/qr-tool.spec.ts'].sort());
  });

  it('EC-1: a renamed file counts under both names, and the old one cannot be placed any more', () => {
    const changes = parseChanges('D\0src/components/OldQr.tsx\0A\0src/components/QrTool.tsx\0');
    expect(changes).toHaveLength(2);
    const r = selectTests({ root, maps, changes });
    expect(r.mode).toBe('all');
    expect(r.reasons).toEqual(['src/components/OldQr.tsx was deleted or renamed']);
  });

  it('documents need no test, but a document next to code does not hide the code', () => {
    expect(selectTests({ root, maps, changes: changed('docs/a.md', '.product/PRODUCT.md', 'README.md') }).mode).toBe('documents');
    expect(selectTests({ root, maps, changes: changed('docs/a.md', 'src/components/QrTool.tsx') })).toMatchObject({ mode: 'some', pages: ['/qr-code-generator/'] });
    expect(selectTests({ root, maps, changes: changed('src/content/guides/social-image-sizes.mdx') }).pages).toContain('/guides/social-image-sizes/');
  });

  it('a changed unit test needs no browser test, a changed browser test runs itself', () => {
    expect(selectTests({ root, maps, changes: changed('tests/qr.test.ts') })).toMatchObject({ mode: 'some', specs: [] });
    expect(selectTests({ root, maps, changes: changed('e2e/qr-tool.spec.ts') })).toMatchObject({ mode: 'some', specs: ['e2e/qr-tool.spec.ts'] });
  });

  // Without this the selection would quietly fall back to running everything, or miss a page.
  it('every import can be followed, every browser test can be placed, and the addresses are the ones the build makes', () => {
    const { site, specs } = maps;
    expect(site.unresolved).toEqual([]);
    expect([...specs].filter(([, s]) => s.undetermined).map(([f, s]) => `${f}: ${s.undetermined}`)).toEqual([]);
    expect([...specs].filter(([, s]) => s.limited).map(([f]) => f).sort()).toEqual(LOOPS);
    const built = fs.readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html')).map((f) => `/${f.split(path.sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, '/')}`);
    expect([...site.routes.keys()].sort()).toEqual(built.sort());
  });
});

describe('made-up sites', () => {
  const dirs: string[] = [];
  afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  /** One tool on /a/ and one on /b/, each with its own test. */
  const site = (files: Record<string, string> = {}) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-select-'));
    dirs.push(dir);
    const all: Record<string, string> = {
      'package.json': '{"dependencies":{"preact":"1"}}',
      'src/pages/a.astro': "---\nimport A from '../components/A.tsx';\n---\n<A />",
      'src/pages/b.astro': "---\nimport B from '../components/B.tsx';\n---\n<B />",
      'src/components/A.tsx': 'export default () => null;',
      'src/components/B.tsx': 'export default () => null;',
      'e2e/affected.ts': 'export const onlyAffected = (x: string[]) => x;',
      'e2e/a.spec.ts': "test('a', async ({ page }) => { await page.goto('/a/'); });",
      'e2e/b.spec.ts': "test('b', async ({ page }) => { await page.goto('/b/'); });",
      ...files,
    };
    for (const [f, text] of Object.entries(all)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
    return dir;
  };
  const pick = (dir: string, ...files: string[]) => selectTests({ root: dir, changes: changed(...files) });

  it('follows dynamic imports, workers, page scripts, styles and file patterns to the page', () => {
    const dir = site({
      'src/components/A.tsx': "const load = () => import('../lib/lazy');\nnew Worker(new URL('../lib/w.ts', import.meta.url));\nimport.meta.glob('../data/*.json');",
      'src/lib/lazy.ts': 'export {};', 'src/lib/w.ts': 'export {};', 'src/data/x.json': '{}',
      'src/pages/a.astro': "---\nimport A from '../components/A.tsx';\n---\n<A />\n<script>import '../lib/s';</script>\n<style>@import '../a.css';</style>",
      'src/lib/s.ts': 'export {};', 'src/a.css': '',
    });
    for (const f of ['src/lib/lazy.ts', 'src/lib/w.ts', 'src/data/x.json', 'src/lib/s.ts', 'src/a.css']) expect(pick(dir, f), f).toMatchObject({ mode: 'some', specs: ['e2e/a.spec.ts'], pages: ['/a/'] });
  });

  it.each([
    ['a computed import', "const n = 'x'; import(`./${n}.ts`);"],
    ['a computed file pattern', 'const p = "./*"; import.meta.glob(p);'],
    ['a missing file', "import './gone';"],
    ['a file read from disk', "import fs from 'node:fs';"],
  ])('%s cannot be followed, so any site change runs everything', (_, code) => {
    const r = pick(site({ 'src/components/B.tsx': code }), 'src/components/A.tsx');
    expect(r.mode).toBe('all');
    expect(r.reasons[0]).toContain('src/components/B.tsx');
  });

  it.each([
    ['an address built while the test runs', "const p = make(); test('x', async ({ page }) => { await page.goto(p); });"],
    ['an address from a call', "test('x', async ({ page }) => { await page.goto(['', 'b', ''].join('/')); });"],
    ['addresses joined in a list', "for (const u of ['b'].map((s) => '/' + s + '/')) test(u, async ({ page }) => { await page.goto(u); });"],
    ['a table whose address is joined', "for (const p of [{ url: '/' + make() + '/' }]) test('x', async ({ page }) => { await page.goto(p.url); });"],
    ['the full address of the local server', "test('x', async ({ page }) => { await page.goto('http://127.0.0.1:8788/a/'); });"],
    ['a click to an address with a query it does not name', "test('x', async ({ page }) => { await page.goto('/b/'); await expect(page).toHaveURL(/\\/\\?max=1$/); });"],
    ['no address at all', "test('x', async ({ page }) => { await page.setContent('x'); });"],
    ['a click to an address it does not name', "test('x', async ({ page }) => { await page.goto('/b/'); await page.waitForURL(target); });"],
  ])('a browser test with %s always runs', (_, code) => {
    const r = pick(site({ 'e2e/odd.spec.ts': code }), 'src/components/A.tsx');
    expect(r.specs).toEqual(['e2e/a.spec.ts', 'e2e/odd.spec.ts']);
    expect(r.reasons.join('\n')).toContain('e2e/odd.spec.ts always runs');
  });

  it('reads addresses from helper defaults, tables, partly fixed addresses and awaited addresses', () => {
    const dir = site({
      'e2e/helpers.ts': "export async function openTool(page: any, url = '/a/') { await page.goto(url); }",
      'e2e/default.spec.ts': "import { openTool } from './helpers';\ntest('x', async ({ page }) => { await openTool(page); });",
      'e2e/given.spec.ts': "import { openTool } from './helpers';\ntest('x', async ({ page }) => { await openTool(page, '/b/'); });",
      'e2e/table.spec.ts': "for (const p of [{ url: '/a/?x=1' }]) test(p.url, async ({ page }) => { await page.goto(p.url); });",
      'e2e/partly.spec.ts': "for (const n of ['a']) test(n, async ({ page }) => { await page.goto(`/${n}/`); });",
      'e2e/click.spec.ts': "test('x', async ({ page }) => { await page.goto('/b/'); await page.click('a'); await expect(page).toHaveURL(/\\/a\\/$/); });",
    });
    expect(pick(dir, 'src/components/A.tsx').specs).toEqual(['e2e/a.spec.ts', 'e2e/click.spec.ts', 'e2e/default.spec.ts', 'e2e/partly.spec.ts', 'e2e/table.spec.ts']);
  });

  it('EC-2: a new page without a test of its own still gets the tests that visit every page', () => {
    const dir = site({ 'src/pages/new.astro': '<p>new</p>', 'e2e/axe.spec.ts': "import { onlyAffected } from './affected';\nfor (const u of onlyAffected(['/a/'])) test(u, async ({ page }) => { await page.goto(u); });" });
    expect(selectTests({ root: dir, changes: [{ status: 'A', path: 'src/pages/new.astro' }] })).toMatchObject({ mode: 'some', specs: ['e2e/axe.spec.ts'], pages: ['/new/'], newPages: ['/new/'] });
  });

  it('ER-2: site files changed but no test covers them: everything runs', () => {
    expect(pick(site({ 'src/pages/new.astro': '<p>new</p>' }), 'src/pages/new.astro').mode).toBe('all');
  });

  it('a file used by many pages is shared code', () => {
    const pages = Object.fromEntries(Array.from({ length: SHARED_ABOVE }, (_, i) => [`src/pages/p${i}.astro`, "---\nimport A from '../components/A.tsx';\n---\n"]));
    expect(pick(site(pages), 'src/components/A.tsx').mode).toBe('all');
  });
});
