// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { lastmodFor, slashRedirects } from './src/config/seo-build.mjs';

// Static output (Astro default): every page is pre-rendered to HTML at build time.
// No adapter on purpose: Cloudflare serves ./dist as static assets.
export default defineConfig({
  site: 'https://sizetune.com',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: { syntaxHighlight: false }, // Shiki emits inline styles that break CSP; no code samples needed yet
  integrations: [preact({ compat: true }), mdx(), sitemap({
    // Real last-change date per page (git), never the build time; omitted when git history is unavailable.
    serialize(item) {
      const lastmod = lastmodFor(new URL(item.url).pathname);
      return lastmod ? { ...item, lastmod } : item;
    },
  }), slashRedirects()],
  // Built-in CSP (static output => <meta http-equiv> per page with computed script/style hashes). Tool pages load NO third-party origins.
  // frame-ancestors can't be set via meta: see public/_headers. Ads policy: docs/reviews/security-privacy-review.md (ad-free tool routes).
  // frame-src is added per page by src/layouts/Base.astro; ad origins only on guide pages with an ad slot (src/config/ads.mjs).
  security: {
    csp: {
      directives: [
        "default-src 'self'", "img-src 'self' blob: data:", "connect-src 'self'", "worker-src 'self'", "font-src 'self'",
        "object-src 'none'", "base-uri 'none'", "form-action 'self'", "manifest-src 'self'",
      ],
    },
  },
  // Font files stay files: a small one would be inlined into the CSS as a data: URL, which the CSP (font-src 'self') blocks.
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: (file) => (/\.(woff2?|ttf)$/.test(file) ? false : undefined) } },
});
