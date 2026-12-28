// Share pictures (1200x630) for every indexable page, drawn from the built pages so the words always match the page's own H1.
//   pnpm run build && node scripts/gen-og.mjs && pnpm run build
// Writes public/og/*, public/og-default.png (fallback for a page without a picture yet) and src/data/og.json. Run it by hand after adding a
// page or changing an H1, and commit the result; tests/examples-and-share.test.ts names any page whose picture has gone stale.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { loadPages, textOf, walkNodes, isHtmlEl } from './verify-lib.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');
const sharp = require('sharp');
const OUT = path.join(ROOT, 'public/og');
const read = (f, type) => `data:${type};base64,${fs.readFileSync(path.join(ROOT, f)).toString('base64')}`;
const font = read('node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', 'font/woff2');
const display = read('node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2', 'font/woff2');
const logo = fs.readFileSync(path.join(ROOT, 'src/assets/logo.svg'), 'utf8');
const example = (name) => read(`public/examples/${name}.jpg`, 'image/jpeg');
const limits = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/examples.json'), 'utf8')).subjects;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** The example picture that suits a page, if one does. */
function pictureFor(route) {
  const kb = route.match(/^\/resize-image-to-(\d+)kb\/$/)?.[1];
  if (kb && limits.portrait.limits[kb]?.file) return { src: example(`portrait-${kb}kb`), cap: `${limits.portrait.limits[kb].width} × ${limits.portrait.limits[kb].height} px` };
  if (route === '/') return { src: example('signature-20kb'), cap: 'Under 20 KB' };
  if (route === '/guides/reduce-image-size-in-kb/') return { src: example('portrait-50kb'), cap: 'Under 50 KB' };
  if (route === '/resize-signature-to-10kb/') return { src: example('signature-10kb'), cap: 'Under 10 KB' };
  if (/signature/.test(route)) return { src: example('signature-20kb'), cap: route === '/resize-signature/' ? 'Under 20 KB' : '' };
  if (/pdf|online-forms/.test(route)) return { src: example('page-100kb'), cap: '' };
  return null;
}
const html = (h1, pic, guide) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:G;src:url(${font}) format("woff2");font-weight:100 900}
@font-face{font-family:B;src:url(${display}) format("woff2");font-weight:800}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:G,sans-serif;color:#101614;background:#f4f5f1;display:grid;grid-template-columns:${pic ? '1fr 420px' : '1fr'};overflow:hidden}
main{min-width:0;padding:64px 44px 60px 72px;display:flex;flex-direction:column;justify-content:space-between;${pic ? '' : 'padding-right:120px'}}
.b{display:flex;align-items:center;gap:16px;font:800 38px B;letter-spacing:-.02em}.b svg{width:60px;height:60px}
h1{font-size:${h1.length > 44 ? 62 : h1.length > 26 ? 72 : 84}px;font-family:B;font-weight:800;line-height:1.04;letter-spacing:-.03em;text-wrap:balance}
p{font-size:29px;color:#3f4a45}aside{background:#101614;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:40px}
img{display:block;background:#fff;border-radius:4px;max-width:340px;max-height:460px}aside span{color:#101614;background:#ffe14a;padding:4px 14px;font-size:28px;font-weight:700}</style>
<main><div class="b">${logo}SizeTune</div>
<h1>${esc(h1)}</h1><p>${guide ? 'A plain guide from sizetune.com' : 'Free. Works in your browser, nothing is uploaded.'}</p></main>${pic ? `<aside><img src="${pic.src}">${pic.cap ? `<span>${pic.cap}</span>` : ''}</aside>` : ''}`;

const jobs = loadPages(path.join(ROOT, 'dist')).filter((p) => p.route !== '/404' && !/404/.test(p.route)).map((p) => {
  const h1 = textOf([...walkNodes(p.doc)].find((n) => isHtmlEl(n, 'h1'))).replace(/\s+/g, ' ').trim();
  return { route: p.route, h1, pic: pictureFor(p.route), guide: p.route.startsWith('/guides/') };
}).sort((a, b) => a.route.localeCompare(b.route));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 } });
const manifest = {};
await Promise.all(Array.from({ length: 6 }, async () => {
  const page = await ctx.newPage();
  for (let j; (j = jobs.shift());) {
    await page.setContent(html(j.h1, j.pic, j.guide));
    await page.evaluate(() => document.fonts.ready);
    if (await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollHeight > 630 || m.scrollWidth > m.clientWidth; })) throw new Error(`text does not fit: ${j.route}`);
    const shot = sharp(await page.screenshot());
    const name = `${j.route === '/' ? 'home' : j.route.replace(/^\/|\/$/g, '').replaceAll('/', '-')}.${j.pic ? 'jpg' : 'png'}`;
    await (j.pic ? shot.jpeg({ quality: 82, mozjpeg: true }) : shot.png({ palette: true, colours: 64 })).toFile(path.join(OUT, name));
    manifest[j.route] = { file: `/og/${name}`, h1: j.h1, ...(j.pic?.cap && { caption: j.pic.cap }) };
    if (j.route === '/') await sharp(await page.screenshot()).png({ palette: true }).toFile(path.join(ROOT, 'public/og-default.png'));
  }
  await page.close();
}));
await browser.close();
fs.writeFileSync(path.join(ROOT, 'src/data/og.json'), JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
console.log(`${Object.keys(manifest).length} share pictures`);
