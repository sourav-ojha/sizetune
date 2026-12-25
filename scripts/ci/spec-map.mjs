// Which pages does a browser test file open? Read from the test's own source: the addresses it names, the helpers it calls and the
// data it loops over. The default is the safe one. An address that cannot be read to its end, or a page object that goes somewhere
// this file cannot follow, makes the test `undetermined`, and such a test always runs.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { dependencies, listFiles } from './site-map.mjs';

const NOT_FOUND = '/404/';
const LIMITER = 'e2e/affected.ts';
const SPEC = /\.(spec|test)\.[cm]?[jt]sx?$/; // what Playwright takes for a test file
const CODE = /\.[cm]?[jt]sx?$/;
const K = ts.SyntaxKind;

/** Playwright's objects that can open an address: their fixture names, their types and the calls that return one. */
const HANDLES = new Set(['page', 'request', 'context', 'browser', 'playwright']);
const FIXTURES = new Set([...HANDLES, 'browserName', 'baseURL', 'isMobile', 'hasTouch', 'viewport', 'locale', 'userAgent']);
const HANDLE_TYPE = /^(import\(['"]@playwright\/test['"]\)\.)?(Page|Frame|BrowserContext|Browser|APIRequestContext)$/;
const HOLDS_HANDLE = /\b(Page|Frame|BrowserContext|Browser|APIRequestContext)\b/;
const MAKES_HANDLE = new Set(['newPage', 'newContext', 'page', 'pages', 'context', 'contexts', 'browser', 'frame', 'frames', 'mainFrame']);
const OPENS = new Set(['goto', 'get', 'fetch', 'head', 'post', 'put', 'patch', 'delete']);
/** List methods that leave the items as they are. Any other method may change the list, so its content is then unknown. */
const SAME_ITEMS = new Set(['filter', 'slice', 'sort', 'toSorted', 'reverse', 'toReversed', 'values']);
const READS = new Set([...SAME_ITEMS, 'map', 'forEach', 'entries', 'flatMap', 'concat', 'includes', 'indexOf', 'find', 'findIndex', 'some', 'every', 'join', 'reduce', 'at', 'keys', 'has', 'test', 'match', 'replace', 'startsWith', 'endsWith', 'split', 'toString', 'toLowerCase']);

const walk = (n, fn) => { fn(n); ts.forEachChild(n, (c) => walk(c, fn)); };
const isWrapper = (n) => ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n);
const bare = (n) => { while (isWrapper(n)) n = n.expression; return n; };
const awaited = (n) => { n = bare(n); return ts.isAwaitExpression(n) ? awaited(n.expression) : n; };
const isFn = (n) => ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rootOf = (n) => { n = awaited(n); while (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isCallExpression(n)) n = awaited(n.expression); return n; };
/** An identifier that reads a value, not one that names a declaration or a property. */
const isUse = (n) => {
  const p = n.parent;
  if (ts.isPropertyAccessExpression(p)) return p.expression === n;
  if (ts.isPropertyAssignment(p)) return p.initializer === n;
  if (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p)) return p.initializer === n;
  return !(ts.isFunctionDeclaration(p) || ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p) || ts.isTypeNode(p) || ts.isPropertySignature(p));
};

/** Names each scope declares: `{ kind: 'import'|'fn'|'var'|'each'|'param', ..., path }`. `path` leads from the value to the name. */
function declarations(sf) {
  const scopes = new Map();
  const put = (at, name, d) => { if (!scopes.has(at)) scopes.set(at, new Map()); scopes.get(at).set(name, d); };
  const bind = (at, name, d, trail = [], fallback) => {
    if (ts.isIdentifier(name)) return put(at, name.text, { ...d, node: name, path: trail, fallback });
    name.elements.forEach((e, i) => {
      if (!ts.isBindingElement(e)) return;
      const key = e.dotDotDotToken || (e.propertyName && !ts.isIdentifier(e.propertyName)) ? null : ts.isArrayBindingPattern(name) ? i : (e.propertyName ?? e.name).text;
      bind(at, e.name, d, [...trail, key ?? null], e.initializer ?? fallback);
    });
  };
  const block = (n, isVar) => { for (n = n.parent; !(ts.isSourceFile(n) || ts.isBlock(n) && !(isVar && !isFn(n.parent)) || ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n) || ts.isCaseBlock(n)); n = n.parent); return n; };
  walk(sf, (n) => {
    if (ts.isImportDeclaration(n) && n.importClause) {
      const from = n.moduleSpecifier.text;
      if (n.importClause.name) put(sf, n.importClause.name.text, { kind: 'import', from, name: 'default', path: [] });
      const b = n.importClause.namedBindings;
      if (b && ts.isNamespaceImport(b)) put(sf, b.name.text, { kind: 'import', from, name: '*', path: [] });
      else if (b) for (const e of b.elements) put(sf, e.name.text, { kind: 'import', from, name: (e.propertyName ?? e.name).text, path: [] });
    } else if (ts.isFunctionDeclaration(n) && n.name) put(block(n), n.name.text, { kind: 'fn', fn: n, path: [] });
    else if (ts.isParameter(n)) bind(n.parent, n.name, { kind: 'param', param: n, fn: n.parent });
    else if (ts.isVariableDeclaration(n) && ts.isVariableDeclarationList(n.parent)) {
      const loop = n.parent.parent;
      const at = block(n, !(n.parent.flags & ts.NodeFlags.BlockScoped));
      if (ts.isForOfStatement(loop)) bind(at, n.name, { kind: 'each', value: loop.expression, type: n.type });
      else bind(at, n.name, { kind: 'var', value: n.initializer, type: n.type });
    }
  });
  return scopes;
}

export function buildSpecMap(root, routeMap) {
  const all = [...routeMap.keys()];
  const known = new Set(all);
  const parsed = new Map();
  const direct = new Map();
  const depsOf = (file) => {
    if (!direct.has(file)) direct.set(file, dependencies(root, file, { anyPackage: true }));
    return direct.get(file);
  };
  const info = (file) => {
    if (!parsed.has(file)) {
      const sf = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.json') ? ts.ScriptKind.JSON : file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      parsed.set(file, { file, sf, scopes: declarations(sf), uses: new Map() });
    }
    return parsed.get(file);
  };
  const fileOf = (n) => n.getSourceFile().fileName;
  const declOf = (id) => {
    const { scopes } = info(fileOf(id));
    for (let n = id.parent; n; n = n.parent) { const d = scopes.get(n)?.get(id.text); if (d) return d; }
    return undefined;
  };
  const resolveImport = (file, spec) => (spec.startsWith('.') ? depsOf(file).files.find((f) => f.replace(/\.\w+$/, '') === path.posix.join(path.posix.dirname(file), spec).replace(/\.(ts|js|mjs|tsx|json)$/, '')) : undefined);
  const limiter = (id) => { const d = ts.isIdentifier(id) ? declOf(id) : undefined; return d?.kind === 'import' && resolveImport(fileOf(id), d.from) === LIMITER ? d.name : undefined; };

  /** What another file exports under a name, when it is declared there. A re-export, a class or a namespace is not followed. */
  function exported(file, name) {
    const { sf, scopes } = info(file);
    if (file.endsWith('.json')) return name === 'default' && sf.statements[0] ? { kind: 'var', value: sf.statements[0].expression, path: [] } : undefined;
    for (const s of sf.statements) {
      if (ts.isExportAssignment(s) && name === 'default') return { kind: 'var', value: s.expression, path: [] };
      if (name === 'default' && ts.isFunctionDeclaration(s) && s.modifiers?.some((m) => m.kind === K.DefaultKeyword)) return { kind: 'fn', fn: s, path: [] };
      const named = !ts.isExportDeclaration(s) || s.moduleSpecifier || !s.exportClause || !ts.isNamedExports(s.exportClause) ? undefined : s.exportClause.elements.find((e) => e.name.text === name);
      const own = named ? (named.propertyName ?? named.name).text : s.modifiers?.some((m) => m.kind === K.ExportKeyword) ? name : undefined;
      const d = own && scopes.get(sf)?.get(own);
      if (d && d.kind !== 'import' && (named || (d.fn ?? d.node)?.pos >= s.pos && (d.fn ?? d.node).end <= s.end)) return d;
    }
    return undefined;
  }
  /** The functions of the test code a callee can be: by name, by another name for it, or out of a table. Empty = not known. */
  function functionsOf(callee) {
    const found = follow(callee)?.map(([f]) => f) ?? [];
    return found.every((f) => f && typeof f !== 'string' && !fileOf(f).startsWith('src/')) ? found : [];
  }

  /** True when a value may be another one later: it is assigned to, or handed to something that could change it. */
  function changed(d) {
    if (d.changed === undefined) {
      d.changed = false; // while it is being looked at: a table may call its own functions
      const writers = usesOf(d).filter(writes);
      const once = d.kind === 'var' && !d.value && writers.length === 1 && ts.isBinaryExpression(writers[0].parent) && writers[0].parent.operatorToken.kind === K.EqualsToken;
      if (once) d.value = writers[0].parent.right; // `let x;` and one `x = ...`
      d.changed = writers.length > 0 && !once;
    }
    return d.changed;
  }
  function usesOf(d) {
    if (!d.node) return [];
    const { sf, uses } = info(fileOf(d.node));
    if (!uses.size) walk(sf, (n) => { if (ts.isIdentifier(n) && isUse(n)) uses.set(n.text, [...(uses.get(n.text) ?? []), n]); });
    return (uses.get(d.node.text) ?? []).filter((u) => declOf(u) === d);
  }
  function writes(u) {
    let n = u;
    while (isWrapper(n.parent) || ((ts.isPropertyAccessExpression(n.parent) || ts.isElementAccessExpression(n.parent)) && n.parent.expression === n)) {
      const p = n.parent;
      if (ts.isPropertyAccessExpression(p) && ts.isCallExpression(p.parent) && p.parent.expression === p) return !READS.has(p.name.text) && !functionsOf(p).length;
      n = p;
    }
    const p = n.parent;
    if (ts.isBinaryExpression(p) && p.left === n && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) return true;
    if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && [K.PlusPlusToken, K.MinusMinusToken].includes(p.operator)) return true;
    if (ts.isArrayLiteralExpression(p) && ts.isBinaryExpression(p.parent) && p.parent.left === p) return true;
    return ts.isCallExpression(p) && p.expression !== n && /^(Object|Reflect)\./.test(p.expression.getText()) && p.arguments[0] === n;
  }

  let calls = new Map(); // of the test being read: function -> the calls of it
  let asValue = new Set(); // functions handed over as a value: who calls them, and with what, is not known

  /**
   * Every value an expression can have: fixed text in parts, with `null` for a part that is only known when the test runs, or a function.
   * `trail` is what is read from it (property names, list positions, '*' for any item). The answer null means: not known.
   */
  function follow(node, trail = [], depth = 0) {
    if (!node || depth > 24 || trail.includes(null)) return null;
    const n = bare(node);
    const go = (x, t = trail) => follow(x, t, depth + 1);
    const join = (lists) => (lists.length && !lists.includes(null) ? lists.flat() : null);
    const [key, ...rest] = trail;
    if (!trail.length && ts.isStringLiteralLike(n)) return [[n.text]];
    if (!trail.length && isFn(n)) return [[n]];
    if (!trail.length && (ts.isTemplateExpression(n) || (ts.isBinaryExpression(n) && n.operatorToken.kind === K.PlusToken))) {
      const parts = ts.isTemplateExpression(n) ? [n.head, ...n.templateSpans.flatMap((s) => [s.expression, s.literal])] : [n.left, n.right];
      return parts.reduce((sofar, p) => {
        const v = p.text !== undefined && !ts.isIdentifier(p) && !ts.isNumericLiteral(p) ? [[p.text]] : (go(p) ?? [[null]]).map((x) => (x.every((y) => y === null || typeof y === 'string') ? x : [null]));
        return sofar.length * v.length > 500 ? [[null]] : sofar.flatMap((a) => v.map((b) => [...a, ...b]));
      }, [[]]);
    }
    if (ts.isConditionalExpression(n)) return join([go(n.whenTrue), go(n.whenFalse)]);
    if (ts.isBinaryExpression(n)) return [K.BarBarToken, K.QuestionQuestionToken].includes(n.operatorToken.kind) ? join([go(n.left), go(n.right)]) : null;
    if (ts.isPropertyAccessExpression(n)) return go(n.expression, [n.name.text, ...trail]);
    if (ts.isElementAccessExpression(n)) { const a = bare(n.argumentExpression); return go(n.expression, [ts.isNumericLiteral(a) ? Number(a.text) : ts.isStringLiteralLike(a) ? a.text : '*', ...trail]); }
    if (ts.isObjectLiteralExpression(n)) {
      if (!trail.length || n.properties.some((p) => !(ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) || ts.isComputedPropertyName(p.name))) return null;
      const hit = n.properties.filter((p) => key === '*' || p.name.text === String(key));
      return join(hit.map((p) => go(p.initializer ?? p.name, rest)));
    }
    if (ts.isArrayLiteralExpression(n)) {
      if (typeof key === 'number') return n.elements.slice(0, key + 1).some(ts.isSpreadElement) ? null : go(n.elements[key], rest);
      if (key !== '*') return null;
      return n.elements.length ? join(n.elements.map((e) => (ts.isSpreadElement(e) ? go(e.expression) : go(e, rest)))) : [];
    }
    if (ts.isIdentifier(n)) return value(n, declOf(n), trail, depth);
    if (ts.isCallExpression(n)) {
      const f = n.expression;
      const limit = limiter(f);
      if (limit) return limit === 'onlyAffected' ? go(n.arguments[0]) : limit === 'pagesToVisit' && key === '*' ? join([go(n.arguments[0]), go(n.arguments[1], rest)]) : null;
      if (!ts.isPropertyAccessExpression(f) || !trail.length) return null;
      const any = ['*', ...rest]; // the order is not kept, so one item can be any of them
      if (SAME_ITEMS.has(f.name.text)) return go(f.expression, any);
      if (f.name.text === 'entries' && rest[0] === 1) return go(f.expression, ['*', ...rest.slice(1)]);
      if (f.name.text === 'concat') return join([go(f.expression, any), ...n.arguments.map((a) => go(a, any))]);
      const fn = f.name.text === 'map' && n.arguments[0] ? bare(n.arguments[0]) : undefined;
      if (fn && ts.isArrowFunction(fn) && (ts.isPropertyAccessExpression(bare(fn.body)) || ts.isIdentifier(bare(fn.body)))) return go(fn.body, rest);
    }
    return null;
  }
  function value(id, d, trail, depth) {
    if (d?.kind === 'fn') return trail.length ? null : [[d.fn]];
    if (!d || changed(d)) return null;
    const path_ = [...d.path, ...trail];
    const go = (x, t) => follow(x, t, depth + 1);
    const orElse = (v) => (d.fallback ? (v && go(d.fallback, trail) ? [...v, ...go(d.fallback, trail)] : null) : v);
    if (d.kind === 'import') {
      const target = resolveImport(fileOf(id), d.from);
      const there = target && (CODE.test(target) || target.endsWith('.json')) ? exported(target, d.name) : undefined;
      return there ? value(id, there, trail, depth + 1) : null;
    }
    if (d.kind === 'var') return d.value ? orElse(go(d.value, path_)) : null;
    if (d.kind === 'each') return orElse(go(d.value, ['*', ...path_]));
    const at = d.fn.parameters?.indexOf(d.param) ?? -1;
    if (at < 0 || d.param.dotDotDotToken) return null;
    const call = d.fn.parent && ts.isCallExpression(d.fn.parent) && ts.isPropertyAccessExpression(d.fn.parent.expression) ? d.fn.parent.expression : undefined;
    if (call) return at === 0 && ['forEach', 'map', 'filter', 'some', 'every', 'find', 'flatMap'].includes(call.name.text) ? orElse(go(call.expression, ['*', ...path_])) : null;
    if (asValue.has(d.fn) || !calls.has(d.fn)) return null;
    const out = calls.get(d.fn).map((c) => (c.arguments.slice(0, at + 1).some(ts.isSpreadElement) ? null : c.arguments[at] ? go(c.arguments[at], path_) : d.param.initializer ? go(d.param.initializer, path_) : null));
    return out.includes(null) ? null : orElse(out.flat());
  }

  /** Fixed text -> page addresses. `opened` is true when the test really goes there, so an unknown address is the not-found page. */
  const place = (text, opened) => {
    const own = text.replace(/[?#].*$/s, '');
    if (!own.startsWith('/') || /\s/.test(own)) return [];
    const route = own.endsWith('/') ? own : `${own}/`;
    if (known.has(route)) return [route];
    if (/\.\w+$/.test(own) || own.startsWith('/_astro/')) return []; // a file of the build, not a page
    return known.has(NOT_FOUND) && (opened || /^(\/[a-z0-9-]+)+\/$/.test(own)) ? [NOT_FOUND] : [];
  };
  const placePattern = (parts) => {
    const cut = [];
    for (const p of parts) { const i = p === null ? -1 : p.search(/[?#]/); cut.push(i < 0 ? p : p.slice(0, i)); if (i >= 0) break; }
    if (!cut.includes(null)) return place(cut.join(''), true);
    const re = new RegExp(`^${cut.map((p) => (p === null ? '.*' : esc(p))).join('')}/?$`, 's');
    return all.filter((r) => re.test(r) || re.test(r.slice(0, -1)));
  };

  function read(spec) {
    const { sf } = info(spec);
    const pages = new Set();
    const why = [];
    const add = (list) => list.forEach((r) => pages.add(r));
    const lost = (n, what) => { why.push(`${fileOf(n)}: ${what} ${n.getText().replace(/\s+/g, ' ').slice(0, 80)}`); };
    let opens = false;

    // 1. The code of this test: its file and every test helper it calls.
    const units = [sf];
    calls = new Map();
    asValue = new Set();
    for (const unit of units) walk(unit, (n) => {
      if (ts.isCallExpression(n)) for (const fn of functionsOf(n.expression)) {
        if (fileOf(fn) !== spec && !units.includes(fn)) units.push(fn);
        calls.set(fn, [...(calls.get(fn) ?? []), n]);
      }
      if (!ts.isIdentifier(n) || !isUse(n) || (ts.isCallExpression(n.parent) && n.parent.expression === n)) return;
      for (const fn of functionsOf(n)) { asValue.add(fn); if (fileOf(fn) !== spec && !units.includes(fn)) units.push(fn); }
    });
    const each = (fn) => units.forEach((u) => walk(u, fn));

    // 2. Where the page objects go.
    const marked = new Set(); // parameters that are given one
    const isHandle = (node, depth = 0) => {
      const n = awaited(node);
      if (depth > 12) return true;
      if (ts.isIdentifier(n)) {
        const d = declOf(n);
        if (!d) return HANDLES.has(n.text) && n.text !== 'browser' && n.text !== 'playwright';
        if (d.kind === 'param') return marked.has(d.param) && !d.path.length || !d.path.length && HANDLE_TYPE.test(d.param.type?.getText() ?? '') || (d.path.length === 1 && HANDLES.has(d.path[0])) || (!d.path.length && d.fn.parameters[0] === d.param && ts.isCallExpression(d.fn.parent) && ts.isPropertyAccessExpression(d.fn.parent.expression) && isList(d.fn.parent.expression.expression));
        if (d.kind === 'each') return !d.path.length && isList(d.value);
        return HANDLE_TYPE.test(d.type?.getText() ?? '') || (d.kind === 'var' && d.value !== undefined && (d.path.length ? carries(d) : isHandle(d.value, depth + 1)));
      }
      if (ts.isElementAccessExpression(n)) return isList(n.expression);
      if (ts.isPropertyAccessExpression(n)) return n.name.text === 'request' && isHandle(n.expression, depth + 1);
      if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression)) return false;
      return (MAKES_HANDLE.has(n.expression.name.text)) || (n.expression.name.text === 'waitForEvent' && /^['"`](popup|page)/.test(n.arguments[0]?.getText() ?? ''));
    };
    /** Where a page object put into a list ends up: `const pages = await Promise.all(urls.map(async () => page))`. */
    const listOf = (node) => {
      let inList = false;
      for (let n = node, p = n.parent; p; n = p, p = p.parent) {
        if (ts.isVariableDeclaration(p)) return p.initializer === n && inList ? p : undefined;
        if (isWrapper(p) || ts.isAwaitExpression(p)) continue;
        inList = true;
        if (ts.isReturnStatement(p)) { while (p && !isFn(p)) p = p.parent; if (!p) return undefined; continue; }
        if (ts.isArrayLiteralExpression(p) || (ts.isArrowFunction(p) && p.body === n)) continue;
        if (ts.isCallExpression(p) && p.expression !== n && (/^(Promise\.all|Array\.from)$/.test(p.expression.getText()) || (ts.isPropertyAccessExpression(p.expression) && p.expression.name.text === 'map'))) continue;
        return undefined;
      }
      return undefined;
    };
    const carries = (d) => {
      if (d.carries === undefined) {
        d.carries = false;
        if (d.kind === 'var' && d.value) walk(d.value, (n) => { if (!d.carries && (ts.isIdentifier(n) ? isUse(n) : ts.isCallExpression(n)) && isHandle(n) && listOf(n)?.initializer === d.value) d.carries = true; });
      }
      return d.carries;
    };
    const isList = (node) => { const n = awaited(node); const d = ts.isIdentifier(n) ? declOf(n) : undefined; return !!d && !d.path.length && carries(d); };
    /** Playwright's own `test(...)`, `test.beforeEach(...)`, `test.describe(...)`. */
    const fromPlaywright = (id, name) => { const d = ts.isIdentifier(id) ? declOf(id) : undefined; return ts.isIdentifier(id) && (d ? d.kind === 'import' && d.from === '@playwright/test' && d.name === name : id.text === name); };
    const isTestCall = (n) => n && ts.isCallExpression(n) && fromPlaywright(rootOf(n.expression), 'test');

    const opensPage = (n) => ts.isPropertyAccessExpression(n.expression) && ['on', 'once'].includes(n.expression.name.text) && !!n.arguments[1] && /^['"`](popup|page)['"`]$/.test(n.arguments[0].getText());
    for (let size = -1; size !== marked.size;) {
      size = marked.size;
      each((n) => {
        if (!ts.isCallExpression(n)) return;
        for (const fn of functionsOf(n.expression)) n.arguments.forEach((a, i) => { if (isHandle(a) && fn.parameters[i]) marked.add(fn.parameters[i]); });
        // `context.on('page', (tab) => ...)`: a page that opened by itself
        if (opensPage(n)) for (const fn of functionsOf(n.arguments[1])) if (fn.parameters[0]) marked.add(fn.parameters[0]);
      });
    }
    /** May this page object be used like this? Anything not listed here is somewhere its next address cannot be seen. */
    const staysInSight = (node) => {
      let n = node;
      while (isWrapper(n.parent) || ts.isAwaitExpression(n.parent)) n = n.parent;
      const p = n.parent;
      if (ts.isPropertyAccessExpression(p)) return !OPENS.has(p.name.text) || (ts.isCallExpression(p.parent) && p.parent.expression === p);
      if (ts.isExpressionStatement(p)) return true;
      if (ts.isVariableDeclaration(p)) return ts.isIdentifier(p.name);
      if (ts.isCallExpression(p) && p.expression !== n) {
        if (fromPlaywright(rootOf(p.expression), 'expect')) return true;
        if (ts.isPropertyAccessExpression(p.expression) && p.expression.name.text === 'newCDPSession') return true;
        const at = p.arguments.indexOf(n);
        const to = functionsOf(p.expression).map((fn) => fn.parameters[at]);
        if (to.length) return to.every((x) => x && ts.isIdentifier(x.name) && !x.dotDotDotToken) && !p.arguments.slice(0, at).some(ts.isSpreadElement);
      }
      return !!listOf(n);
    };

    // 3. Every address that is opened.
    const open = (node, call, request) => {
      opens = true;
      const found = node ? follow(node) : null;
      if (!found) {
        const e = node && bare(node);
        const written = e && ts.isIdentifier(e) ? declOf(e)?.value?.getText() ?? '' : '';
        if (!(request && /_astro/.test(written))) lost(node ?? call, 'the address'); // else: a file of the build named in the page's HTML
        return;
      }
      for (const parts of found) {
        if (parts.some((p) => p !== null && typeof p !== 'string')) { lost(node, 'the address'); continue; }
        if (/^(blob|data|about):/.test(parts[0] ?? '')) continue;
        const host = /^https?:\/\/([^/:]*)/.exec(parts[0] ?? '')?.[1];
        if (host && !/^(localhost|127\.)/.test(host)) continue; // another site, or a fake one inside the test
        const hit = host === undefined ? placePattern(parts) : [];
        if (hit.length && !(parts.includes(null) && hit.length === all.length)) add(hit);
        else if (host !== undefined || !/^\/(_astro\/|[^/]+\.\w+$)/.test(parts[0] ?? '')) lost(node, 'the address');
      }
    };
    const waits = [];
    const texts = [];
    each((n) => {
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const f = n.expression;
        const r = rootOf(f);
        const d = ts.isIdentifier(r) ? declOf(r) : undefined;
        // Something of another test file that is called but cannot be read: a fixture, a class, a namespace, a re-export.
        const target = d?.kind === 'import' ? resolveImport(fileOf(n), d.from) : undefined;
        const method = !ts.isIdentifier(f) && ts.isIdentifier(r) && d?.name !== '*';
        if (d?.kind === 'import' && d.from.startsWith('.') && target !== LIMITER && !target?.startsWith('src/') && !functionsOf(r).length && !(method && (follow(r, ['*']) || functionsOf(f).length))) lost(f, 'the call of');
      }
      if (ts.isCallExpression(n)) {
        const f = bare(n.expression);
        if (isTestCall(n)) {
          if (fileOf(n) !== spec && n.arguments.some((a) => isFn(bare(a)))) lost(n.expression, 'a helper that registers');
          const body = n.arguments.at(-1) && bare(n.arguments.at(-1));
          if (body && /^test$|\.(only|step|beforeEach|beforeAll|afterEach|afterAll)$/.test(n.expression.getText()) && (ts.isIdentifier(body) || ts.isPropertyAccessExpression(body)) && !functionsOf(body).length) lost(body, 'the test code');
          if (/\.extend\b/.test(n.expression.getText())) lost(n.expression, 'the fixtures of');
          for (const a of n.arguments) for (const p of isFn(bare(a)) ? bare(a).parameters.slice(0, 1) : []) {
            if (!ts.isObjectBindingPattern(p.name)) lost(p, 'the fixtures');
            else for (const e of p.name.elements) if (e.dotDotDotToken || !FIXTURES.has((e.propertyName ?? e.name).getText())) lost(e, 'the fixture');
          }
        }
        if (ts.isPropertyAccessExpression(f)) {
          const m = f.name.text;
          if (m === 'goto' || (OPENS.has(m) && (isHandle(f.expression) || /(^|\.)request$/.test(f.expression.getText())))) open(n.arguments[0], n, m !== 'goto');
          else if (['assign', 'replace'].includes(m) && /(^|\.)location$/.test(f.expression.getText()) || (m === 'open' && f.expression.getText() === 'window')) open(n.arguments[0], n, false);
          if (opensPage(n) && !functionsOf(n.arguments[1]).length) lost(n.arguments[1], 'a page that opens by itself, given to');
          if (['toHaveURL', 'waitForURL'].includes(m)) waits.push(n);
        }
      }
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.EqualsToken && /(^|\.)location(\.href)?$/.test(n.left.getText())) open(n.right, n, false);
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'baseURL') lost(n, 'the base address');
      if (ts.isStringLiteralLike(n) && n.text === 'Page.navigate') lost(n, 'the address given to');
      if (ts.isIdentifier(n) && isUse(n) && isList(n) && !(ts.isElementAccessExpression(n.parent) || ts.isForOfStatement(n.parent) || (ts.isPropertyAccessExpression(n.parent) && ['map', 'forEach', 'length', 'entries'].includes(n.parent.name.text)))) lost(n.parent, 'the page objects in');
      if ((ts.isParameter(n) || ts.isVariableDeclaration(n)) && n.type && !ts.isFunctionTypeNode(n.type) && !HANDLE_TYPE.test(n.type.getText()) && HOLDS_HANDLE.test(n.type.getText().replace(/\([^()]*\)\s*=>/g, ''))) lost(n, 'the page object inside');
      if (ts.isElementAccessExpression(n) && isHandle(n.expression) || ts.isShorthandPropertyAssignment(n) && isHandle(n.name)) lost(n, 'the page object in');
      else if ((ts.isCallExpression(n) || ts.isPropertyAccessExpression(n) || (ts.isIdentifier(n) && isUse(n) && !ts.isShorthandPropertyAssignment(n.parent))) && isHandle(n) && !staysInSight(n)) lost(n.parent, 'the page object in');
      if (fileOf(n) !== spec) return;
      if (ts.isStringLiteralLike(n)) { texts.push(n.text); add(place(n.text, false)); }
      else if (ts.isTemplateExpression(n) && /^\/[^/]/.test(n.head.text)) follow(n)?.forEach((parts) => add(placePattern(parts)));
    });
    // Pages reached by a click are named by the address the test then waits for.
    for (const call of waits) {
      const e = call.arguments[0] && bare(call.arguments[0]);
      if (e && ts.isRegularExpressionLiteral(e)) {
        const re = new RegExp(e.text.slice(1, e.text.lastIndexOf('/')));
        const hit = all.filter((r) => re.test(`http://site${r}`));
        // An address with a query matches no plain page: the test has to name it in full somewhere, and is then placed by that.
        const named = texts.some((t) => t.startsWith('/') && place(t, false).length && re.test(`http://site${t}`));
        if (hit.length) add(hit); else if (!named) lost(e, 'the address');
      } else {
        const hit = (e && follow(e) || [[null]]).map((parts) => (parts.every((p) => p === null) ? [] : placePattern(parts.flatMap((p) => (p === null ? [null] : p.split(/\*\*?/).flatMap((x, i) => (i ? [null, x] : [x])))))));
        if (hit.every((h) => h.length)) hit.forEach(add); else lost(call, 'the address in');
      }
    }

    const files = closure(spec);
    // Importing a file runs its top level, so a hook or fixture registered there belongs to this test as well.
    const topLevel = (n) => { if (isFn(n)) return; if (isTestCall(n)) lost(n.expression, 'a helper that registers'); ts.forEachChild(n, topLevel); };
    for (const f of files) if (f !== spec && !f.startsWith('src/') && f !== LIMITER && CODE.test(f)) topLevel(info(f).sf);
    if (!opens) why.push(`${spec}: it opens no address that can be read`);
    for (const f of files) if (!f.startsWith('src/')) for (const p of depsOf(f).problems) why.push(`${f}: ${p}`);
    return { pages, files, undetermined: why.length ? why[0] : null, limited: files.has(LIMITER) };
  }

  /** Everything a test file is made of: its imports, and source files it names by path (the engine tests bundle some). */
  function closure(spec) {
    const seen = new Set();
    const todo = [spec];
    while (todo.length) {
      const f = todo.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      todo.push(...depsOf(f).files);
      if (!f.startsWith('src/') && CODE.test(f)) walk(info(f).sf, (n) => { if (ts.isStringLiteralLike(n) && /^src\/[\w./-]+\.\w+$/.test(n.text) && fs.existsSync(path.join(root, n.text))) todo.push(n.text); });
    }
    return seen;
  }

  const specs = listFiles(root, 'e2e').filter((f) => SPEC.test(f) && !f.includes('/ads/'));
  return new Map(specs.map((s) => [s, read(s)]));
}
