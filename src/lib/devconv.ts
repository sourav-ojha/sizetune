// Pure helpers for the developer converters page (FEATURE-069): base64, hex and RGBA, JSON, UUID and hashes.
// Everything uses browser built-ins; nothing here reads or writes storage or the network.

export type Res<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T,>(value: T): Res<T> => ({ ok: true, value });
const fail = (error: string): Res<never> => ({ ok: false, error });

export const MAX_JSON_CHARS = 2_000_000;
export const MAX_UUIDS = 50;
export const LONG_IMAGE_BYTES = 5 * 1024 * 1024;

// ---------- base64 ----------
function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function encodeBase64Text(text: string, urlSafe = false): string {
  const b64 = bytesToBase64(new TextEncoder().encode(text));
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

/** Accepts line breaks, missing padding and the URL-safe alphabet. */
export function base64ToBytes(input: string): Res<Uint8Array> {
  let s = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) return fail('That is not valid base64. It may only contain letters, digits, + and /, with = at the end.');
  s = s.replace(/=+$/, '');
  if (s.length % 4 === 1) return fail('That is not valid base64. The length does not fit: a character is missing or extra.');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  try {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return ok(out);
  } catch {
    return fail('That is not valid base64.');
  }
}

export function decodeBase64Text(input: string): Res<string> {
  const b = base64ToBytes(input);
  if (!b.ok) return b;
  try {
    return ok(new TextDecoder('utf-8', { fatal: true }).decode(b.value));
  } catch {
    return fail('The base64 is valid, but it does not hold UTF-8 text. It may be a file or an image: use the image tab instead.');
  }
}

// ---------- base64 image ----------
const SIGNATURES: Array<[string, number[]]> = [
  ['image/png', [0x89, 0x50, 0x4e, 0x47]],
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/gif', [0x47, 0x49, 0x46, 0x38]],
];
function sniffImage(b: Uint8Array): string | null {
  for (const [mime, sig] of SIGNATURES) if (sig.every((v, i) => b[i] === v)) return mime;
  if (b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

export interface DecodedImage { mime: string; dataUrl: string; bytes: Uint8Array; filename: string }

/** Reads a data URL or bare base64 and checks the bytes really are a PNG, JPEG, GIF or WebP (the label alone is not trusted). */
export function decodeImageBase64(input: string): Res<DecodedImage> {
  const text = input.trim();
  if (!text) return fail('Paste a data URL or base64 text first.');
  const m = /^data:([^;,]*)(;[^,]*)?,/i.exec(text);
  if (m && !/;base64/i.test(m[2] ?? '')) return fail('That data URL is not base64 encoded.');
  const b = base64ToBytes(m ? text.slice(m[0].length) : text);
  if (!b.ok) return b;
  const mime = sniffImage(b.value);
  if (!mime) return fail('That is valid base64, but it does not hold a PNG, JPEG, GIF or WebP image.');
  return ok({ mime, dataUrl: `data:${mime};base64,${bytesToBase64(b.value)}`, bytes: b.value, filename: `image.${EXT[mime]}` });
}

/** Splits a data URL made by FileReader into the label and the raw base64. */
export function splitDataUrl(dataUrl: string): { mime: string; base64: string } {
  const i = dataUrl.indexOf(',');
  return { mime: dataUrl.slice(5, dataUrl.indexOf(';')), base64: dataUrl.slice(i + 1) };
}

// ---------- hex and RGBA ----------
export interface Rgba { r: number; g: number; b: number; a: number }

const alphaText = (a: number) => String(Math.round(a * 100) / 100);

export function parseHex(input: string): Res<Rgba & { css: string; hasAlpha: boolean }> {
  const s = input.trim().replace(/^#/, '');
  if (s === '') return fail('Type a hex colour such as #ff8800.');
  if (!/^[0-9a-fA-F]+$/.test(s)) return fail('A hex colour uses only 0 to 9 and a to f.');
  if (![3, 4, 6, 8].includes(s.length)) return fail(`A hex colour has 3, 4, 6 or 8 digits. You typed ${s.length}.`);
  const full = s.length <= 4 ? [...s].map((c) => c + c).join('') : s;
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  const hasAlpha = full.length === 8;
  const a = hasAlpha ? n(6) / 255 : 1;
  const [r, g, b] = [n(0), n(2), n(4)];
  const css = hasAlpha ? `rgba(${r}, ${g}, ${b}, ${alphaText(a)})` : `rgb(${r}, ${g}, ${b})`;
  return ok({ r, g, b, a, css, hasAlpha });
}

export function rgbaToHex(r: number, g: number, b: number, a = 1): Res<string> {
  for (const [name, v] of [['red', r], ['green', g], ['blue', b]] as const) {
    if (!Number.isInteger(v) || v < 0 || v > 255) return fail(`${name[0].toUpperCase()}${name.slice(1)} must be a whole number from 0 to 255.`);
  }
  if (!Number.isFinite(a) || a < 0 || a > 1) return fail('Alpha must be a number from 0 to 1.');
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return ok(`#${h(r)}${h(g)}${h(b)}${a < 1 ? h(Math.round(a * 255)) : ''}`);
}

// ---------- JSON ----------
export type JsonMode = 'format' | 'minify' | 'validate';

export interface JsonOut { text: string; warning?: string }

/** Whole numbers of 16 or more digits (outside strings) cannot be held exactly by a JavaScript number. */
const hasBigInteger = (text: string) => /(?<![\d.eE+-])-?\d{16,}(?![\d.])/.test(text.replace(/"(?:[^"\\]|\\.)*"/g, '""'));

export function runJson(text: string, mode: JsonMode): Res<JsonOut> {
  if (text.trim() === '') return fail('Paste some JSON first.');
  if (text.length > MAX_JSON_CHARS) return fail('That is too large for this page (over 2 million characters). Try a smaller piece.');
  let v: unknown;
  try { v = JSON.parse(text); } catch (e) { return fail(e instanceof Error ? e.message : 'That is not valid JSON.'); }
  if (mode === 'validate') return ok({ text: 'Valid JSON.' });
  const warning = hasBigInteger(text) ? 'This JSON has a whole number of 16 or more digits. It cannot be held exactly here, so the result may show a rounded value. Copy that number from your input instead.' : undefined;
  return ok({ text: JSON.stringify(v, null, mode === 'format' ? 2 : undefined), warning });
}

// ---------- UUID ----------
export function makeUuids(count: number): Res<string[]> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_UUIDS) return fail(`Choose a whole number from 1 to ${MAX_UUIDS}.`);
  if (typeof crypto === 'undefined' || typeof crypto.randomUUID !== 'function') return fail('This browser cannot make UUIDs. Open the page over HTTPS in a current browser.');
  return ok(Array.from({ length: count }, () => crypto.randomUUID()));
}

// ---------- hashes ----------
export const HASHES = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;
export type HashName = (typeof HASHES)[number];

export async function hashText(text: string, alg: HashName): Promise<Res<string>> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return fail('This browser cannot make hashes.');
  try {
    const d = await crypto.subtle.digest(alg, new TextEncoder().encode(text));
    return ok([...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join(''));
  } catch {
    return fail('This browser cannot make hashes.');
  }
}
