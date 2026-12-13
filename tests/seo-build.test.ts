import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { sourceFor } from '../src/config/seo-build.mjs';

describe('seo-build', () => {
  it('maps site paths to their source files', () => {
    expect(sourceFor('/')).toBe('src/pages/index.astro');
    expect(sourceFor('/tools/')).toBe('src/pages/tools.astro');
    expect(sourceFor('/guides/')).toBe('src/pages/guides/index.astro');
    expect(sourceFor('/guides/social-image-sizes/')).toBe('src/content/guides/social-image-sizes.mdx');
    expect(sourceFor('/nope/')).toBeUndefined();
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
