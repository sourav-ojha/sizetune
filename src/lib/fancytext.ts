// Fancy text, emoji letters, username ideas and bio lines (FEATURE-067). Pure and deterministic: nothing here touches the network.

export const MAX_INPUT = 5000;

export interface StyleDef { id: string; label: string; /** Reads badly aloud or may show as boxes: the page marks it. */ weak: boolean }

const MARK_STRIKE = '̶';
const MARK_UNDERLINE = '̲';

type Range = { upper?: number; lower?: number; digit?: number; holes?: Record<string, number> };

/** Offset tables over the Mathematical Alphanumeric Symbols block. `holes` are letters that block leaves out; they live in Letterlike Symbols. */
const MATH: Record<string, Range> = {
  bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
  italic: { upper: 0x1d434, lower: 0x1d44e, holes: { h: 0x210e } },
  'bold-italic': { upper: 0x1d468, lower: 0x1d482 },
  script: { upper: 0x1d49c, lower: 0x1d4b6, holes: { B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134 } },
  'bold-script': { upper: 0x1d4d0, lower: 0x1d4ea },
  fraktur: { upper: 0x1d504, lower: 0x1d51e, holes: { C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128 } },
  'double-struck': { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8, holes: { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 } },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
  'sans-bold': { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec },
  circled: { upper: 0x24b6, lower: 0x24d0 },
  squared: { upper: 0x1f130 },
};

const SMALL_CAPS = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ';

const FLIP: Record<string, string> = {};
{
  const pairs: Array<[string, string]> = [
    ['abcdefghijklmnopqrstuvwxyz', 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', '∀ᗺƆᗡƎℲ⅁HIſ⋊⅂WNOԀΌᴚS⊥∩ΛMX⅄Z'],
    ['0123456789', '0ƖᄅƐㄣϛ9ㄥ86'],
    ['!?.,\'"()[]{}<>&_', '¡¿˙\',„)(][}{><⅋‾'],
  ];
  for (const [from, to] of pairs) { const t = [...to]; [...from].forEach((c, i) => { FLIP[c] = t[i] ?? c; }); }
}

export const STYLES: StyleDef[] = [
  { id: 'bold', label: 'Bold', weak: false },
  { id: 'italic', label: 'Italic', weak: false },
  { id: 'bold-italic', label: 'Bold italic', weak: false },
  { id: 'script', label: 'Script', weak: false },
  { id: 'bold-script', label: 'Bold script', weak: false },
  { id: 'fraktur', label: 'Gothic (fraktur)', weak: false },
  { id: 'double-struck', label: 'Double-struck', weak: false },
  { id: 'monospace', label: 'Monospace', weak: false },
  { id: 'sans-bold', label: 'Sans bold', weak: false },
  { id: 'circled', label: 'Circled', weak: true },
  { id: 'squared', label: 'Squared', weak: true },
  { id: 'small-caps', label: 'Small caps', weak: true },
  { id: 'upside-down', label: 'Upside down', weak: true },
  { id: 'strikethrough', label: 'Strikethrough', weak: true },
  { id: 'underline', label: 'Underline', weak: true },
];

const graphemes = (s: string): string[] => {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(x: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment);
  return s.match(/\P{M}\p{M}*/gu) ?? [];
};

function mapMath(text: string, r: Range, id: string): string {
  let out = '';
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    let o = ch;
    if (r.holes?.[ch]) o = String.fromCodePoint(r.holes[ch]);
    else if (c >= 65 && c <= 90 && r.upper !== undefined) o = String.fromCodePoint(r.upper + c - 65);
    else if (c >= 97 && c <= 122 && (r.lower !== undefined || id === 'squared')) o = String.fromCodePoint((r.lower ?? r.upper!) + c - 97);
    else if (c >= 48 && c <= 57) {
      if (r.digit !== undefined) o = String.fromCodePoint(r.digit + c - 48);
      else if (id === 'circled') o = String.fromCodePoint(c === 48 ? 0x24ea : 0x2460 + c - 49);
    }
    out += o;
  }
  return out;
}

/** Styles `text`. Anything with no mapping passes through unchanged, so no character is ever dropped. */
export function applyStyle(text: string, id: string): string {
  if (id === 'small-caps') return [...text].map((ch) => (ch >= 'a' && ch <= 'z' ? [...SMALL_CAPS][ch.charCodeAt(0) - 97] : ch)).join('');
  if (id === 'upside-down') return graphemes(text).reverse().map((g) => [...g].map((ch) => FLIP[ch] ?? ch).join('')).join('');
  if (id === 'strikethrough' || id === 'underline') {
    const mark = id === 'strikethrough' ? MARK_STRIKE : MARK_UNDERLINE;
    return graphemes(text).map((g) => (/^[\r\n]+$/.test(g) ? g : g + mark)).join('');
  }
  const r = MATH[id];
  return r ? mapMath(text, r, id) : text;
}

/** Caps the input at MAX_INPUT code points so the page stays quick on a phone. */
export function clampInput(text: string): { text: string; cut: boolean } {
  const cs = [...text];
  return cs.length > MAX_INPUT ? { text: cs.slice(0, MAX_INPUT).join(''), cut: true } : { text, cut: false };
}

export type EmojiKind = 'regional' | 'squared' | 'circled';

/** A to Z become regional indicators, negative-squared or circled letters; digits become keycaps. A zero-width non-joiner keeps neighbouring regional indicators from merging into a flag. */
export function emojiLetters(text: string, kind: EmojiKind): string {
  let out = '';
  let prevRegional = false;
  for (const ch of text) {
    const i = /^[A-Za-z]$/.test(ch) ? ch.toUpperCase().charCodeAt(0) - 65 : -1;
    if (i >= 0 && kind === 'regional') { out += (prevRegional ? '‌' : '') + String.fromCodePoint(0x1f1e6 + i); prevRegional = true; continue; }
    prevRegional = false;
    if (i >= 0) out += String.fromCodePoint((kind === 'squared' ? 0x1f170 : 0x24b6) + i);
    else if (ch >= '0' && ch <= '9') out += `${ch}️⃣`;
    else out += ch;
  }
  return out;
}

const PREFIXES = ['the', 'its', 'real', 'just', 'hey', 'hello'];
const SUFFIXES = ['hq', 'daily', 'studio', 'lab', 'hub', 'zone', 'club', 'co', 'world'];
const NUMBERS = ['01', '7', '24', '99', '360'];
export const USERNAME_CAP_RANGE = { min: 6, max: 30, default: 20 };
const MAX_KEYWORDS = 5;

const cleanKeyword = (w: string) => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);

/** Fixed word lists, separators and numbers around the keywords. Same input, same list in the same order. These are ideas: nothing checks whether a name is free. */
export function usernameIdeas(keywords: string, cap: number): string[] {
  const ks = [...new Set(keywords.split(/[\s,;]+/).map(cleanKeyword).filter(Boolean))].slice(0, MAX_KEYWORDS);
  if (!ks.length) return [];
  const pairs: Array<[string, string]> = ks.flatMap((a) => ks.filter((b) => b !== a).map((b): [string, string] => [a, b]));
  const groups: string[][] = [
    pairs.flatMap(([a, b]) => ['', '_', '.'].map((s) => a + s + b)),
    ks.flatMap((k) => PREFIXES.map((p) => p + k)),
    ks.flatMap((k) => SUFFIXES.map((s) => `${k}${s}`)),
    ks.flatMap((k) => NUMBERS.map((n) => k + n)),
    ks.flatMap((k) => ['the_', 'its_'].map((p) => p + k)),
    ks.flatMap((k) => SUFFIXES.slice(0, 5).map((s) => `${k}_${s}`)),
    pairs.flatMap(([a, b]) => [`${a}${b}${NUMBERS[0]}`, `${a}_${b}_${SUFFIXES[0]}`]),
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (let i = 0; result.length < 20; i++) {
    let any = false;
    for (const g of groups) {
      if (i >= g.length) continue;
      any = true;
      const u = g[i];
      if (u.length >= 3 && u.length <= cap && !seen.has(u)) { seen.add(u); result.push(u); if (result.length === 20) break; }
    }
    if (!any) break;
  }
  return result;
}

export interface BioFields { name: string; work: string; interest: string; place: string }
const BIO_TEMPLATES = [
  '{name} | {work} | {place}',
  '{work} based in {place}. Into {interest}.',
  '{name} · {work}',
  '{work} · {interest}',
  'Loves {interest}. {work} from {place}.',
  '{place} · {work} · {interest}',
  'Hi, I am {name}. {work}.',
  '{name} · {interest} · {place}',
];

/** Template lines filled with the user's own words. A template that needs a word the user left empty is skipped. */
export function bioLines(f: BioFields): string[] {
  const v: Record<string, string> = { name: f.name.trim(), work: f.work.trim(), interest: f.interest.trim(), place: f.place.trim() };
  return BIO_TEMPLATES.filter((t) => [...t.matchAll(/\{(\w+)\}/g)].every((m) => v[m[1]])).map((t) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k]));
}

/** Common bio limits. Platforms change them, so the page says to check the current figure. */
export const BIO_LIMITS: Array<{ id: string; label: string; limit: number }> = [
  { id: 'instagram', label: 'Instagram bio', limit: 150 },
  { id: 'x', label: 'X bio', limit: 160 },
  { id: 'tiktok', label: 'TikTok bio', limit: 80 },
  { id: 'whatsapp', label: 'WhatsApp About', limit: 139 },
  { id: 'linkedin', label: 'LinkedIn headline', limit: 220 },
];

/** Counts code points, so an emoji is one character. */
export function bioCount(text: string, limit: number): { count: number; over: number; remaining: number } {
  const count = [...text].length;
  return { count, over: Math.max(0, count - limit), remaining: Math.max(0, limit - count) };
}
