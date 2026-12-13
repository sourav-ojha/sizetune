// Line and text utilities for the text workbench (FEATURE-065): remove duplicates, sort, diff, find and replace,
// repeat, reverse, slug and reading time. Pure functions: no network, no storage.

type SegmenterCtor = new (locale?: string, o?: { granularity: 'grapheme' }) => { segment(s: string): Iterable<{ segment: string }> };
const Seg: SegmenterCtor | undefined = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;

/** Splits on CRLF, CR or LF. One trailing line break does not make a phantom empty line; empty text has no lines. */
export function splitLines(text: string): string[] {
  if (text === '') return [];
  const lines = text.split(/\r\n|\r|\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

// ---- Remove duplicate lines -------------------------------------------------------------------

export interface DedupeOptions { caseSensitive: boolean; trim: boolean; ignoreEmpty: boolean }

/** Keeps the first occurrence of each line, in the original order. `removed` counts dropped duplicates (and dropped empty lines). */
export function dedupeLines(text: string, o: DedupeOptions): { text: string; removed: number } {
  const lines = splitLines(text);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of lines) {
    const line = o.trim ? raw.trim() : raw;
    if (o.ignoreEmpty && line.trim() === '') continue;
    const key = o.caseSensitive ? line : line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return { text: out.join('\n'), removed: lines.length - out.length };
}

// ---- Sort lines -------------------------------------------------------------------------------

export type SortMode = 'az' | 'za' | 'numeric' | 'length' | 'reverse';

const collator = new Intl.Collator('en');
const len = (s: string): number => Array.from(s).length;

/** Sorts lines. Every sort is stable; numeric puts lines that are not numbers last, in their original order. */
export function sortLines(text: string, mode: SortMode): string {
  const lines = splitLines(text);
  switch (mode) {
    case 'az': lines.sort(collator.compare); break;
    case 'za': lines.sort((a, b) => collator.compare(b, a)); break;
    case 'length': {
      const keyed = lines.map((l) => [len(l), l] as const);
      keyed.sort((a, b) => a[0] - b[0]);
      return keyed.map((k) => k[1]).join('\n');
    }
    case 'numeric': {
      const keyed = lines.map((l) => [l.trim() === '' ? NaN : Number(l.trim().replace(/,/g, '')), l] as const);
      keyed.sort((a, b) => (Number.isNaN(a[0]) ? 1 : 0) - (Number.isNaN(b[0]) ? 1 : 0) || (Number.isNaN(a[0]) ? 0 : a[0] - b[0]));
      return keyed.map((k) => k[1]).join('\n');
    }
    case 'reverse': lines.reverse(); break;
  }
  return lines.join('\n');
}

// ---- Text diff --------------------------------------------------------------------------------

export interface DiffOp { type: 'same' | 'add' | 'remove'; line: string }
/** Largest table of lines compared once the shared start and end are set aside (cells), and largest text per side (characters). */
export const DIFF_MAX_CELLS = 4_000_000;
export const DIFF_MAX_CHARS = 500_000;

/** Line-level diff (longest common subsequence). `tooLarge` is true, with no ops, when the input is over the documented cap. */
export function diffLines(before: string, after: string): { ops: DiffOp[]; tooLarge: boolean } {
  if (before.length > DIFF_MAX_CHARS || after.length > DIFF_MAX_CHARS) return { ops: [], tooLarge: true };
  const a = splitLines(before), b = splitLines(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const n = endA - start, m = endB - start;
  if ((n + 1) * (m + 1) > DIFF_MAX_CELLS) return { ops: [], tooLarge: true };

  // lcs[i][j] = length of the common subsequence of a[start+i..] and b[start+j..]
  const w = m + 1;
  const lcs = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i * w + j] = a[start + i] === b[start + j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
    }
  }
  const ops: DiffOp[] = a.slice(0, start).map((line) => ({ type: 'same', line }));
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[start + i] === b[start + j]) { ops.push({ type: 'same', line: a[start + i] }); i++; j++; }
    else if (i < n && (j >= m || lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) { ops.push({ type: 'remove', line: a[start + i] }); i++; }
    else { ops.push({ type: 'add', line: b[start + j] }); j++; }
  }
  for (let k = endA; k < a.length; k++) ops.push({ type: 'same', line: a[k] });
  return { ops, tooLarge: false };
}

// ---- Find and replace -------------------------------------------------------------------------

export interface ReplaceOptions { caseSensitive: boolean; wholeWord: boolean; regex: boolean }
export interface ReplaceResult { text: string; count: number; error: string | null }
/** Regular-expression mode is refused above this input length so a slow pattern cannot hold the tab for long. */
export const REGEX_INPUT_MAX = 20_000;
export const REGEX_PATTERN_MAX = 200;

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&');
/** A group that is itself repeated and contains a repeat, such as (a+)+, is the classic catastrophic-backtracking shape. */
const NESTED_REPEAT = /\((?:[^()\\]|\\.)*[+*}](?:[^()\\]|\\.)*\)\s*[+*{]/;

/** Replaces every match. Plain mode inserts the replacement literally; regex mode follows JavaScript ($1, $&). Never throws. */
export function findReplace(text: string, find: string, replacement: string, o: ReplaceOptions): ReplaceResult {
  const unchanged = (error: string): ReplaceResult => ({ text, count: 0, error });
  if (find === '') return unchanged('Enter text to find.');
  if (o.regex) {
    if (text.length > REGEX_INPUT_MAX) return unchanged(`Text is too long for a regular expression (limit ${REGEX_INPUT_MAX.toLocaleString('en-US')} characters).`);
    if (find.length > REGEX_PATTERN_MAX || NESTED_REPEAT.test(find)) return unchanged('That pattern is not valid');
  }
  const body = o.regex ? find : escapeRe(find);
  const source = o.wholeWord ? `(?<![\\p{L}\\p{N}_])(?:${body})(?![\\p{L}\\p{N}_])` : body;
  let re: RegExp;
  try { re = new RegExp(source, `g${o.caseSensitive ? '' : 'i'}u`); } catch { return unchanged('That pattern is not valid'); }
  if (o.regex) return { text: text.replace(re, replacement), count: Array.from(text.matchAll(re)).length, error: null };
  let count = 0;
  const out = text.replace(re, () => { count++; return replacement; });
  return { text: out, count, error: null };
}

// ---- Repeater ---------------------------------------------------------------------------------

export type Separator = 'none' | 'space' | 'newline';
export const REPEAT_MAX_COUNT = 1000;
export const REPEAT_MAX_CHARS = 200_000;
const SEP: Record<Separator, string> = { none: '', space: ' ', newline: '\n' };

/** Repeats text N times. N and the output size are capped; `capped` is true when fewer copies than asked for were made. */
export function repeatText(text: string, n: number, sep: Separator): { text: string; used: number; capped: boolean } {
  const want = Math.floor(n);
  if (text === '' || !Number.isFinite(want) || want < 1) return { text: '', used: 0, capped: false };
  const s = SEP[sep];
  const bySize = Math.max(1, Math.floor((REPEAT_MAX_CHARS + s.length) / (text.length + s.length)));
  const used = Math.min(want, REPEAT_MAX_COUNT, bySize);
  return { text: Array(used).fill(text).join(s).slice(0, REPEAT_MAX_CHARS), used, capped: used < want };
}

// ---- Reverse ----------------------------------------------------------------------------------

export type ReverseMode = 'chars' | 'words' | 'lines';

function graphemes(text: string): string[] {
  return Seg ? Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment) : Array.from(text);
}

/** Reverses by user-perceived character (emoji and accents stay whole), by word order within each line, or by line order. */
export function reverseText(text: string, mode: ReverseMode): string {
  switch (mode) {
    case 'chars': return splitLines(text).map((l) => graphemes(l).reverse().join('')).join('\n');
    case 'words': return splitLines(text).map((l) => l.split(/\s+/).filter(Boolean).reverse().join(' ')).join('\n');
    case 'lines': return splitLines(text).reverse().join('\n');
  }
}

// ---- Slug -------------------------------------------------------------------------------------

const FOLD: Record<string, string> = { 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'đ': 'd', 'ł': 'l', 'þ': 'th' };

/** URL slug: lower case, accents removed, runs of anything but a-z and 0-9 become one hyphen, no hyphen at either end. */
export function slugify(text: string): string {
  return text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase()
    .replace(/[ßæœøđłþ]/g, (c) => FOLD[c])
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// ---- Reading time -----------------------------------------------------------------------------

export const WPM_SILENT = 200;
export const WPM_ALOUD = 130;

/** Whole minutes (rounded up) to read `words` at `wpm`; 0 for no words. The rate is returned so the page can state it. */
export function readingTime(words: number, wpm: number): { minutes: number; wpm: number } {
  return { minutes: words > 0 ? Math.ceil(words / wpm) : 0, wpm };
}
