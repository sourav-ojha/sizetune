// Code formatters and small developer converters (FEATURE-068): SQL and HTML formatters, JSON / HTML / CSS minifiers,
// URL encode and decode, and px to rem. Hand-written and dependency free. Input is only ever treated as text: nothing is
// rendered, evaluated or sent anywhere.

export type Out = { ok: true; output: string } | { ok: false; error: string };
const good = (output: string): Out => ({ ok: true, output });
const bad = (error: string): Out => ({ ok: false, error });

/** Largest input (in characters) these tools accept. */
export const MAX_CODE_CHARS = 1_000_000;
export const INDENTS: Array<{ id: string; label: string; unit: string }> = [
  { id: '2', label: '2 spaces', unit: '  ' }, { id: '4', label: '4 spaces', unit: '    ' }, { id: 'tab', label: 'Tab', unit: '\t' },
];

/** Deeply nested markup can exhaust the call stack; report that instead of throwing. */
const guarded = (fn: () => Out): Out => { try { return fn(); } catch (e) { if (e instanceof RangeError) return bad('This is nested too deeply to format.'); throw e; } };

const tooBig = (s: string) => (s.length > MAX_CODE_CHARS ? bad('This is larger than 1,000,000 characters, which is the most this page formats. Split it and try again.') : null);

/* ------------------------------------------------------------------ SQL */

type SqlTok = { k: 'word' | 'clause' | 'setop' | 'join' | 'str' | 'id' | 'num' | 'param' | 'op' | 'p' | 'lc' | 'bc'; t: string };

const TOP = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'RETURNING', 'WITH']);
const SETOP = new Set(['UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT']);
const KEYWORDS = new Set([
  ...TOP, ...SETOP, 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'ILIKE', 'BETWEEN', 'EXISTS', 'AS', 'ON', 'USING', 'DISTINCT', 'ALL', 'ANY', 'SOME', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'ASC', 'DESC', 'BY', 'GROUP', 'ORDER', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'NATURAL', 'INTO', 'TRUE', 'FALSE', 'OVER', 'PARTITION', 'CREATE', 'TABLE',
  'DROP', 'ALTER', 'INDEX', 'PRIMARY', 'KEY', 'DEFAULT', 'REFERENCES', 'UNIQUE', 'IF', 'TOP', 'FETCH', 'NEXT', 'ROWS', 'ONLY',
]);
const SPACE_BEFORE_PAREN = new Set([...KEYWORDS].filter((w) => w !== 'IF'));
const JOIN_WORDS = new Set(['NATURAL', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'CROSS', 'OUTER']);

function sqlTokens(src: string): SqlTok[] | string {
  const out: SqlTok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const at = (re: RegExp) => { re.lastIndex = i; return re.exec(src); };
    let m: RegExpExecArray | null;
    if (c === '-' && src[i + 1] === '-') { const e = src.indexOf('\n', i); const end = e < 0 ? src.length : e; out.push({ k: 'lc', t: src.slice(i, end).trimEnd() }); i = end; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) return `This SQL has a comment that is never closed (position ${i + 1}).`; out.push({ k: 'bc', t: src.slice(i, e + 2) }); i = e + 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      for (;;) {
        if (j >= src.length) return `This SQL has a string that is never closed (position ${i + 1}).`;
        if (src[j] === c) { if (src[j + 1] === c) { j += 2; continue; } break; }
        if (src[j] === '\\' && c === "'") j++;
        j++;
      }
      out.push({ k: c === "'" ? 'str' : 'id', t: src.slice(i, j + 1) }); i = j + 1; continue;
    }
    if (c === '[') {
      const prev = out[out.length - 1];
      const subscript = prev && ((prev.k === 'word' && !KEYWORDS.has(prev.t.toUpperCase())) || prev.k === 'id' || (prev.k === 'p' && (prev.t === ')' || prev.t === ']')));
      if (!subscript && (m = at(/\[[^\[\]\n]*\]/y))) { out.push({ k: 'id', t: m[0] }); i += m[0].length; continue; }
    }
    if ((m = at(/\d+(\.\d+)?([eE][+-]?\d+)?/y))) { out.push({ k: 'num', t: m[0] }); i += m[0].length; continue; }
    if ((m = at(/[\p{L}_][\p{L}\p{N}_$]*/uy))) { out.push({ k: 'word', t: m[0] }); i += m[0].length; continue; }
    if ((m = at(/([:@$][\p{L}\p{N}_]+|\?)/uy))) { out.push({ k: 'param', t: m[0] }); i += m[0].length; continue; }
    if ((m = at(/(<=|>=|<>|!=|\|\||::|[=<>+\-*/%&|^~!])/y))) { out.push({ k: 'op', t: m[0] }); i += m[0].length; continue; }
    out.push({ k: 'p', t: c }); i++;
  }
  // Join the words of two-word clauses (GROUP BY, LEFT OUTER JOIN, ...) into one token.
  const merged: SqlTok[] = [];
  for (let n = 0; n < out.length; n++) {
    const t = out[n];
    if (t.k !== 'word') { merged.push(t); continue; }
    const up = (x?: SqlTok) => (x && x.k === 'word' ? x.t.toUpperCase() : '');
    const a = up(t); const b = up(out[n + 1]); const c = up(out[n + 2]);
    let len = 1; let kind: SqlTok['k'] = 'word';
    if ((a === 'GROUP' || a === 'ORDER') && b === 'BY') { len = 2; kind = 'clause'; }
    else if ((a === 'INSERT' && b === 'INTO') || (a === 'DELETE' && b === 'FROM')) { len = 2; kind = 'clause'; }
    else if (a === 'UNION' && b === 'ALL') { len = 2; kind = 'setop'; }
    else if (JOIN_WORDS.has(a) && (b === 'JOIN' || (JOIN_WORDS.has(b) && c === 'JOIN'))) { len = b === 'JOIN' ? 2 : 3; kind = 'join'; }
    else if (a === 'JOIN') kind = 'join';
    else if (TOP.has(a)) kind = 'clause';
    else if (SETOP.has(a)) kind = 'setop';
    merged.push({ k: kind, t: out.slice(n, n + len).map((x) => x.t).join(' ') });
    n += len - 1;
  }
  return merged;
}

/** Formats SQL: clauses on their own lines, one indent per level, optional upper-case keywords. Text only; nothing is run. */
export function formatSql(src: string, o: { indent: string; upper: boolean }): Out {
  if (src.trim() === '') return good('');
  const big = tooBig(src); if (big) return big;
  const toks = sqlTokens(src);
  if (typeof toks === 'string') return bad(toks);

  const lines: string[] = [];
  let cur = ''; let curIndent = 0; let started = false;
  let level = 0; let join = false; let caseDepth = 0; let between = false;
  let pending: number | null = null; let blank = false; let attach = false; let breakAfter = false;
  const frames: Array<{ sub: boolean; level: number; indent: number; join: boolean }> = [];
  const flush = () => { if (started) lines.push(o.indent.repeat(curIndent) + cur); cur = ''; started = false; };
  const startLine = (ind: number) => { breakAfter = false; flush(); if (blank) { lines.push(''); blank = false; } curIndent = ind; started = true; cur = ''; attach = false; };
  const put = (text: string, space = true) => {
    if (pending !== null) { startLine(pending); pending = null; } else if (breakAfter) { startLine(curIndent); } else if (blank) startLine(0); else if (!started) startLine(level);
    breakAfter = false;
    const glue = (cur.endsWith('-') && text.startsWith('-')) || (cur.endsWith('/') && text.startsWith('*'));
    cur += (cur !== '' && ((space && !attach) || glue) ? ' ' : '') + text; attach = false;
  };
  const word = (t: string) => (o.upper && KEYWORDS.has(t.toUpperCase()) ? t.toUpperCase() : t);

  for (let n = 0; n < toks.length; n++) {
    const t = toks[n]; const prev = toks[n - 1]; const next = toks[n + 1];
    const up = t.t.toUpperCase();
    switch (t.k) {
      case 'clause': {
        const text = o.upper ? up : t.t.replace(/\s+/g, ' ');
        startLine(level); pending = null; breakAfter = false; join = false; between = false;
        put(text); pending = level + 1; break;
      }
      case 'setop': startLine(level); put(o.upper ? up : t.t.replace(/\s+/g, ' ')); join = false; pending = null; break;
      case 'join': startLine(level + 1); pending = null; join = true; put(o.upper ? up : t.t.replace(/\s+/g, ' ')); break;
      case 'lc': put(t.t); breakAfter = true; break;
      case 'bc': put(t.t); break;
      case 'p':
        if (t.t === ',') {
          put(',', false);
          if (frames.length === 0 || frames[frames.length - 1].sub) { if (!caseDepth) pending = level + 1; }
        } else if (t.t === ';') { put(';', false); level = 0; join = false; frames.length = 0; caseDepth = 0; blank = n < toks.length - 1; flush(); }
        else if (t.t === '(') {
          const sub = next?.k === 'clause' && (next.t.toUpperCase() === 'SELECT' || next.t.toUpperCase() === 'WITH');
          const tight = prev?.k === 'word' && !SPACE_BEFORE_PAREN.has(prev.t.toUpperCase());
          put('(', !tight);
          const lineIndent = pending === null ? curIndent : pending;
          frames.push({ sub, level, indent: lineIndent, join });
          if (sub) { level = lineIndent + 1; join = false; pending = null; } else attach = true;
        } else if (t.t === ')') {
          const f = frames.pop();
          if (f?.sub) { startLine(f.indent); put(')'); level = f.level; join = f.join; } else put(')', false);
        } else if (t.t === '.') { put('.', false); attach = true; }
        else if (t.t === '[') { put('[', false); attach = true; }
        else if (t.t === ']') put(']', false);
        else put(t.t);
        break;
      case 'op': {
        const unary = (t.t === '-' || t.t === '+') && (!prev || prev.k === 'op' || (prev.k === 'p' && prev.t !== ')' && prev.t !== '.') || (prev.k === 'word' && KEYWORDS.has(prev.t.toUpperCase())));
        if (t.t === '::') { put('::', false); attach = true; } else if (unary) { put(t.t); attach = true; } else put(t.t);
        break;
      }
      case 'word': {
        if (up === 'CASE') caseDepth++;
        else if (up === 'END' && caseDepth) caseDepth--;
        if (up === 'BETWEEN') between = true;
        if ((up === 'AND' || up === 'OR') && !caseDepth && (frames.length === 0 || frames[frames.length - 1].sub)) {
          if (up === 'AND' && between) between = false;
          else { startLine(join ? level + 2 : level + 1); pending = null; }
        }
        put(word(t.t));
        break;
      }
      default: put(t.t);
    }
  }
  flush();
  return good(lines.join('\n'));
}

/* ------------------------------------------------------------------ HTML */

interface HNode { type: 'el' | 'text' | 'comment' | 'decl' | 'raw' | 'stray'; name: string; open: string; text: string; sc: boolean; closed: boolean; children: HNode[] }

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'big', 'br', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i', 'img', 'input', 'ins', 'kbd', 'label', 'mark', 'q', 's', 'samp', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'time', 'tt', 'u', 'var', 'wbr', 'button', 'select', 'textarea']);
const RAW = new Set(['script', 'style', 'pre', 'textarea']);
const TAG = /<(\/?)([A-Za-z][^\s/<>]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>/y;

const normAttrs = (a: string) => a.replace(/("[^"]*"|'[^']*')|\s+/g, (m, q) => q ?? ' ').trim();
const collapse = (s: string) => s.replace(/\s+/g, ' ');

/** Reads markup as plain text into a tree. Lenient: a stray closing tag is kept, an unclosed tag is left unclosed. */
function htmlTree(src: string): HNode {
  const root: HNode = { type: 'el', name: '', open: '', text: '', sc: false, closed: true, children: [] };
  const stack: HNode[] = [root];
  const openCount = new Map<string, number>();
  const top = () => stack[stack.length - 1];
  const add = (n: Partial<HNode> & { type: HNode['type'] }) => { const node: HNode = { name: '', open: '', text: '', sc: false, closed: true, children: [], ...n }; top().children.push(node); return node; };
  let i = 0;
  while (i < src.length) {
    if (src[i] === '<') {
      if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i + 4); const end = e < 0 ? src.length : e + 3; add({ type: 'comment', text: src.slice(i, end) }); i = end; continue; }
      if (src.startsWith('<!', i) || src.startsWith('<?', i)) { const e = src.indexOf('>', i); const end = e < 0 ? src.length : e + 1; add({ type: 'decl', text: collapse(src.slice(i, end)) }); i = end; continue; }
      TAG.lastIndex = i;
      const m = TAG.exec(src);
      if (m) {
        const name = m[2]; const lower = name.toLowerCase();
        i += m[0].length;
        if (m[1]) {
          let k = stack.length - 1;
          if ((openCount.get(lower) ?? 0) > 0) while (k > 0 && stack[k].name.toLowerCase() !== lower) k--; else k = 0;
          if (k > 0) {
            stack[k].closed = true;
            for (let j = stack.length - 1; j >= k; j--) { const nm = stack[j].name.toLowerCase(); openCount.set(nm, (openCount.get(nm) ?? 1) - 1); }
            stack.length = k;
          } else add({ type: 'stray', name, text: `</${name}>` });
          continue;
        }
        let attrs = m[3]; let sc = false;
        if (/(^|[\s"'])\/\s*$/.test(attrs)) { sc = true; attrs = attrs.replace(/\/\s*$/, '').trimEnd(); }
        const a = normAttrs(attrs);
        const open = `<${name}${a ? ` ${a}` : ''}${sc ? ' /' : ''}>`;
        if (RAW.has(lower) && !sc) {
          const re = new RegExp(`</${lower}\\s*>`, 'gi');
          re.lastIndex = i;
          const found = re.exec(src);
          const end = found ? found.index : src.length;
          add({ type: 'raw', name, open, text: src.slice(i, end), closed: !!found });
          i = found ? end + found[0].length : end; continue;
        }
        const node = add({ type: 'el', name, open, sc, closed: sc || VOID.has(lower) });
        if (!node.closed) { stack.push(node); openCount.set(lower, (openCount.get(lower) ?? 0) + 1); }
        continue;
      }
    }
    const e = src.indexOf('<', i + 1);
    const end = e < 0 ? src.length : e;
    const text = src.slice(i, end);
    const last = top().children[top().children.length - 1];
    if (last?.type === 'text') last.text += text; else add({ type: 'text', text });
    i = end;
  }
  return root;
}

const isInline = (n: HNode): boolean => n.type === 'text' || (n.type === 'raw' && n.name.toLowerCase() === 'textarea') || (n.type === 'el' && INLINE.has(n.name.toLowerCase()) && n.children.every(isInline));
const closeTag = (n: HNode) => (n.closed && !n.sc && !VOID.has(n.name.toLowerCase()) ? `</${n.name}>` : '');
const rawInner = (n: HNode) => `${n.open}${n.text}${n.closed ? `</${n.name}>` : ''}`;
const inlineText = (n: HNode): string => {
  if (n.type === 'text') return collapse(n.text);
  if (n.type === 'raw') return rawInner(n);
  return n.open + n.children.map(inlineText).join('') + closeTag(n);
};

/** Formats HTML as text: child tags on their own indented lines, runs of text and inline tags kept on one line. Nothing is rendered. */
export function formatHtml(src: string, o: { indent: string }): Out {
  if (src.trim() === '') return good('');
  const big = tooBig(src); if (big) return big;
  return guarded(() => good(layoutHtml(htmlTree(src), o.indent)));
}

/** Block elements that hold only text and inline tags are written on one line; others get their children on indented lines. */
function layoutHtml(root: HNode, indent: string): string {
  const lines: string[] = [];
  const walk = (kids: HNode[], depth: number) => {
    let run: HNode[] = [];
    const pad = indent.repeat(depth);
    const flushRun = () => { const t = run.map(inlineText).join('').trim(); if (t) lines.push(pad + t); run = []; };
    for (const n of kids) {
      if (isInline(n)) { run.push(n); continue; }
      flushRun();
      if (n.type === 'comment' || n.type === 'decl' || n.type === 'stray') lines.push(pad + n.text);
      else if (n.type === 'raw') {
        const pre = n.name.toLowerCase() === 'pre';
        const body = n.text.replace(/^[ \t]*\n/, '').replace(/\n[ \t]*$/, '');
        if (pre || !body.includes('\n')) lines.push(pad + rawInner(pre ? n : { ...n, text: body }));
        else { lines.push(pad + n.open, body); if (n.closed) lines.push(`${pad}</${n.name}>`); }
      } else if (n.children.every(isInline)) {
        lines.push(pad + n.open + n.children.map(inlineText).join('').trim() + closeTag(n));
      } else {
        lines.push(pad + n.open);
        walk(n.children, depth + 1);
        const c = closeTag(n);
        if (c) lines.push(pad + c);
      }
    }
    flushRun();
  };
  walk(root.children, 0);
  return lines.join('\n');
}

/* ------------------------------------------------------------------ minifiers */

const jsonError = (e: unknown) => `This is not valid JSON: ${(e instanceof Error ? e.message : 'unreadable').replace(/^JSON\.parse: /, '')}`;

export function minifyJson(src: string): Out {
  if (src.trim() === '') return good('');
  const big = tooBig(src); if (big) return big;
  try { return good(JSON.stringify(JSON.parse(src))); } catch (e) { return bad(jsonError(e)); }
}

/** Drops comments and layout whitespace from HTML. A single space is kept only between text and inline tags. pre, script, style and textarea content is untouched. */
export function minifyHtml(src: string): Out {
  if (src.trim() === '') return good('');
  const big = tooBig(src); if (big) return big;
  type P = { kind: 'text' | 'inline' | 'block' | 'keep'; s: string };
  const parts: P[] = [];
  const walk = (kids: HNode[]) => {
    for (const n of kids) {
      if (n.type === 'text') { const last = parts[parts.length - 1]; if (last?.kind === 'text') last.s += n.text; else parts.push({ kind: 'text', s: n.text }); }
      else if (n.type === 'comment') { if (/^<!--\[if/i.test(n.text)) parts.push({ kind: 'block', s: n.text }); }
      else if (n.type === 'decl' || n.type === 'stray') parts.push({ kind: 'block', s: n.text });
      else if (n.type === 'raw') parts.push({ kind: n.name.toLowerCase() === 'textarea' ? 'inline' : 'block', s: rawInner(n) });
      else {
        const inl = INLINE.has(n.name.toLowerCase());
        parts.push({ kind: inl ? 'inline' : 'block', s: n.open });
        walk(n.children);
        const c = closeTag(n);
        if (c) parts.push({ kind: inl ? 'inline' : 'block', s: c });
      }
    }
  };
  const err = guarded(() => { walk(htmlTree(src).children); return good(''); });
  if (!err.ok) return err;
  let out = '';
  parts.forEach((p, i) => {
    if (p.kind !== 'text') { out += p.s; return; }
    let t = collapse(p.s);
    const before = parts[i - 1]; const next = parts[i + 1];
    if (!before || before.kind === 'block') t = t.replace(/^ /, '');
    if (!next || next.kind === 'block') t = t.replace(/ $/, '');
    out += t;
  });
  return good(out.trim());
}

/** Drops comments and extra whitespace from CSS. Strings are left alone, and spaces inside calc() are kept. */
export function minifyCss(src: string): Out {
  if (src.trim() === '') return good('');
  const big = tooBig(src); if (big) return big;
  const parts = src.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/);
  const css = parts.map((p, i) => (i % 2 ? p : p
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};,>]) ?/g, '$1')
    .replace(/: /g, ':')
    .replace(/;}/g, '}'))).join('');
  return good(css.trim());
}

/* ------------------------------------------------------------------ URL */

export type UrlMode = 'component' | 'uri';

export function urlEncode(src: string, mode: UrlMode): Out {
  if (src === '') return good('');
  const big = tooBig(src); if (big) return big;
  try { return good(mode === 'component' ? encodeURIComponent(src) : encodeURI(src)); } catch {
    return bad('This text has a half of a surrogate pair (a broken emoji or symbol), so it cannot be encoded.');
  }
}

/** Decodes percent sequences. Component mode decodes everything; full-URI mode keeps reserved escapes such as %26. A plus is only turned into a space when asked. */
export function urlDecode(src: string, mode: UrlMode, plusAsSpace = false): Out {
  if (src === '') return good('');
  const big = tooBig(src); if (big) return big;
  const m = /%(?![0-9A-Fa-f]{2})/.exec(src);
  if (m) return bad(`Malformed percent sequence "${src.slice(m.index, m.index + 3)}" at position ${m.index + 1}: a percent sign must be followed by two hex digits.`);
  try {
    const text = plusAsSpace ? src.replace(/\+/g, ' ') : src;
    return good(mode === 'component' ? decodeURIComponent(text) : decodeURI(text));
  } catch {
    return bad('Malformed percent sequences: the escapes do not form valid UTF-8 text, for example a multi-byte character that is cut short.');
  }
}

/* ------------------------------------------------------------------ px to rem */

export type NumOut = { ok: true; value: number } | { ok: false; error: string };
export const REM_TABLE_PX = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64];
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;
function ratio(v: number, root: number, mul: boolean): NumOut {
  if (!Number.isFinite(root) || root <= 0) return { ok: false, error: 'The root font size must be a number above 0.' };
  if (!Number.isFinite(v)) return { ok: false, error: 'Enter a number to convert.' };
  return { ok: true, value: round4(mul ? v * root : v / root) };
}
export const pxToRem = (px: number, root: number) => ratio(px, root, false);
export const remToPx = (rem: number, root: number) => ratio(rem, root, true);
