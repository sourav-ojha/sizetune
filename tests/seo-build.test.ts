import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { sourceFor, sourcesFor } from '../src/config/seo-build.mjs';

describe('seo-build', () => {
  it('maps site paths to their source files', () => {
    expect(sourceFor('/')).toBe('src/pages/index.astro');
    expect(sourceFor('/tools/')).toBe('src/pages/tools.astro');
    expect(sourceFor('/guides/')).toBe('src/pages/guides/index.astro');
    expect(sourceFor('/guides/social-image-sizes/')).toBe('src/content/guides/social-image-sizes.mdx');
    expect(sourceFor('/nope/')).toBeUndefined();
  });
  it('counts the file that holds the copy when the page file only names a template', () => {
    expect(sourcesFor('/resize-image-to-10kb/')).toEqual(['src/pages/resize-image-to-10kb.astro', 'src/data/sizeLadder.ts', 'src/data/examples.ts', 'src/data/examples.json']);
    expect(sourcesFor('/png-to-jpeg/')).toContain('src/data/converterPages.ts');
    expect(sourcesFor('/resize-image-to-20kb/')).toEqual(['src/pages/resize-image-to-20kb.astro', 'src/components/KbExample.astro', 'src/data/examples.ts', 'src/data/examples.json']);
    expect(sourcesFor('/resize-signature/')).toContain('src/data/signature-example.json');
    expect(sourcesFor('/guides/reduce-image-size-in-kb/')).toContain('src/data/examples.json');
    expect(sourcesFor('/tools/')).toContain('src/data/tools.ts');
    expect(sourcesFor('/upsc-photo-signature-resizer/')).toContain('src/data/upsc.ts');
    expect(sourcesFor('/guides/photo-size-for-online-forms/')).toContain('src/data/upsc.ts');
    expect(sourcesFor('/')).toContain('src/data/signature-example.json');
    expect(sourcesFor('/privacy/')).toEqual(['src/pages/privacy.astro']);
    expect(sourcesFor('/nope/')).toEqual([]);
    for (const f of fs.readdirSync('src/pages').filter((x) => x.endsWith('.astro'))) for (const s of sourcesFor(`/${f.replace('.astro', '')}/`)) expect(fs.existsSync(s), s).toBe(true);
  });
  it('astro config wires a 301 slash redirect and a lastmod serializer', () => {
    const cfg = fs.readFileSync('astro.config.mjs', 'utf8');
    expect(cfg).toContain('slashRedirects()');
    expect(cfg).toContain('lastmodFor(');
  });
  it('built _redirects uses 301, never 307, when dist exists', () => {
    if (!fs.existsSync('dist/_redirects')) return;
    const lines = fs.readFileSync('dist/_redirects', 'utf8').trim().split('\n');
    expect(lines.length).toBeGreaterThan(30);
    for (const l of lines) expect(l).toMatch(/^\/\S+ \/\S+\/ 301$/);
  });
});
