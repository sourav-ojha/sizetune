import { expect, type Page } from '@playwright/test';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { once } from 'node:events';

export const NOISE = path.join(import.meta.dirname, '..', 'noise.png'); // 800x600 RGB noise (1.4 MB)

const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

/** Deterministic RGBA PNG. px(x,y) -> [r,g,b,a]. */
export function makePng(w: number, h: number, px: (x: number, y: number) => [number, number, number, number]): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) { const p = px(x, y); const o = y * (w * 4 + 1) + 1 + x * 4; raw[o] = p[0]; raw[o + 1] = p[1]; raw[o + 2] = p[2]; raw[o + 3] = p[3]; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Smooth gradient photo-like image with a transparent top-left quarter. */
export const transparentPng = () => makePng(240, 180, (x, y) => (x < 100 && y < 70 ? [0, 0, 0, 0] : [x, y, 128, 255]));
/** White paper, dark ink strokes inside x 200..400, y 60..140 of a 600x200 canvas. */
export const signaturePng = (alpha = false) => makePng(600, 200, (x, y) => {
  const ink = x >= 200 && x < 400 && y >= 60 && y < 140 && (((x - 200) >> 3) + ((y - 60) >> 3)) % 3 === 0;
  return ink ? [10, 10, 40, 255] : alpha ? [0, 0, 0, 0] : [255, 255, 255, 255];
});
/** Flat colour: compresses to almost nothing, so a large minimum cannot honestly be met. */
export const flatPng = (w = 60, h = 30) => makePng(w, h, () => [250, 250, 250, 255]);

export const file = (name: string, buffer: Buffer, mimeType = 'image/png') => ({ name, mimeType, buffer });

export async function openTool(page: Page, url = '/') {
  await page.goto(url);
  await expect(page.getByTestId('tool')).toBeVisible();
  // hydrated once the panel reacts to typing; a value typed before hydration is lost, so retry until it takes effect
  await expect(async () => {
    if (!(await page.getByTestId('target').isVisible())) await moreOptions(page); // pages whose setting on show is not the limit
    await page.getByTestId('target').fill('0');
    await expect(page.getByTestId('size-picker')).toContainText(/Enter a/, { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await setLimit(page, 100);
}

/** "More options": everything except the one setting on show. Safe to call when it is already open. */
export async function moreOptions(page: Page) {
  const box = page.getByTestId('advanced');
  if (!(await box.evaluate((e: HTMLDetailsElement) => e.open))) await box.locator('summary').click();
  await expect(box).toHaveAttribute('open', '');
}

/** Types a size limit, as a visitor does. */
export async function setLimit(page: Page, kb: number) {
  await page.getByTestId('target').fill(String(kb));
  await expect(page.getByTestId('target')).toHaveValue(String(kb));
}

/** Types a limit from inside the page, for tests that must act in the same moment as something else. */
export const typeLimitNow = (page: Page, kb: number) => page.evaluate((v) => {
  const el = document.querySelector<HTMLInputElement>('[data-testid=target]')!;
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, String(kb));

export async function noLimit(page: Page) {
  await moreOptions(page);
  await page.getByTestId('no-limit').check();
}

export async function chooseFormat(page: Page, format: 'auto' | 'jpeg' | 'png' | 'webp') {
  await moreOptions(page);
  await page.getByTestId(`format-${format}`).check();
}

export async function pick(page: Page, f: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByTestId('file').setInputFiles(f);
  // image tool: the file card (a run starts by itself); signature tool: the crop editor, then Resize
  await expect(page.getByTestId('file-card').or(page.getByTestId('crop-section'))).toBeVisible({ timeout: 15_000 });
}

/** Waits for the result. The image tool resizes by itself; where a Resize button is offered (signature tool, or after Cancel) it is pressed. */
export async function resize(page: Page) {
  const run = page.getByTestId('run');
  // The button can disappear while we look (an automatic run starting): then there is nothing to press.
  if (await run.isVisible()) await run.click({ timeout: 2_000 }).catch(() => undefined);
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
}

/** Clicks Cancel in the same task in which it appears (the tool starts runs by itself), so the engine cannot finish in between. */
export function cancelRunInSameTask(page: Page) {
  return page.evaluate(() => new Promise<void>((resolve, reject) => {
    const click = () => { const b = document.querySelector('[data-testid=cancel]') as HTMLButtonElement | null; if (b) b.click(); return !!b; };
    if (click()) return resolve();
    const mo = new MutationObserver(() => { if (click()) { mo.disconnect(); resolve(); } });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { mo.disconnect(); reject(new Error('no run to cancel')); }, 5000);
  }));
}

/** Clicks the download link, returns the saved file bytes and the decoded pixel size. */
export async function downloaded(page: Page, testId = 'download') {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()]);
  const buf = fs.readFileSync(await dl.path());
  const dim = await page.evaluate(async (b64) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bin]));
    return { w: bmp.width, h: bmp.height };
  }, buf.toString('base64'));
  return { buf, name: dl.suggestedFilename(), ...dim, n: buf.length };
}

export const isJpeg = (b: Buffer) => b[0] === 0xff && b[1] === 0xd8;
export const isPng = (b: Buffer) => b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG';
export const isWebp = (b: Buffer) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';

export const bytesOf = async (page: Page) => Number(await page.getByTestId('result-size').getAttribute('data-bytes'));

/** Records anything that leaves the origin or is not a GET (context-level: includes workers). */
export function watchNetwork(page: Page, baseURL: string) {
  const origin = new URL(baseURL).origin;
  const external: string[] = [];
  const nonGet: string[] = [];
  page.context().on('request', (r) => {
    const u = new URL(r.url());
    if (!['blob:', 'data:'].includes(u.protocol) && u.origin !== origin) external.push(r.url());
    if (r.method() !== 'GET') nonGet.push(`${r.method()} ${r.url()}`);
  });
  return { external, nonGet };
}

/** White canvas with an opaque red block at (rx,ry,rw,rh). */
export const redBlockPng = (w: number, h: number, rx: number, ry: number, rw: number, rh: number) =>
  makePng(w, h, (x, y) => (x >= rx && x < rx + rw && y >= ry && y < ry + rh ? [230, 20, 20, 255] : [255, 255, 255, 255]));

/**
 * JPEG stored 400x1200 with EXIF orientation 6 (displayed 1200x400, rotated 90 degrees clockwise).
 * The red block is at displayed (290,90,220x70), i.e. stored (90,690,70x220).
 */
export async function exifRotatedJpeg(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 1200;
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 1200);
    x.fillStyle = 'rgb(230,20,20)'; x.fillRect(90, 690, 70, 220);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.95));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (const v of bytes) s += String.fromCharCode(v);
    return btoa(s);
  });
  const jpeg = Buffer.from(b64, 'base64');
  const tiff = Buffer.from([0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const seg = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]), body]);
  return Buffer.concat([jpeg.subarray(0, 2), seg, jpeg.subarray(2)]);
}

/** Colours (rgb) of a decoded image at the given points. */
export async function pixelsAt(page: Page, buf: Buffer, pts: Array<[number, number]>) {
  return page.evaluate(async ({ b64, pts }) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bin]));
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const x = c.getContext('2d')!;
    x.drawImage(bmp, 0, 0);
    return pts.map(([px, py]) => Array.from(x.getImageData(px, py, 1, 1).data.slice(0, 3)));
  }, { b64: buf.toString('base64'), pts });
}
export const isRed = (p: number[]) => p[0] > 170 && p[1] < 100 && p[2] < 100;

const pngChunk = chunk;
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ihdrOf = (w: number, h: number) => { const b = Buffer.alloc(13); b.writeUInt32BE(w, 0); b.writeUInt32BE(h, 4); b[8] = 8; b[9] = 6; return b; };

/** Writes a real w x h opaque-white RGBA PNG to a temp file, streaming (never holds the raw image in memory). Caller deletes it. */
export async function writeBigPng(w: number, h: number): Promise<string> {
  const file = path.join(os.tmpdir(), `sizetune-big-${w}x${h}-${process.pid}.png`);
  const deflate = zlib.createDeflate({ level: 1 });
  const parts: Buffer[] = [];
  deflate.on('data', (c: Buffer) => parts.push(c));
  const ended = once(deflate, 'end');
  const row = Buffer.alloc(w * 4 + 1, 255); row[0] = 0;
  for (let y = 0; y < h; y++) if (!deflate.write(row)) await once(deflate, 'drain');
  deflate.end();
  await ended;
  fs.writeFileSync(file, Buffer.concat([SIG, pngChunk('IHDR', ihdrOf(w, h)), pngChunk('IDAT', Buffer.concat(parts)), pngChunk('IEND', Buffer.alloc(0))]));
  return file;
}

/** A tiny PNG whose HEADER claims w x h (e.g. a 400 MP "bomb"); the pixel data is not real. */
export const bombPng = (w: number, h: number) => Buffer.concat([SIG, pngChunk('IHDR', ihdrOf(w, h)), pngChunk('IDAT', zlib.deflateSync(Buffer.alloc(64))), pngChunk('IEND', Buffer.alloc(0))]);

/** A PNG with a valid structure (signature, IHDR, IDAT, IEND) whose IDAT is NOT a valid zlib stream, so every browser's decoder rejects it
 *  (a zero-filled but valid stream decodes "successfully" in Firefox/WebKit, which tolerate short data). */
export const unreadablePng = (w = 100, h = 100) => Buffer.concat([SIG, pngChunk('IHDR', ihdrOf(w, h)), pngChunk('IDAT', Buffer.alloc(64, 0xff)), pngChunk('IEND', Buffer.alloc(0))]);

/** The Tab key as a keyboard user would use it. WebKit (Safari) does not Tab to buttons/inputs unless "Press Tab to highlight each item" is on;
 *  its always-available equivalent is Option+Tab, which is what Safari users with default settings press. */
export async function tab(page: Page, shift = false) {
  const webkit = page.context().browser()?.browserType().name() === 'webkit';
  await page.keyboard.press(`${webkit ? 'Alt+' : ''}${shift ? 'Shift+' : ''}Tab`);
}
export const isChromium = (page: Page) => page.context().browser()?.browserType().name() === 'chromium';

/** Sum of resident memory (MB) of every browser process (CDP SystemInfo gives the pids). */
/** Chromium only (CDP): returns NaN elsewhere so callers can skip the numeric bound explicitly. */
export async function browserRssMb(page: Page): Promise<number> {
  if (!isChromium(page)) return NaN;
  const cdp = await page.context().browser()!.newBrowserCDPSession();
  try {
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
    const out = execSync(`ps -o rss= -p ${processInfo.map((p) => p.id).join(',')} || true`).toString();
    return out.split('\n').map((l) => Number(l.trim())).filter(Boolean).reduce((a, b) => a + b, 0) / 1024;
  } finally { await cdp.detach(); }
}

/** 8x8 JPEG without any APPn metadata, then optionally an EXIF APP1 (orientation and/or a GPS IFD). */
export async function smallJpeg(page: Page, opts: { orientation?: number; gps?: boolean } = {}): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const x = c.getContext('2d')!;
    for (let i = 0; i < 64; i++) { x.fillStyle = `hsl(${(i * 37) % 360} 70% ${30 + ((i * 11) % 40)}%)`; x.fillRect(i % 8, Math.floor(i / 8), 1, 1); } // detail, so scan data grows with quality in every encoder
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.2)); // low quality: the engine's re-encode at a higher quality is larger in every browser
    let s = ''; for (const v of new Uint8Array(await blob.arrayBuffer())) s += String.fromCharCode(v);
    return btoa(s);
  });
  const src = Buffer.from(b64, 'base64');
  const out: Buffer[] = [src.subarray(0, 2)];
  let p = 2;
  while (p + 4 <= src.length) { // drop APP1..APP15 (ICC, EXIF), keep everything else
    const m = src[p + 1]; const len = src.readUInt16BE(p + 2);
    if (m === 0xda) { out.push(src.subarray(p)); break; }
    if (!(m >= 0xe1 && m <= 0xef)) out.push(src.subarray(p, p + 2 + len));
    p += 2 + len;
  }
  const jpeg = Buffer.concat(out);
  if (opts.orientation === undefined && !opts.gps) return jpeg;
  const tiff = exifTiff(opts);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const seg = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]), body]);
  return Buffer.concat([jpeg.subarray(0, 2), seg, jpeg.subarray(2)]);
}


/** Big-endian TIFF block for EXIF: optional orientation tag and/or a GPS IFD (latitude reference). */
export function exifTiff(opts: { orientation?: number; gps?: boolean }): Buffer {
  const be16 = (n: number) => Buffer.from([n >> 8, n & 255]);
  const be32 = (n: number) => Buffer.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const entries: Buffer[] = [];
  const n = (opts.orientation !== undefined ? 1 : 0) + (opts.gps ? 1 : 0);
  const gpsAt = 8 + 2 + 12 * n + 4;
  if (opts.orientation !== undefined) entries.push(Buffer.concat([be16(0x0112), be16(3), be32(1), be16(opts.orientation), be16(0)]));
  if (opts.gps) entries.push(Buffer.concat([be16(0x8825), be16(4), be32(1), be32(gpsAt)]));
  return Buffer.concat([Buffer.from('MM'), be16(42), be32(8), be16(n), ...entries, be32(0),
    ...(opts.gps ? [be16(1), be16(0x0001), be16(2), be32(2), Buffer.from('N\0\0\0'), be32(0)] : [])]);
}

/** Inserts an eXIf chunk (before IDAT) into a PNG. */
export function pngWithExif(png: Buffer, tiff: Buffer): Buffer {
  const at = 8 + 25; // signature + IHDR chunk
  return Buffer.concat([png.subarray(0, at), pngChunk('eXIf', tiff), png.subarray(at)]);
}
