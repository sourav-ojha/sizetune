// Build-time SEO helpers used by astro.config.mjs (no runtime code ships to the browser).
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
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

/** Date (YYYY-MM-DD) of the last commit that touched the page's source file; undefined when unknown. A shallow clone cannot know it, so no date is better than a wrong one. */
export function lastmodFor(pathname) {
  if (isShallow()) return undefined;
  const file = sourceFor(pathname);
  if (!file) return undefined;
  try {
    const d = git(['log', '-1', '--format=%cs', '--', file]);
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
