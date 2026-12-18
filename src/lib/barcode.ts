// Barcode encoding and drawing (FEATURE-066): Code 128 (subsets B and C) and EAN-13, written here so no library is needed.
// Pure functions: no network, no storage. A barcode is a row of modules (true = dark bar), one entry per narrowest-bar width.

export type BarcodeFormat = 'code128' | 'ean13';
export type BarcodeResult = { ok: true; modules: boolean[]; text: string } | { ok: false; error: string };

/** Code 128 symbols 0-105 and the stop symbol (106): alternating bar and space widths in modules, starting with a bar. */
export const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
/** Longest Code 128 value accepted: past this the barcode is too wide to print or to draw. */
export const MAX_CODE128_CHARS = 60;
const START_B = 104, START_C = 105, STOP = 106;

const widthsToModules = (pattern: string): boolean[] => [...pattern].flatMap((w, i) => Array<boolean>(Number(w)).fill(i % 2 === 0));

function code128(value: string): BarcodeResult {
  if (value === '') return { ok: false, error: 'Enter the value to encode.' };
  if (value.length > MAX_CODE128_CHARS) return { ok: false, error: `Code 128 is limited to ${MAX_CODE128_CHARS} characters here so the barcode stays readable and printable, and this has ${value.length}.` };
  const codes: number[] = [];
  if (/^\d+$/.test(value) && value.length % 2 === 0) {
    codes.push(START_C);
    for (let i = 0; i < value.length; i += 2) codes.push(Number(value.slice(i, i + 2)));
  } else {
    codes.push(START_B);
    for (const ch of value) {
      const c = ch.codePointAt(0)!;
      if (c < 32 || c > 126) return { ok: false, error: `Code 128 here holds letters, digits and the usual punctuation (plain ASCII). "${ch}" cannot be encoded.` };
      codes.push(c - 32);
    }
  }
  const check = codes.reduce((sum, c, i) => sum + (i === 0 ? c : c * i), 0) % 103;
  codes.push(check, STOP);
  return { ok: true, modules: codes.flatMap((c) => widthsToModules(CODE128_PATTERNS[c])), text: value }; // the 7-element stop symbol already ends with the closing bar
}

const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_R = EAN_L.map((p) => [...p].map((b) => (b === '0' ? '1' : '0')).join(''));
const EAN_G = EAN_R.map((p) => [...p].reverse().join(''));
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** The EAN-13 check digit of the first 12 digits: odd positions count once, even positions three times. */
export function ean13CheckDigit(first12: string): number {
  const sum = [...first12].reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

function ean13(value: string): BarcodeResult {
  if (!/^\d+$/.test(value)) return { ok: false, error: 'EAN-13 holds digits only.' };
  if (value.length !== 12 && value.length !== 13) return { ok: false, error: `EAN-13 needs 12 digits (the check digit is added for you) or all 13, and this has ${value.length}.` };
  const right = ean13CheckDigit(value.slice(0, 12));
  if (value.length === 13 && Number(value[12]) !== right) return { ok: false, error: `The check digit is wrong: the last digit of ${value.slice(0, 12)} should be ${right}.` };
  const text = value.slice(0, 12) + right;
  const parity = EAN_PARITY[Number(text[0])];
  let bits = '101';
  for (let i = 0; i < 6; i++) bits += (parity[i] === 'L' ? EAN_L : EAN_G)[Number(text[i + 1])];
  bits += '01010';
  for (let i = 7; i < 13; i++) bits += EAN_R[Number(text[i])];
  bits += '101';
  return { ok: true, modules: [...bits].map((b) => b === '1'), text };
}

/** Encodes a value, or explains why it cannot be encoded in that format. The value is used as typed (the caller trims it). */
export function encodeBarcode(format: BarcodeFormat, value: string): BarcodeResult {
  return format === 'ean13' ? ean13(value) : code128(value);
}

const QUIET = 11, BAR_H = 80, TEXT_H = 22;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The scalable picture: black bars on white with an 11-module quiet zone, and the value written underneath. No external references. */
export function barcodeSvg(modules: boolean[], text: string, unit = 3): string {
  const w = modules.length + QUIET * 2, h = BAR_H + TEXT_H;
  let d = '';
  for (let i = 0; i < modules.length;) {
    if (!modules[i]) { i++; continue; }
    let end = i;
    while (end < modules.length && modules[end]) end++;
    d += `M${i + QUIET} 0h${end - i}v${BAR_H}h-${end - i}z`;
    i = end;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * unit}" height="${h * unit}" shape-rendering="crispEdges"><rect width="${w}" height="${h}" fill="#ffffff"/><path d="${d}" fill="#000000"/><text x="${w / 2}" y="${BAR_H + 16}" font-family="monospace" font-size="14" text-anchor="middle" fill="#000000">${esc(text)}</text></svg>`;
}

/** Draws the same picture on a canvas, `unit` pixels per module. */
export function drawBarcode(cv: HTMLCanvasElement, modules: boolean[], text: string, unit = 3): void {
  const w = modules.length + QUIET * 2, h = BAR_H + TEXT_H;
  cv.width = w * unit; cv.height = h * unit;
  const c = cv.getContext('2d');
  if (!c) return;
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#000000';
  modules.forEach((on, i) => { if (on) c.fillRect((i + QUIET) * unit, 0, unit, BAR_H * unit); });
  c.font = `${14 * unit}px monospace`; c.textAlign = 'center';
  c.fillText(text, cv.width / 2, (BAR_H + 16) * unit);
}
