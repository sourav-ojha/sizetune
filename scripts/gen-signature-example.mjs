// Before and after pictures for the signature pages, made by driving the real signature page of a running build.
//   node scripts/gen-signature-example.mjs http://127.0.0.1:8790
// Writes public/examples/signature-{photo,20kb,10kb}.jpg and src/data/signature-example.json. The signature is an invented scribble.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const { chromium } = createRequire(path.join(ROOT, 'package.json'))('@playwright/test');
const base = process.argv[2];
if (!base) throw new Error('Give the address of a running build, for example http://127.0.0.1:8790');
const OUT = path.join(ROOT, 'public/examples');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(`${base}/resize-signature/`, { waitUntil: 'networkidle' });

const drawn = await page.evaluate(async () => {
  const w = 1600, h = 1200, c = new OffscreenCanvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#efece5'; x.fillRect(0, 0, w, h);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1d2a5e';
  // Pen strokes as cubic curves; the width follows the direction, as a ballpoint does.
  const S = [[[430, 700], [470, 420], [560, 380], [545, 560]], [[545, 560], [530, 760], [420, 800], [430, 690]], [[430, 690], [450, 610], [600, 600], [650, 610]], [[650, 610], [690, 560], [700, 700], [735, 640]], [[735, 640], [760, 560], [790, 700], [820, 640]], [[820, 640], [840, 440], [900, 420], [870, 600]], [[870, 600], [860, 720], [930, 690], [960, 620]], [[960, 620], [990, 560], [1010, 700], [1050, 640]], [[1050, 640], [1080, 590], [1120, 690], [1220, 600]], [[380, 800], [640, 740], [980, 760], [1240, 730]]];
  for (const [a, b, d, e] of S) for (let i = 0; i < 120; i++) {
    const at = (t) => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * d[k] + t ** 3 * e[k]);
    const [p, q] = [at(i / 120), at((i + 1) / 120)];
    x.lineWidth = 7 + 4 * Math.abs(Math.sin(Math.atan2(q[1] - p[1], q[0] - p[0]))); x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke();
  }
  const d = x.getImageData(0, 0, w, h), a = d.data; let s = 11;
  for (let i = 0; i < a.length; i += 4) { const px = (i / 4) % w, py = (i / 4 / w) | 0; const k = 0.94 - 0.36 * (px / w) - 0.12 * (py / h); s = (s * 1103515245 + 12345) & 0x7fffffff; const n = (((s >> 8) & 255) / 255 - 0.5) * 14; for (let j = 0; j < 3; j++) a[i + j] = a[i + j] * k + n; }
  x.putImageData(d, 0, 0);
  const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.93 })).arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t);
});
const photo = Buffer.from(drawn, 'base64');
const sharp = createRequire(path.join(ROOT, 'package.json'))('sharp');
const meta = async (b) => { const m = await sharp(b).metadata(); return { bytes: b.length, width: m.width, height: m.height }; };
const data = { photo: await meta(photo) };
// The published "before" picture is a smaller copy, so the page stays light; the numbers shown are the original's.
fs.writeFileSync(path.join(OUT, 'signature-photo.jpg'), await sharp(photo).resize(640).jpeg({ quality: 78 }).toBuffer());
for (const [route, kb] of [['/resize-signature/', 20], ['/resize-signature-to-10kb/', 10]]) {
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.getByTestId('file').setInputFiles({ name: 'signature.jpg', mimeType: 'image/jpeg', buffer: photo });
  await page.getByTestId('auto-trim').click();
  await page.getByTestId('trim-status').filter({ hasText: 'Cropped' }).waitFor();
  await page.getByRole('switch').or(page.getByRole('checkbox', { name: /paper white/i })).first().click();
  await page.getByTestId('run').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('result').getByRole('link', { name: /download/i }).or(page.getByTestId('result').getByRole('button', { name: /download/i })).first().click()]);
  const b = fs.readFileSync(await dl.path());
  if (b.length > kb * 1000) throw new Error(`${kb} KB result is ${b.length} bytes`);
  fs.writeFileSync(path.join(OUT, `signature-${kb}kb.jpg`), b);
  data[kb] = await meta(b);
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'src/data/signature-example.json'), JSON.stringify(data, null, 1) + '\n');
console.log(data);
