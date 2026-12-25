// Which pages does a browser test file open? Read from the test's own source: the addresses it names, the default address of the
// helpers it calls, and the data it loops over. A test whose addresses cannot be worked out is `undetermined` and always runs.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { dependencies, listFiles } from './site-map.mjs';

const NOT_FOUND = '/404/';
const LIMITER = 'e2e/affected.ts';
const SPEC = /\.(spec|test)\.[cm]?[jt]sx?$/; // what Playwright takes for a test file
const KEEPS_ITEMS = new Set(['filter', 'slice', 'entries', 'concat', 'sort', 'toSorted', 'reverse', 'flat', 'values']);

const parse = (root, file) => ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const walk = (n, fn) => { fn(n); ts.forEachChild(n, (c) => walk(c, fn)); };
const bare = (n) => { while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n)) n = n.expression; return n; };
const isFn = (n) => ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Names declared in a file: imports, constants, parameters and loop variables. Same name twice = every meaning counts. */
function scope(sf) {
  const names = new Map();
  const put = (name, v) => names.set(name, [...(names.get(name) ?? []), v]);
  const bind = (name, v) => { if (ts.isIdentifier(name)) put(name.text, v); else for (const e of name.elements) if (ts.isBindingElement(e)) bind(e.name, { ...v, part: true }); };
  walk(sf, (n) => {
    if (ts.isImportDeclaration(n) && n.importClause) {
      const from = n.moduleSpecifier.text;
      if (n.importClause.name) put(n.importClause.name.text, { imported: from, name: 'default' });
      const b = n.importClause.namedBindings;
      if (b && ts.isNamespaceImport(b)) put(b.name.text, { imported: from, name: '*' });
      else if (b) for (const e of b.elements) put(e.name.text, { imported: from, name: (e.propertyName ?? e.name).text });
    } else if (ts.isFunctionDeclaration(n) && n.name) put(n.name.text, { fn: n });
    else if (ts.isParameter(n)) bind(n.name, { param: n, fn: n.parent });
    else if (ts.isVariableDeclaration(n)) {
      if (ts.isForOfStatement(n.parent.parent)) bind(n.name, { each: n.parent.parent.expression });
      else if (n.initializer) bind(n.name, { value: n.initializer });
      else bind(n.name, {});
    }
  });
  return names;
}

/** An address expression as fixed text with `null` for each part that is only known when the test runs. */
function pieces(node, names, depth = 0) {
  const n = bare(node);
  if (ts.isStringLiteralLike(n)) return [n.text];
  if (ts.isTemplateExpression(n)) return [n.head.text, ...n.templateSpans.flatMap((s) => [...pieces(s.expression, names, depth + 1), s.literal.text])];
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) return [...pieces(n.left, names, depth + 1), ...pieces(n.right, names, depth + 1)];
  if (ts.isIdentifier(n) && depth < 8) {
    const d = names.get(n.text);
    if (d?.length === 1 && d[0].value && !d[0].part) {
      const v = pieces(d[0].value, names, depth + 1);
      if (!v.includes(null)) return v;
    }
  }
  return [null];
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
    if (!parsed.has(file)) { const sf = parse(root, file); parsed.set(file, { file, sf, names: scope(sf) }); }
    return parsed.get(file);
  };
  const resolveImport = (file, spec) => (spec.startsWith('.') ? depsOf(file).files.find((f) => f.replace(/\.\w+$/, '') === path.posix.join(path.posix.dirname(file), spec).replace(/\.(ts|js|mjs|tsx|json)$/, '')) : undefined);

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

  /** Functions of a file that open an address: which parameter holds it, its default, and what they open by themselves. */
  const navigators = new Map();
  function navigatorsOf(file) {
    if (navigators.has(file)) return navigators.get(file);
    const found = new Map();
    navigators.set(file, found);
    const { sf } = info(file);
    const fns = [];
    walk(sf, (n) => {
      if (ts.isFunctionDeclaration(n) && n.name) fns.push([n.name.text, n]);
      else if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && isFn(bare(n.initializer))) fns.push([n.name.text, bare(n.initializer)]);
    });
    for (let grew = true; grew;) {
      grew = false;
      for (const [name, fn] of fns) {
        const at = new Set(found.get(name)?.at ?? []);
        const before = at.size + (found.has(name) ? 1 : 0);
        let opens = found.has(name);
        walk(fn.body ?? fn, (n) => {
          for (const a of addressArgs(n, file)) {
            opens = true;
            const e = a.node && bare(a.node);
            const i = e && ts.isIdentifier(e) ? fn.parameters.findIndex((p) => ts.isIdentifier(p.name) && p.name.text === e.text) : -1;
            if (i >= 0) at.add(i);
          }
        });
        if (opens) found.set(name, { file, fn, at: [...at] });
        if (at.size + (opens ? 1 : 0) > before) grew = true;
      }
    }
    return found;
  }
  function navigatorNamed(name, file) {
    const own = navigatorsOf(file).get(name);
    if (own) return own;
    for (const d of info(file).names.get(name) ?? []) {
      const target = d.imported && resolveImport(file, d.imported);
      if (target?.endsWith('.ts') && !target.startsWith('src/')) { const hit = navigatorsOf(target).get(d.name); if (hit) return hit; }
    }
    return undefined;
  }
  /** The addresses a call opens: `{ node }`, `{ missing }` when the address argument is left out, or `{ request }` for a plain fetch. */
  function addressArgs(n, file) {
    if (!ts.isCallExpression(n)) return [];
    const f = n.expression;
    if (ts.isPropertyAccessExpression(f)) {
      const m = f.name.text;
      if (m === 'goto') return [{ node: n.arguments[0] }];
      if (['get', 'fetch', 'head', 'post'].includes(m) && /(^|\.)request$/.test(f.expression.getText())) return [{ node: n.arguments[0], request: true }];
      return [];
    }
    if (!ts.isIdentifier(f)) return [];
    const nav = navigatorNamed(f.text, file);
    if (!nav) return [];
    return [{ calls: nav }, ...nav.at.map((i) => (n.arguments[i] ? { node: n.arguments[i] } : { missing: nav.fn.parameters[i], file: nav.file }))];
  }

  /** Follows an address that is not plain text to where it is written. Returns 'text' (in this file), 'data' (imported) or undefined. */
  function origin(node, file, depth = 0) {
    if (!node || depth > 12) return undefined;
    const n = bare(node);
    const { names } = info(file);
    const go = (x) => origin(x, file, depth + 1);
    const both = (list) => { const r = list.map(go); return r.includes(undefined) ? undefined : r.includes('data') ? 'data' : 'text'; };
    if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n) || ts.isNumericLiteral(n) || ts.isRegularExpressionLiteral(n) || ts.isObjectLiteralExpression(n)) return 'text';
    if (ts.isArrayLiteralExpression(n)) return n.elements.length ? both(n.elements.map((e) => (ts.isSpreadElement(e) ? e.expression : e))) : 'text';
    if (ts.isConditionalExpression(n)) return both([n.whenTrue, n.whenFalse]);
    if (ts.isBinaryExpression(n)) return both([n.left, n.right]);
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) return go(n.expression);
    if (ts.isArrowFunction(n)) return ts.isBlock(n.body) ? undefined : go(n.body);
    if (ts.isIdentifier(n)) {
      const found = (names.get(n.text) ?? []).map((d) => {
        if (d.imported) return d.imported.startsWith('.') ? 'data' : undefined;
        if (d.each) return go(d.each);
        if (d.value) return go(d.value);
        if (d.param) return ts.isFunctionDeclaration(d.fn) || ts.isVariableDeclaration(d.fn.parent) ? 'text' : ts.isCallExpression(d.fn.parent) && ts.isPropertyAccessExpression(d.fn.parent.expression) ? go(d.fn.parent.expression.expression) : undefined;
        return undefined;
      });
      return !found.length || found.includes(undefined) ? undefined : found.includes('data') ? 'data' : 'text';
    }
    if (ts.isCallExpression(n)) {
      const f = n.expression;
      if (ts.isIdentifier(f) && names.get(f.text)?.every((d) => d.imported && resolveImport(file, d.imported) === LIMITER)) return both([...n.arguments]);
      if (ts.isPropertyAccessExpression(f) && KEEPS_ITEMS.has(f.name.text)) return go(f.expression);
      if (ts.isPropertyAccessExpression(f) && f.name.text === 'map') return n.arguments[0] && both([f.expression, n.arguments[0]]);
    }
    return undefined;
  }

  function read(spec) {
    const { sf, names } = info(spec);
    const pages = new Set();
    const why = [];
    let opens = false;
    let usesData = false;
    const add = (list) => list.forEach((r) => pages.add(r));

    const seenNav = new Set();
    const fromNavigator = (nav) => {
      if (seenNav.has(nav.fn)) return;
      seenNav.add(nav.fn);
      opens = true;
      if (nav.file !== spec) walk(nav.fn.body ?? nav.fn, (n) => addressArgs(n, nav.file).forEach((a) => open(a, nav.file, nav)));
    };
    const open = (a, file, inside) => {
      if (a.calls) return fromNavigator(a.calls);
      opens = true;
      if (a.missing) {
        const def = a.missing.initializer;
        const parts = def ? pieces(def, info(a.file).names) : [null];
        return parts.includes(null) ? why.push(`${a.file}: a helper's default address`) : add(place(parts.join(''), true));
      }
      const node = a.node;
      if (!node) return why.push(`${file}: an address that is missing`);
      const e = bare(node);
      if (inside && ts.isIdentifier(e) && inside.fn.parameters.some((p) => ts.isIdentifier(p.name) && p.name.text === e.text)) return; // the caller's argument, read there
      if (ts.isConditionalExpression(e)) { open({ ...a, node: e.whenTrue }, file, inside); return open({ ...a, node: e.whenFalse }, file, inside); }
      const parts = pieces(node, info(file).names);
      if (typeof parts[0] === 'string' && /^https?:\/\/[^/]+/.test(parts[0])) return; // another site, or a fake one inside the test
      if (parts.length > 1 || parts[0] !== null) {
        const hit = placePattern(parts);
        if (!hit.length && !/^\/(_astro\/|[^/]+\.\w+$)/.test(parts[0] ?? '')) why.push(`${file}: the address ${e.getText()}`);
        return add(hit);
      }
      if (a.request && /_astro/.test(definition(e, file))) return; // a file of the build named in the page's HTML
      const from = origin(node, file);
      if (!from) why.push(`${file}: the address ${e.getText()}`);
      if (from === 'data') usesData = true;
    };
    const definition = (e, file) => (ts.isIdentifier(e) ? (info(file).names.get(e.text) ?? []).map((d) => d.value?.getText() ?? '').join(' ') : e.getText());

    const waits = [];
    walk(sf, (n) => {
      if (ts.isStringLiteralLike(n)) add(place(n.text, false));
      else if (ts.isTemplateExpression(n) && /^\/[^/]/.test(n.head.text)) add(placePattern(pieces(n, names)));
      addressArgs(n, spec).forEach((a) => open(a, spec));
      if (ts.isIdentifier(n) && !ts.isCallExpression(n.parent) && !ts.isImportSpecifier(n.parent)) {
        const nav = navigatorNamed(n.text, spec); // handed over as a value: every address it can open counts
        const passed = nav && nav.file !== spec && !ts.isPropertyAccessExpression(n.parent);
        if (passed) { fromNavigator(nav); nav.at.forEach((i) => nav.fn.parameters[i].initializer && open({ missing: nav.fn.parameters[i], file: nav.file }, spec)); }
      }
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ['toHaveURL', 'waitForURL'].includes(n.expression.name.text)) waits.push(n.arguments[0]);
    });
    // Pages reached by a click are named by the address the test then waits for.
    for (const w of waits) {
      const e = w && bare(w);
      if (e && ts.isRegularExpressionLiteral(e)) {
        const source = e.text.slice(1, e.text.lastIndexOf('/'));
        const hit = all.filter((r) => new RegExp(source).test(`http://site${r}`));
        const q = source.search(/\\\?|#/);
        const covered = q > 0 && [...pages].some((r) => new RegExp(`${source.slice(0, q)}$`).test(`http://site${r}`));
        if (hit.length) add(hit); else if (!covered) why.push(`${spec}: the address ${e.text}`);
      } else {
        const parts = e ? pieces(e, names) : [null];
        const hit = parts.every((p) => p === null) ? [] : placePattern(parts.flatMap((p) => (p === null ? [null] : p.split(/\*\*?/).flatMap((x, i) => (i ? [null, x] : [x])))));
        if (hit.length) add(hit); else why.push(`${spec}: an address it waits for`);
      }
    }

    const files = closure(spec);
    if (usesData) for (const f of files) if (f.startsWith('src/')) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/['"`](\/[^'"`\s]*)['"`]/g)) add(place(m[1], false).filter((r) => r !== NOT_FOUND));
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
      if (!f.startsWith('src/') && /\.[cm]?[jt]sx?$/.test(f)) walk(info(f).sf, (n) => { if (ts.isStringLiteralLike(n) && /^src\/[\w./-]+\.\w+$/.test(n.text) && fs.existsSync(path.join(root, n.text))) todo.push(n.text); });
    }
    return seen;
  }

  const specs = listFiles(root, 'e2e').filter((f) => SPEC.test(f) && !f.includes('/ads/'));
  return new Map(specs.map((s) => [s, read(s)]));
}
