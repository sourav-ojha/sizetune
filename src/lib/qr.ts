// QR code content and rendering (FEATURE-018). Pure functions: no network, no storage. Encoding is done by the MIT-licensed
// qrcode-generator library; SVG and pixel output are written here, so the library's own SVG helper is never called.
import qrcode from 'qrcode-generator';

export type Ecl = 'L' | 'M' | 'Q' | 'H';
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

// The library turns text into bytes one character at a time; make it UTF-8 so accents, scripts and emoji scan back correctly.
qrcode.stringToBytes = (s: string) => Array.from(new TextEncoder().encode(s));

/**
 * Input above this many UTF-16 units is refused without trying, to keep the page quick. It is not the real capacity: that depends on the
 * error-correction level and on how many bytes the text needs (version 40, byte mode holds 2,953 / 2,331 / 1,663 / 1,273 bytes at L / M / Q / H,
 * and accents, other scripts and emoji take 2 to 4 bytes per character). The library throws when the data does not fit, and that is handled.
 */
export const MAX_QR_CHARS = 5000;

/** The text is encoded exactly as typed, trimmed. Null when empty. */
export function urlPayload(input: string): string | null {
  const t = input.trim();
  return t === '' ? null : t;
}

/** Escapes the characters that are special inside a WIFI: payload. */
export function escapeWifi(s: string): string {
  return s.replace(/([\\;,:"])/g, '\\$1');
}

export interface WifiInput { ssid: string; password: string; security: WifiSecurity; hidden: boolean }

/** The widely supported WIFI:T:<type>;S:<name>;P:<password>;H:true;; format that phone cameras offer to join. Null without a network name. */
export function wifiPayload(w: WifiInput): string | null {
  const ssid = w.ssid; // as typed: a network name may legitimately start or end with a space
  if (ssid.trim() === '') return null;
  const parts = [`T:${w.security}`, `S:${escapeWifi(ssid)}`];
  if (w.security !== 'nopass') parts.push(`P:${escapeWifi(w.password)}`);
  if (w.hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}

/** Escapes the characters that are special inside a vCard 3.0 value (RFC 2426): backslash, comma, semicolon and line breaks. */
export function escapeVcard(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
}

export interface VcardInput { first: string; last: string; org: string; title: string; phone: string; email: string; url: string; address: string }

/** A vCard 3.0 contact (CRLF lines, as the format requires). Null unless there is a name or an organisation. Fields are written as typed, trimmed. */
export function vcardPayload(v: VcardInput): string | null {
  const first = v.first.trim(), last = v.last.trim(), org = v.org.trim();
  if (!first && !last && !org) return null;
  const fn = [first, last].filter(Boolean).join(' ') || org;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeVcard(last)};${escapeVcard(first)};;;`, `FN:${escapeVcard(fn)}`];
  const add = (key: string, value: string) => { const t = value.trim(); if (t) lines.push(`${key}:${escapeVcard(t)}`); };
  add('ORG', org); add('TITLE', v.title); add('TEL', v.phone); add('EMAIL', v.email); add('URL', v.url);
  const adr = v.address.trim();
  if (adr) lines.push(`ADR;TYPE=WORK:;;${escapeVcard(adr)};;;;`); // the whole address goes in the street part: one free-text box
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

export interface UpiInput { pa: string; pn: string; am: string; tn: string }
export interface UpiResult { payload: string | null; errors: { pa?: string; pn?: string; am?: string } }

/**
 * A UPI payment request in the deep-link form of the NPCI UPI Linking Specification ("UPI Linking Specification", public PDF on npci.org.in; the pa/pn/am/cu/tn parameters are the ones it defines for a pay request; version number not re-checked):
 * upi://pay?pa=<payee address>&pn=<payee name>&am=<amount>&cu=INR&tn=<note>. pa and pn are required, am and tn optional, cu is always INR.
 * Values are percent-encoded. Nothing here checks that the payee exists. All fields empty gives no code and no errors.
 */
export function upiPayload(u: UpiInput): UpiResult {
  const pa = u.pa.trim(), pn = u.pn.trim(), am = u.am.trim(), tn = u.tn.trim();
  const errors: UpiResult['errors'] = {};
  if (!pa && !pn && !am && !tn) return { payload: null, errors };
  if (!/^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(pa)) errors.pa = 'Enter the UPI ID in the form name@bank, for example shop@upi.';
  if (!pn) errors.pn = 'Enter the name of the person or shop being paid.';
  if (am && (!/^\d+(\.\d{1,2})?$/.test(am) || Number(am) <= 0)) errors.am = 'Enter the amount as a number above 0 with at most 2 decimals, without commas, for example 1250.50. Leave it empty to let the payer type it.';
  if (errors.pa || errors.pn || errors.am) return { payload: null, errors };
  const q = [`pa=${encodeURIComponent(pa)}`, `pn=${encodeURIComponent(pn)}`];
  if (am) q.push(`am=${am}`);
  q.push('cu=INR');
  if (tn) q.push(`tn=${encodeURIComponent(tn)}`);
  return { payload: `upi://pay?${q.join('&')}`, errors };
}

/** The module grid (true = dark) for the text at an error-correction level, or null when it is empty or too long for a QR code. */
export function buildMatrix(text: string, ecl: Ecl): boolean[][] | null {
  if (text === '' || text.length > MAX_QR_CHARS) return null;
  try {
    const qr = qrcode(0, ecl); // 0 = smallest version that fits
    qr.addData(text, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
  } catch {
    return null; // the library throws when the data does not fit
  }
}

/** Scalable SVG, black modules on a white background with a quiet zone of `margin` modules on every side. */
export function toSvg(matrix: boolean[][], margin = 4): string {
  const n = matrix.length, size = n + margin * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!matrix[r][c]) { c++; continue; }
      let end = c;
      while (end < n && matrix[r][end]) end++;
      d += `M${c + margin} ${r + margin}h${end - c}v1h-${end - c}z`; // one rectangle per horizontal run keeps the file small
      c = end;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 10}" height="${size * 10}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${d}" fill="#000000"/></svg>`;
}

/** RGBA pixels, `cell` pixels per module, with a quiet zone of `margin` modules. Used for the PNG and for scanning in tests. */
export function toPixels(matrix: boolean[][], cell: number, margin = 4): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const n = matrix.length, side = (n + margin * 2) * cell;
  const data = new Uint8ClampedArray(new ArrayBuffer(side * side * 4)).fill(255);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!matrix[r][c]) continue;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const i = (((r + margin) * cell + y) * side + (c + margin) * cell + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
    }
  }
  return { width: side, height: side, data };
}
