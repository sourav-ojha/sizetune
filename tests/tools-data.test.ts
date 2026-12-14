import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { TOOLS, FAMILIES, relatedTools, toolsByFamily } from '../src/data/tools';

const pageFile = (href: string) => (href === '/' ? 'src/pages/index.astro' : `src/pages${href.replace(/\/$/, '')}.astro`);

describe('tools data (FEATURE-012)', () => {
  it('hrefs are unique and well formed', () => {
    const hrefs = TOOLS.map((t) => t.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const h of hrefs) expect(h).toMatch(/^\/([a-z0-9-]+\/)?$/);
  });

  it('every listed tool has a real page (no coming-soon entries)', () => {
    for (const t of TOOLS) expect(existsSync(pageFile(t.href)), t.href).toBe(true);
  });

  it('every tool has a title, a blurb and a known family', () => {
    for (const t of TOOLS) {
      expect(t.title.length).toBeGreaterThan(3);
      expect(t.blurb.length).toBeGreaterThan(20);
      expect(Object.keys(FAMILIES)).toContain(t.family);
    }
  });

  it('related targets exist, are not self, and every tool has at least two related', () => {
    const hrefs = new Set(TOOLS.map((t) => t.href));
    for (const t of TOOLS) {
      const rel = relatedTools(t.href);
      expect(rel.length, t.href).toBeGreaterThanOrEqual(2);
      for (const r of rel) { expect(hrefs.has(r.href)).toBe(true); expect(r.href).not.toBe(t.href); }
    }
  });

  it('relatedTools of an unknown path is empty, never throws', () => {
    expect(relatedTools('/nope/')).toEqual([]);
  });

  it('toolsByFamily omits empty families and covers every tool once', () => {
    const groups = toolsByFamily();
    expect(groups.every((g) => g.tools.length > 0)).toBe(true);
    expect(groups.flatMap((g) => g.tools).length).toBe(TOOLS.length);
  });

  it('every tool or home page is listed (a new tool page cannot be forgotten)', () => {
    const listed = new Set(TOOLS.map((t) => pageFile(t.href)));
    const pages = readdirSync('src/pages').filter((f) => f.endsWith('.astro'));
    for (const f of pages) {
      const src = readFileSync(`src/pages/${f}`, 'utf8');
      if (/pageType="(tool|home)"/.test(src)) expect(listed.has(`src/pages/${f}`), f).toBe(true);
    }
  });
});

describe('barcode and WhatsApp pages (FEATURE-066 AC-10)', () => {
  it('each has a hub entry, a real page, two or more related tools, and a title and description of its own', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const href of ['/barcode-generator/', '/whatsapp-link-generator/']) {
      const t = TOOLS.find((x) => x.href === href);
      expect(t, href).toBeDefined();
      expect(t!.family).toBe('generators');
      expect(existsSync(pageFile(href)), href).toBe(true);
      expect(relatedTools(href).length, href).toBeGreaterThanOrEqual(2);
      const src = readFileSync(pageFile(href), 'utf8');
      const pageTitle = src.match(/const title =\s*'([^']+)'/)?.[1];
      const pageDesc = src.match(/const description =\s*'([^']+)'/)?.[1];
      expect(pageTitle && pageDesc, href).toBeTruthy();
      expect(titles.has(pageTitle!) || descriptions.has(pageDesc!)).toBe(false);
      titles.add(pageTitle!); descriptions.add(pageDesc!);
      expect(src).toContain('webApplicationLd(');
      expect(src).toContain('<Hero');
    }
    const others = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && !/^(barcode|whatsapp-link)-generator/.test(f)).map((f) => readFileSync(`src/pages/${f}`, 'utf8'));
    for (const t of titles) expect(others.some((o) => o.includes(`'${t}'`))).toBe(false);
  });
});

describe('fancy text page (FEATURE-067 AC-6, AC-11)', () => {
  const href = '/fancy-text-generator/';
  it('has one hub entry in the text family, a real page, two or more related tools, and a title and description of its own', () => {
    expect(TOOLS.filter((x) => x.href === href)).toHaveLength(1);
    const t = TOOLS.find((x) => x.href === href)!;
    expect(t.family).toBe('text');
    expect(existsSync(pageFile(href))).toBe(true);
    expect(relatedTools(href).length).toBeGreaterThanOrEqual(2);
    const src = readFileSync(pageFile(href), 'utf8');
    const pageTitle = src.match(/const title =\s*'([^']+)'/)?.[1];
    const pageDesc = src.match(/const description =\s*'([^']+)'/)?.[1];
    expect(pageTitle && pageDesc).toBeTruthy();
    expect(src).toContain('webApplicationLd(');
    expect(src).toContain('<Hero');
    const others = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && f !== 'fancy-text-generator.astro').map((f) => readFileSync(`src/pages/${f}`, 'utf8'));
    expect(others.some((o) => o.includes(`'${pageTitle}'`) || o.includes(`'${pageDesc}'`))).toBe(false);
  });
  it('usernames and bios are modes of that page only: no page or hub entry exists for them', () => {
    const pages = readdirSync('src/pages', { recursive: true }).map(String);
    expect(pages.filter((f) => /username|bio(?!graph)|emoji-letter|fancy/i.test(f))).toEqual(['fancy-text-generator.astro']);
    expect(TOOLS.filter((x) => /username|bio|emoji/i.test(x.href))).toEqual([]);
  });
});

describe('data converter and code formatter pages (FEATURE-068 AC-14, AC-15)', () => {
  const pages = ['/data-converter/', '/code-formatter/'];
  const words = (src: string) => src.slice(src.indexOf('<Prose>'), src.indexOf('</Prose>')).replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter((w) => /\w/.test(w)).length;
  for (const href of pages) {
    it(`${href}: one hub entry, a real page, two or more related tools, its own title and description, and 300 or more words of prose`, () => {
      expect(TOOLS.filter((x) => x.href === href)).toHaveLength(1);
      expect(TOOLS.find((x) => x.href === href)!.family).toBe('developer');
      expect(existsSync(pageFile(href))).toBe(true);
      expect(relatedTools(href).length).toBeGreaterThanOrEqual(2);
      const src = readFileSync(pageFile(href), 'utf8');
      const pageTitle = src.match(/const title =\s*'([^']+)'/)?.[1];
      const pageDesc = src.match(/const description =\s*'([^']+)'/)?.[1];
      expect(pageTitle && pageDesc).toBeTruthy();
      expect(src).toContain('webApplicationLd(');
      expect(src).toContain('<Hero');
      expect(src).toMatch(/path="\/[a-z-]+\/"/);
      expect(words(src)).toBeGreaterThanOrEqual(300);
      const file = href === pages[0] ? 'data-converter.astro' : 'code-formatter.astro';
      const others = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && f !== file).map((f) => readFileSync(`src/pages/${f}`, 'utf8'));
      expect(others.some((o) => o.includes(`'${pageTitle}'`) || o.includes(`'${pageDesc}'`))).toBe(false);
    });
  }
  it('AC-15: the CSV and YAML libraries sit in chunks that only the converter page loads', () => {
    const dir = 'dist/_astro';
    const chunks = readdirSync(dir).filter((f) => f.endsWith('.js'));
    const lib = chunks.filter((f) => /UndetectableDelimiter|parseAllDocuments/.test(readFileSync(`${dir}/${f}`, 'utf8')) && !/^DataConverter\./.test(f));
    expect(lib.length).toBeGreaterThanOrEqual(2);
    const htmlFiles = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
    for (const f of lib) {
      for (const h of htmlFiles) {
        if (h === 'data-converter/index.html') continue;
        expect(readFileSync(`dist/${h}`, 'utf8').includes(f), `${h} must not load ${f}`).toBe(false);
      }
      const users = chunks.filter((c) => c !== f && readFileSync(`${dir}/${c}`, 'utf8').includes(f));
      expect(users.every((c) => /^DataConverter\./.test(c)), `${f} is used by ${users.join(', ')}`).toBe(true);
    }
  });
});

describe('developer converters page (FEATURE-069 AC-1, AC-9)', () => {
  const href = '/developer-converters/';
  const src = () => readFileSync(pageFile(href), 'utf8');
  const prose = () => { const s = src(); return s.slice(s.indexOf('<Prose>'), s.indexOf('</Prose>')); };
  it('AC-1: one hub entry in the developer family, one page that mounts the island, unique title and description, 300+ words', () => {
    expect(TOOLS.filter((x) => x.href === href)).toHaveLength(1);
    expect(TOOLS.find((x) => x.href === href)!.family).toBe('developer');
    expect(relatedTools(href).length).toBeGreaterThanOrEqual(2);
    const users = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && /components\/DevTools/.test(readFileSync(`src/pages/${f}`, 'utf8')));
    expect(users).toEqual(['developer-converters.astro']);
    expect(TOOLS.filter((x) => /base64|uuid|hash|json-format|hex/i.test(x.href))).toEqual([]);
    const pageTitle = src().match(/const title =\s*'([^']+)'/)?.[1];
    const pageDesc = src().match(/const description =\s*'([^']+)'/)?.[1];
    expect(pageTitle && pageDesc).toBeTruthy();
    expect(src()).toContain('webApplicationLd(');
    const others = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && f !== 'developer-converters.astro').map((f) => readFileSync(`src/pages/${f}`, 'utf8'));
    expect(others.some((o) => o.includes(`'${pageTitle}'`) || o.includes(`'${pageDesc}'`))).toBe(false);
    const words = prose().replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter((w) => /\w/.test(w)).length;
    expect(words).toBeGreaterThanOrEqual(300);
  });
  it('AC-9: no timestamp converter, a link to the date calculators instead', () => {
    expect(readFileSync('src/components/DevTools.tsx', 'utf8')).not.toMatch(/timestamp|unix/i);
    expect(prose()).toContain('href="/date-calculators/"');
  });
});

describe('timers and notepad page (FEATURE-071 AC-1)', () => {
  const href = '/timers-and-notepad/';
  const src = () => readFileSync(pageFile(href), 'utf8');
  it('one hub entry, one page with a unique title and description and 300+ words, no per-timer or per-duration pages', () => {
    expect(TOOLS.filter((x) => x.href === href)).toHaveLength(1);
    expect(relatedTools(href).length).toBeGreaterThanOrEqual(2);
    expect(TOOLS.filter((x) => /timer|stopwatch|pomodoro|countdown|notepad/i.test(x.href) && x.href !== href)).toEqual([]);
    const pageTitle = src().match(/const title =\s*'([^']+)'/)?.[1];
    const pageDesc = src().match(/const description =\s*'([^']+)'/)?.[1];
    expect(pageTitle && pageDesc).toBeTruthy();
    expect(pageTitle!.length).toBeLessThanOrEqual(60);
    expect(src()).toContain('webApplicationLd(');
    const others = readdirSync('src/pages').filter((f) => f.endsWith('.astro') && f !== 'timers-and-notepad.astro').map((f) => readFileSync(`src/pages/${f}`, 'utf8'));
    expect(others.some((o) => o.includes(`'${pageTitle}'`) || o.includes(`'${pageDesc}'`))).toBe(false);
    const s = src(), prose = s.slice(s.indexOf('<Prose>'), s.indexOf('</Prose>'));
    const words = prose.replace(/<[^>]+>/g, ' ').split(/\s+/).filter((w) => /\w/.test(w)).length;
    expect(words).toBeGreaterThanOrEqual(300);
  });
  it('the notepad component is the only code that touches browser storage (the privacy page only names it)', () => {
    for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((x) => /\.(tsx?|astro)$/.test(x))) {
      const code = readFileSync(`src/${f}`, 'utf8');
      if (/\blocalStorage\b/.test(code)) expect(f, f).toMatch(/^(components[\\/]Notepad\.tsx|pages[\\/]privacy\.astro)$/);
    }
  });
});
