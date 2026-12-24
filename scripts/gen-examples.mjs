// Example pictures for the KB pages and the quality guide: real output files of the engine that ships on the site, plus the numbers measured on them.
//   node scripts/gen-examples.mjs            writes public/examples/*.jpg and src/data/examples.json
// Run it by hand when the engine or the test pictures change, and commit the result. It is not part of the build: encoders differ between
// browsers, so the committed files are the record of what Chrome produced. Both subjects are made by this script (no real person, no stock photo).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { renderBust } from './examples/bust.html.mjs';
import { drawPage } from './examples/page.html.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
// The bundler comes with Vite, which comes with Astro.
const { build } = await import(createRequire(createRequire(require.resolve('astro/package.json')).resolve('vite')).resolve('vite'));
const { chromium } = require('@playwright/test');
const OUT = path.join(ROOT, 'public/examples');
const LIMITS = [10, 15, 20, 25, 30, 40, 50, 100, 200, 1000, 2000];
/** Files are published for the form-sized limits only; a 1 MB sample would cost every visitor 1 MB. */
const PUBLISH_MAX = 100;

const bundle = async (entry) => {
  const r = await build({ configFile: false, logLevel: 'warn', build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(ROOT, entry), formats: ['es'], fileName: 'out' } } });
  return [r].flat()[0].output[0].code;
};
const files = { '/': ['text/html', '<!doctype html><meta charset=utf-8>'], '/engine.js': ['text/javascript', await bundle('src/lib/engine/index.ts')] };
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage();
await page.route('**/*', (r) => { const f = files[new URL(r.request().url()).pathname]; return f ? r.fulfill({ contentType: f[0], body: f[1] }) : r.fulfill({ status: 404, body: '' }); });
await page.goto('http://examples.test/');

const subjects = {
  portrait: await page.evaluate(renderBust, { src: fs.readFileSync(path.join(ROOT, 'scripts/examples/bust.frag'), 'utf8'), w: 2400, h: 3000 }),
  page: await page.evaluate(drawPage, { w: 2480, h: 3508 }),
};
fs.mkdirSync(OUT, { recursive: true });
const data = { chrome: browser.version(), subjects: {} };
for (const [name, png] of Object.entries(subjects)) {
  const runs = await page.evaluate(async ({ png, limits, crop }) => {
    const engine = (await import('/engine.js')).createMainThreadClient(); // the same pipeline the worker runs
    const bmp = await createImageBitmap(await (await fetch(png)).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0);
    const file = new File([await c.convertToBlob({ type: 'image/jpeg', quality: 0.98 })], 'source.jpg', { type: 'image/jpeg' });
    const b64 = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
    const run = async (o) => { const r = await engine.process(file, { format: 'auto', strategy: 'quality-first', lockAspect: true, fit: 'contain', background: o.format === 'jpeg' ? 'white' : 'keep', ...o }); return { r, row: { bytes: r.bytes, width: r.width, height: r.height, quality: r.quality, status: r.status } }; };
    const out = { source: { bytes: file.size, width: bmp.width, height: bmp.height }, limits: {}, formats: {} };
    for (const kb of limits) { const { r, row } = await run({ maxKb: kb }); out.limits[kb] = { ...row, b64: kb <= 100 ? await b64(r.blob) : null }; }
    for (const f of ['jpeg', 'webp', 'png']) out.formats[f] = (await run({ format: f, width: 600, ...(f === 'png' ? {} : { quality: 80 }) })).row;
    for (const q of [90, 80, 70, 60, 50, 40, 30]) (out.qualities ??= {})[q] = (await run({ format: 'jpeg', width: 600, quality: q })).row;
    // The same limit spent on the head only: what cropping first is worth.
    if (crop) out.cropped20 = { crop, ...(await run({ maxKb: 20, crop })).row };
    return out;
  }, { png, limits: LIMITS, crop: name === 'portrait' ? { x: 480, y: 120, width: 1440, height: 2100 } : null });
  for (const [kb, row] of Object.entries(runs.limits)) {
    if (row.status !== 'ok') throw new Error(`${name} at ${kb} KB ended as ${row.status}`);
    if (row.bytes >= runs.source.bytes) throw new Error(`${name} at ${kb} KB is not smaller than its source; use a heavier source`);
    if (row.bytes > kb * 1000) throw new Error(`${name} at ${kb} KB is ${row.bytes} bytes`);
    if (kb <= PUBLISH_MAX) { row.file = `/examples/${name}-${kb}kb.jpg`; fs.writeFileSync(path.join(ROOT, 'public', row.file), Buffer.from(row.b64, 'base64')); }
    delete row.b64;
  }
  data.subjects[name] = runs;
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'src/data/examples.json'), JSON.stringify(data, null, 1) + '\n');
for (const [n, s] of Object.entries(data.subjects)) { console.log(n, s.source); console.table(s.limits); console.table(s.formats); console.table(s.qualities); }
