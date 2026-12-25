// Build-time SEO helpers used by astro.config.mjs (no runtime code ships to the browser).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const git = (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

let shallow;
function isShallow() {
  if (shallow === undefined) {
    try { shallow = git(['rev-parse', '--is-shallow-repository']) !== 'false'; } catch { shallow = true; }
  }
  return shallow;
}

/** Source file that produces a site path, or undefined. */
export function sourceFor(pathname) {
  const slug = pathname.replace(/^\/|\/$/g, '');
  const candidates = slug === '' ? ['src/pages/index.astro']
    : slug === 'guides' ? ['src/pages/guides/index.astro']
    : slug.startsWith('guides/') ? [`src/content/guides/${slug.slice(7)}.mdx`]
    : [`src/pages/${slug}.astro`];
  return candidates.find((c) => existsSync(c));
}

/** Components whose words or numbers live outside the page file. A page that uses one changes when those files do. */
const COPY_IN = {
  SizeLadderPage: ['src/data/sizeLadder.ts', 'src/data/examples.ts', 'src/data/examples.json'],
  ConverterPage: ['src/data/converterPages.ts'],
  DimensionPage: ['src/data/dimensionPages.ts'],
  EffectPage: ['src/data/effectPages.ts'],
  KbExample: ['src/components/KbExample.astro', 'src/data/examples.ts', 'src/data/examples.json'],
  LimitTable: ['src/data/examples.json'],
  QualityTable: ['src/data/examples.json'],
  ExampleFigure: ['src/data/examples.json'],
  SignatureExample: ['src/components/SignatureExample.astro', 'src/data/signature-example.json'],
  SocialSources: ['src/data/socialSources.ts', 'src/data/socialPresets.ts'],
  IconSizes: ['src/data/iconSets.ts'],
  IconSources: ['src/data/iconSources.ts'],
  UpscTool: ['src/data/upsc.ts'],
};
/** Pages that print from a data file themselves, without one of the components above. */
const COPY_OF = {
  '/': ['src/data/signature-example.json'],
  '/tools/': ['src/data/tools.ts'],
  '/guides/photo-size-for-online-forms/': ['src/data/upsc.ts'],
};

/** Every file whose change is a change of the page's own content, the page file first. */
export function sourcesFor(pathname) {
  const file = sourceFor(pathname);
  if (!file) return [];
  const src = readFileSync(file, 'utf8');
  return [...new Set([file, ...(COPY_OF[pathname] ?? []), ...Object.entries(COPY_IN).filter(([name]) => new RegExp(`<${name}\\b`).test(src)).flatMap(([, files]) => files)])];
}

/** Date (YYYY-MM-DD) of the last commit that touched the page's own content; undefined when unknown. A shallow clone cannot know it, so no date is better than a wrong one. */
export function lastmodFor(pathname) {
  if (isShallow()) return undefined;
  const files = sourcesFor(pathname);
  if (!files.length) return undefined;
  try {
    const d = git(['log', '-1', '--format=%cs', '--', ...files]);
    return d || undefined;
  } catch { return undefined; }
}

/** Astro integration: permanent (301) redirect from every slashless page URL to its slash form. Cloudflare's own redirect for this is a 307. */
export function slashRedirects() {
  return {
    name: 'slash-redirects',
    hooks: {
      'astro:build:done': ({ dir, pages }) => {
        const lines = pages
          .map((p) => p.pathname.replace(/\/$/, ''))
          .filter((p) => p && p !== '404')
          .sort()
          .map((p) => `/${p} /${p}/ 301`);
        writeFileSync(fileURLToPath(new URL('_redirects', dir)), lines.join('\n') + '\n');
      },
    },
  };
}
