import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { parse, type DefaultTreeAdapterTypes as T } from 'parse5';

const PAGE = 'dist/guides/icon-sizes-and-sources/index.html';

const all = (n: T.Node): T.Element[] => ('childNodes' in n ? n.childNodes : []).flatMap((c) => ('tagName' in c ? [c, ...all(c)] : []));
const text = (n: T.Node): string => ('value' in n ? n.value : 'childNodes' in n ? n.childNodes.map(text).join('') : '');
const attr = (e: T.Element, name: string) => e.attrs.find((a) => a.name === name)?.value;

describe.skipIf(!existsSync(PAGE))('icon guide, built page (FEATURE-079)', () => {
  const els = () => all(parse(readFileSync(PAGE, 'utf8')));

  it('AC-1: a captioned table comes before the first section and every row has a source', () => {
    const e = els();
    const article = all(e.find((x) => x.tagName === 'article')!);
    const table = article.find((x) => x.tagName === 'table')!;
    expect(table).toBeDefined();
    expect(article.indexOf(table)).toBeLessThan(article.findIndex((x) => x.tagName === 'h2'));
    const inner = all(table);
    expect(inner.some((x) => x.tagName === 'caption')).toBe(true);
    for (const th of inner.filter((x) => x.tagName === 'th')) expect(attr(th, 'scope')).toMatch(/^(col|row)$/);
    const rows = all(inner.find((x) => x.tagName === 'tbody')!).filter((x) => x.tagName === 'tr');
    expect(rows.length).toBeGreaterThan(5);
    for (const row of rows) {
      const source = row.childNodes.filter((c): c is T.Element => 'tagName' in c).at(-1)!;
      const linked = all(source).some((x) => x.tagName === 'a' && attr(x, 'href')?.startsWith('https://'));
      expect(linked || /common practice/i.test(text(source)), text(row)).toBe(true);
    }
    const apple = rows.find((r) => text(r).includes('apple-touch-icon.png'))!;
    expect(text(apple)).toMatch(/180 × 180[\s\S]*Common practice/i);
    expect(all(apple).some((x) => x.tagName === 'a' && attr(x, 'href')?.startsWith('https://developer.apple.com/library/archive/'))).toBe(true);
  });

  it('AC-2: the title says "favicon size" in at most 60 characters', () => {
    const title = text(els().find((x) => x.tagName === 'title')!);
    expect(title).toMatch(/favicon size/i);
    expect(title.length).toBeLessThanOrEqual(60);
  });
});
