import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

// FEATURE-017 AC-5 / FR-5: one workbench page, no per-keyword or per-variant pages.
describe('text workbench is a single page (AC-5)', () => {
  const pages = readdirSync('src/pages').filter((f) => f.endsWith('.astro'));
  it('exactly one page mounts the text tools', () => {
    const users = pages.filter((f) => /components\/TextTools/.test(readFileSync(`src/pages/${f}`, 'utf8')));
    expect(users).toEqual(['text-tools.astro']);
  });
  it('the one island holds counting, case and filler', () => {
    const src = readFileSync('src/components/TextTools.tsx', 'utf8');
    for (const id of ['count-section', 'case-section', 'filler-section']) expect(src).toContain(id);
  });
});

// FEATURE-065 AC-1: the new tools live on the same page; no new page or hub entry; the hub blurb names them.
describe('text toolkit extension stays on one page (FEATURE-065 AC-1)', () => {
  it('the new tools are tabs inside the same island, with the old sections intact', () => {
    const src = readFileSync('src/components/TextTools.tsx', 'utf8');
    expect(src).toContain('TextToolkit');
    const kit = readFileSync('src/components/TextToolkit.tsx', 'utf8');
    for (const id of ['dedupe', 'sort', 'diff', 'replace', 'repeat', 'reverse', 'slug', 'time']) expect(kit).toContain(`'${id}'`);
  });
  it('the /text-tools/ hub entry names the new tools and no entry was added for them', async () => {
    const { TOOLS } = await import('../src/data/tools');
    const entries = TOOLS.filter((t) => t.href === '/text-tools/');
    expect(entries).toHaveLength(1);
    for (const w of ['duplicate lines', 'sort', 'compare', 'find and replace', 'repeat', 'reverse', 'slug', 'reading']) expect(entries[0].blurb.toLowerCase()).toContain(w);
    expect(TOOLS.filter((t) => /duplicate|slug|diff|compare/i.test(t.href))).toEqual([]);
  });
});
