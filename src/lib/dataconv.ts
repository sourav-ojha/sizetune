// CSV, JSON, XML and YAML converters (FEATURE-068). Every conversion goes through one JavaScript value:
// parse the From format to a value, then write the To format. Nothing is sent anywhere. papaparse (MIT) and yaml (ISC)
// are loaded with import() so they only reach the page that converts; the XML reader is written here because it must
// never resolve entities or external files.

export type Format = 'csv' | 'json' | 'xml' | 'yaml';
export const FORMATS: Array<{ id: Format; label: string; ext: string; mime: string }> = [
  { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv' },
  { id: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { id: 'xml', label: 'XML', ext: 'xml', mime: 'application/xml' },
  { id: 'yaml', label: 'YAML', ext: 'yaml', mime: 'application/yaml' },
];
export const formatInfo = (id: Format) => FORMATS.find((f) => f.id === id)!;

/** Largest input (in characters) the page accepts. */
export const MAX_CHARS = 5_000_000;
export const MAX_MB_LABEL = '5 MB';

export interface ConvertOptions {
  /** CSV: the first row holds the column names. */
  header: boolean;
  /** CSV to anything: turn numbers and true or false into real numbers and booleans. */
  typed: boolean;
}
export const DEFAULT_OPTIONS: ConvertOptions = { header: true, typed: false };

export type ConvertResult = { ok: true; output: string; notes: string[] } | { ok: false; error: string; output: '' };

class ConvError extends Error {}
class LoadError extends Error {}
const fail = (msg: string): never => { throw new ConvError(msg); };
const plain = <T,>(): Record<string, T> => Object.create(null);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 1-based line and column of an index in the text. */
export function lineCol(text: string, index: number): { line: number; col: number } {
  let line = 1; let last = -1;
  for (let i = text.indexOf('\n'); i !== -1 && i < index; i = text.indexOf('\n', i + 1)) { line++; last = i; }
  return { line, col: index - last };
}
const where = (text: string, index: number) => { const p = lineCol(text, index); return `line ${p.line}, column ${p.col}`; };

/* ------------------------------------------------------------------ JSON */

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch (e) {
    const msg = (e instanceof Error ? e.message : 'unreadable').replace(/^JSON\.parse: /, '');
    return fail(`This is not valid JSON: ${msg}`);
  }
}

/* ------------------------------------------------------------------ CSV */

const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;
function typedCell(s: string): string | number | boolean {
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (NUMBER.test(s)) { const n = Number(s); if (Number.isFinite(n) && (!/^-?\d+$/.test(s) || Number.isSafeInteger(n))) return n; }
  return s;
}

async function loadPapa() {
  const m = await import('papaparse').catch(() => { throw new LoadError(); });
  return (m as unknown as { default?: typeof import('papaparse') }).default ?? m;
}

async function parseCsv(text: string, o: ConvertOptions, notes: string[]): Promise<unknown> {
  const Papa = await loadPapa();
  const src = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const res = Papa.parse<string[]>(src, { delimiter: '', newline: '\n', skipEmptyLines: true });
  const bad = res.errors.find((e) => e.type === 'Quotes');
  if (bad) fail(`This is not valid CSV: ${bad.message} (record ${(bad.row ?? 0) + 1}).`);
  const rows = res.data;
  const cell = (s: string) => (o.typed ? typedCell(s) : s);
  if (!o.header) return rows.map((r) => r.map(cell));
  if (rows.length === 0) return [];
  const used = new Set<string>();
  const names = rows[0].map((raw, i) => {
    const base = raw.trim() === '' ? `column_${i + 1}` : raw;
    if (!used.has(base)) { used.add(base); return base; }
    let n = 2;
    while (used.has(`${base}_${n}`)) n++;
    const renamed = `${base}_${n}`;
    used.add(renamed);
    notes.push(`Repeated column name "${base}" was renamed "${renamed}".`);
    return renamed;
  });
  if (rows[0].some((raw) => raw.trim() === '')) notes.push('A blank column name was replaced with column_N.');
  return rows.slice(1).map((r, ri) => {
    if (r.length > names.length) fail(`This is not valid CSV: record ${ri + 2} has ${r.length} values but the header names ${names.length} columns.`);
    const obj = plain<unknown>();
    names.forEach((n, i) => { obj[n] = i < r.length ? cell(r[i]) : ''; });
    return obj;
  });
}

/** Flattens nested values to dot keys: {a:{b:1}} gives a.b, and arrays use the index (tags.0). */
export function flattenValue(v: unknown, prefix = '', out: Record<string, string> = plain<string>()): Record<string, string> {
  if (Array.isArray(v) || isObj(v)) {
    const entries: Array<[string, unknown]> = Array.isArray(v) ? v.map((x, i) => [String(i), x]) : Object.entries(v);
    if (entries.length === 0 && prefix) out[prefix] = '';
    for (const [k, x] of entries) flattenValue(x, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix || 'value'] = v === null || v === undefined ? '' : String(v);
  }
  return out;
}

async function writeCsv(value: unknown): Promise<string> {
  const items = Array.isArray(value) ? value : [value];
  if (items.length === 0) return '';
  const Papa = await loadPapa();
  const unparse = (data: string[][]) => Papa.unparse(data, { newline: '\n' });
  if (items.every(Array.isArray)) {
    return unparse((items as unknown[][]).map((r) => r.map((c) => (Array.isArray(c) || isObj(c) ? JSON.stringify(c) : c === null || c === undefined ? '' : String(c)))));
  }
  if (items.some(Array.isArray)) fail('JSON to CSV needs a list of objects or a list of lists, not a mix of both.');
  const flat = items.map((it) => flattenValue(it));
  const fields: string[] = [];
  const known = new Set<string>();
  for (const f of flat) for (const k of Object.keys(f)) if (!known.has(k)) { known.add(k); fields.push(k); }
  return unparse([fields, ...flat.map((f) => fields.map((k) => f[k] ?? ''))]);
}

/* ------------------------------------------------------------------ XML */

interface XNode { name: string; attrs: Array<[string, string]>; text: string[]; children: XNode[] }

const NAME_START = /[\p{L}_:]/u;
const NAME_CHAR = /[\p{L}\p{N}_:.\-·]/u;
const XML_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Reads XML text. DOCTYPE with an internal subset and any entity other than the five built-in ones are refused, so nothing is ever resolved or fetched. */
export function parseXml(text: string): unknown {
  const s = text.replace(/^﻿/, '');
  let i = 0;
  const err = (msg: string, at = i): never => fail(`This is not valid XML: ${msg} (${where(s, at)}).`);
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  const decode = (raw: string, at: number) => raw.replace(/&(#x[0-9a-fA-F]+|#\d+|[^;&\s]*);?/g, (m, ent: string, off: number) => {
    if (!m.endsWith(';')) return err('an ampersand must be written &amp;', at + off);
    if (ent[0] === '#') {
      const cp = ent[1] === 'x' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      if (!(cp > 0 && cp <= 0x10ffff) || (cp >= 0xd800 && cp <= 0xdfff)) return err(`&${ent}; is not a character`, at + off);
      return String.fromCodePoint(cp);
    }
    if (ent in XML_ENTITIES) return XML_ENTITIES[ent];
    return err(`the entity &${ent}; is not supported, only &amp; &lt; &gt; &quot; &apos; and numbers`, at + off);
  });
  const name = () => {
    const at = i;
    if (!NAME_START.test(s[i] ?? '')) err('an element or attribute name was expected');
    while (i < s.length && NAME_CHAR.test(s[i])) i++;
    return s.slice(at, i);
  };
  const skipMisc = (): boolean => {
    if (s.startsWith('<!--', i)) { const e = s.indexOf('-->', i + 4); if (e < 0) err('a comment is never closed'); i = e + 3; return true; }
    if (s.startsWith('<?', i)) { const e = s.indexOf('?>', i + 2); if (e < 0) err('a processing instruction is never closed'); i = e + 2; return true; }
    return false;
  };
  const element = (): XNode => {
    i++; // <
    const node: XNode = { name: name(), attrs: [], text: [], children: [] };
    for (;;) {
      const before = i; ws();
      if (s.startsWith('/>', i)) { i += 2; return node; }
      if (s[i] === '>') { i++; break; }
      if (i >= s.length) err(`the tag <${node.name}> is never closed`);
      if (i === before) err('a space is needed between attributes');
      const an = name(); ws();
      if (s[i] !== '=') err(`the attribute ${an} needs a value`);
      i++; ws();
      const q = s[i];
      if (q !== '"' && q !== "'") err(`the value of ${an} must be in quotes`);
      const e = s.indexOf(q, i + 1);
      if (e < 0) err(`the value of ${an} is never closed`);
      const raw = s.slice(i + 1, e);
      if (raw.includes('<')) err(`the value of ${an} cannot contain <`, i + 1 + raw.indexOf('<'));
      if (node.attrs.some(([k]) => k === an)) err(`the attribute ${an} appears twice`);
      node.attrs.push([an, decode(raw, i + 1)]);
      i = e + 1;
    }
    for (;;) {
      if (i >= s.length) err(`the tag <${node.name}> is never closed`);
      if (s[i] !== '<') {
        const e = s.indexOf('<', i);
        const end = e < 0 ? s.length : e;
        node.text.push(decode(s.slice(i, end), i));
        i = end; continue;
      }
      if (s.startsWith('</', i)) {
        const at = i; i += 2;
        const n = name(); ws();
        if (s[i] !== '>') err('a closing tag must end with >');
        if (n !== node.name) err(`expected </${node.name}> but found </${n}>`, at);
        i++; return node;
      }
      if (s.startsWith('<![CDATA[', i)) {
        const e = s.indexOf(']]>', i);
        if (e < 0) err('a CDATA section is never closed');
        node.text.push(s.slice(i + 9, e)); i = e + 3; continue;
      }
      if (skipMisc()) continue;
      if (s.startsWith('<!', i)) err('this declaration is not supported inside an element');
      node.children.push(element());
    }
  };

  let root: XNode | undefined;
  ws();
  while (i < s.length) {
    if (skipMisc()) { ws(); continue; }
    if (s.startsWith('<!DOCTYPE', i) || s.startsWith('<!doctype', i)) {
      const e = s.indexOf('>', i);
      if (e < 0 || s.slice(i, e).includes('[')) err('DOCTYPE declarations with entities are not supported, so nothing is ever fetched or expanded');
      i = e + 1; ws(); continue;
    }
    if (s[i] === '<' && !root) { root = element(); ws(); continue; }
    err(root ? 'there is content after the root element' : 'the document must start with an element');
  }
  if (!root) return err('no element was found', 0);

  const toValue = (n: XNode): unknown => {
    const text = n.text.map((t) => t.trim()).filter(Boolean).join(' ');
    if (n.attrs.length === 0 && n.children.length === 0) return text;
    const obj = plain<unknown>();
    for (const [k, v] of n.attrs) obj[`@${k}`] = v;
    for (const c of n.children) {
      const v = toValue(c);
      if (Object.hasOwn(obj, c.name)) { const cur = obj[c.name]; if (Array.isArray(cur)) cur.push(v); else obj[c.name] = [cur, v]; } else obj[c.name] = v;
    }
    if (text) obj['#text'] = text;
    return obj;
  };
  const doc = plain<unknown>();
  doc[root.name] = toValue(root);
  return doc;
}

const escText = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (v: string) => escText(v).replace(/"/g, '&quot;');
const primText = (v: unknown) => (v === null || v === undefined ? '' : String(v));

/** Writes a value as XML using the shape documented on the page: @name for attributes, #text for text, lists repeat the element. */
export function writeXml(value: unknown, notes: string[]): string {
  const renamed = new Set<string>();
  const safe = (raw: string) => {
    let n = raw.replace(/[^\p{L}\p{N}_.:\-]/gu, '_');
    if (!/^[\p{L}_]/u.test(n)) n = `_${n}`;
    if (n !== raw) renamed.add(`"${raw}" as ${n}`);
    return n;
  };
  const el = (name: string, v: unknown, depth: number): string[] => {
    const pad = '  '.repeat(depth);
    if (Array.isArray(v)) return v.flatMap((x) => el(name, x, depth));
    const tag = safe(name);
    if (v === null || v === undefined) return [`${pad}<${tag}/>`];
    if (!isObj(v)) return [`${pad}<${tag}>${escText(primText(v))}</${tag}>`];
    let attrs = '';
    let text = '';
    const kids: Array<[string, unknown]> = [];
    for (const [k, x] of Object.entries(v)) {
      if (k === '#text') text = primText(x);
      else if (k.startsWith('@')) attrs += ` ${safe(k.slice(1))}="${escAttr(primText(x))}"`;
      else kids.push([k, x]);
    }
    if (kids.length === 0) return [text ? `${pad}<${tag}${attrs}>${escText(text)}</${tag}>` : `${pad}<${tag}${attrs}/>`];
    return [`${pad}<${tag}${attrs}>`, ...kids.flatMap(([k, x]) => el(k, x, depth + 1)), ...(text ? [`${pad}  ${escText(text)}`] : []), `${pad}</${tag}>`];
  };
  const keys = isObj(value) ? Object.keys(value) : [];
  const single = keys.length === 1 && !keys[0].startsWith('@') && keys[0] !== '#text' && !Array.isArray((value as Record<string, unknown>)[keys[0]]);
  const body = single ? el(keys[0], (value as Record<string, unknown>)[keys[0]], 0) : el('root', Array.isArray(value) ? { item: value } : value, 0);
  if (!single) notes.push('The data has no single top-level key, so it was wrapped in a root element.');
  if (renamed.size) notes.push(`Names XML cannot use were renamed: ${[...renamed].slice(0, 5).join(', ')}${renamed.size > 5 ? ', and more' : ''}.`);
  return body.join('\n');
}

/* ------------------------------------------------------------------ YAML */

const NO_DOC = Symbol('no yaml document');
async function parseYaml(text: string): Promise<unknown> {
  const YAML = await import('yaml').catch(() => { throw new LoadError(); });
  const docs = YAML.parseAllDocuments(text, { prettyErrors: false, uniqueKeys: true });
  const list = Array.isArray(docs) ? docs : [docs];
  if (list.length === 0) return NO_DOC;
  if (list.length > 1) fail('This YAML has more than one document (separated by ---). Paste one document at a time.');
  const doc = list[0];
  const e = doc.errors[0];
  if (e) fail(`This is not valid YAML: ${e.message.split('\n')[0]}${e.pos ? ` (${where(text, e.pos[0])})` : ''}.`);
  const w = doc.warnings.find((x) => /tag/i.test(x.message));
  if (w) fail(`This YAML uses a custom or unknown tag, which is not supported: ${w.message.split('\n')[0]}`);
  try { return doc.toJS({ maxAliasCount: 100 }); } catch (x) { return fail(`This is not valid YAML: ${(x as Error).message.split('\n')[0]}`); }
}
async function writeYaml(value: unknown): Promise<string> {
  const YAML = await import('yaml').catch(() => { throw new LoadError(); });
  return YAML.stringify(value, { indent: 2, lineWidth: 0 }).replace(/\n$/, '');
}

/* ------------------------------------------------------------------ public */

/** True when the text holds a NUL, which text formats never do, so it is probably a binary file. */
export const looksBinary = (text: string) => text.includes('\u0000');

/** Converts text from one format to another. Never throws: problems come back as { ok: false, error }. */
export async function convert(input: string, from: Format, to: Format, options: ConvertOptions = DEFAULT_OPTIONS): Promise<ConvertResult> {
  if (input.trim() === '') return { ok: true, output: '', notes: [] };
  if (input.length > MAX_CHARS) return { ok: false, error: `This is larger than ${MAX_MB_LABEL}, which is the most this page converts. Split the data and convert it in parts.`, output: '' };
  if (looksBinary(input)) return { ok: false, error: 'This does not look like a text file, so it was not read.', output: '' };
  const notes: string[] = [];
  try {
    const value = from === 'json' ? parseJson(input) : from === 'csv' ? await parseCsv(input, options, notes) : from === 'xml' ? parseXml(input) : await parseYaml(input);
    if (value === NO_DOC) return { ok: true, output: '', notes };
    let output: string;
    if (to === 'json') output = JSON.stringify(value, null, 2);
    else if (to === 'csv') output = await writeCsv(value);
    else if (to === 'xml') output = writeXml(value, notes);
    else output = await writeYaml(value);
    return { ok: true, output, notes };
  } catch (e) {
    if (e instanceof ConvError) return { ok: false, error: e.message, output: '' };
    if (e instanceof RangeError) return { ok: false, error: 'This is nested too deeply to convert.', output: '' };
    if (e instanceof LoadError) return { ok: false, error: 'Could not load the converter, reload and try again.', output: '' };
    return { ok: false, error: `Could not convert this data: ${e instanceof Error ? e.message : 'unknown problem'}`, output: '' };
  }
}
