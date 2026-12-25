// Which pages does a source file end up in? Built by following the imports from every page, never from a hand-kept list.
// Whatever cannot be followed is reported in `unresolved`; the caller then runs every browser test.
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import ts from 'typescript';

const PAGE = /\.(astro|md|mdx|html)$/;
const CODE = /\.(ts|tsx|mts|js|jsx|mjs)$/;
const RESOLVE = ['', '.ts', '.tsx', '.mts', '.js', '.jsx', '.mjs', '.astro', '.mdx', '.json', '.css', '/index.ts', '/index.tsx', '/index.js', '/index.astro'];
const NODE = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)]);

const posix = (p) => p.split(path.sep).join('/');
const isFile = (p) => fs.statSync(p, { throwIfNoEntry: false })?.isFile() ?? false;
export const listFiles = (root, dir) => (fs.existsSync(path.join(root, dir))
  ? fs.readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => posix(path.relative(root, path.join(d.parentPath, d.name)))).sort()
  : []);

const literal = (n) => (n && ts.isStringLiteralLike(n) ? n.text : undefined);
const isImportMeta = (n, prop) => ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.MetaProperty && n.name.text === prop;

/** Import-like references of one piece of TypeScript: `{ specs, globs, problems }`. */
export function codeRefs(text, name = 'x.tsx') {
  const out = { specs: [], globs: [], problems: [] };
  const sf = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, name.endsWith('.ts') || name.endsWith('.mts') ? ts.ScriptKind.TS : ts.ScriptKind.TSX);
  if (sf.parseDiagnostics?.length) out.problems.push('a syntax error');
  const add = (node, what) => { const s = literal(node); if (s === undefined) out.problems.push(`${what} with a computed path`); else out.specs.push(s); };
  const visit = (n) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier) add(n.moduleSpecifier, 'import');
    else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference)) add(n.moduleReference.expression, 'import');
    else if (ts.isCallExpression(n)) {
      const f = n.expression;
      if (f.kind === ts.SyntaxKind.ImportKeyword) add(n.arguments[0], 'import()');
      else if (ts.isIdentifier(f) && f.text === 'require') add(n.arguments[0], 'require()');
      else if (isImportMeta(f, 'glob') || isImportMeta(f, 'globEager')) {
        const a = n.arguments[0];
        const list = a && ts.isArrayLiteralExpression(a) ? a.elements.map(literal) : [literal(a)];
        if (list.some((x) => x === undefined)) out.problems.push('import.meta.glob with a computed path');
        else out.globs.push(...list.filter((x) => !x.startsWith('!')));
      }
    } else if (ts.isNewExpression(n) && n.arguments?.[1] && isImportMeta(n.arguments[1], 'url')) add(n.arguments[0], 'new URL()');
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

const cssRefs = (text) => {
  const css = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/@(?:import|plugin|config|reference)\s+(?:url\(\s*)?['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const files = [...css.matchAll(/url\(\s*['"]?(\.[^'")]+)['"]?\s*\)/g)].map((m) => m[1]);
  return { specs: [...rules, ...files], globs: [], problems: [] };
};
const merge = (...parts) => ({ specs: parts.flatMap((p) => p.specs), globs: parts.flatMap((p) => p.globs), problems: parts.flatMap((p) => p.problems) });

function astroRefs(text) {
  const front = /^\s*---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  let body = front ? text.slice(front[0].length) : text;
  const parts = [front ? codeRefs(front[1]) : merge()];
  body = body.replace(/<script\b([^>]*?)(?:\/>|>([\s\S]*?)<\/script>)/g, (_, attrs, code = '') => {
    if (/application\/(ld\+)?json/.test(attrs)) return '';
    const src = /\bsrc=["'](\.[^"']+)["']/.exec(attrs);
    parts.push(codeRefs(code, 'x.ts'), { specs: src ? [src[1]] : [], globs: [], problems: [] });
    return '';
  });
  body = body.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/g, (_, css) => { parts.push(cssRefs(css)); return ''; });
  if (/\bimport\s*\(|import\.meta\.(glob|url)/.test(body)) parts.push({ specs: [], globs: [], problems: ['an import inside the markup'] });
  return merge(...parts);
}

function markdownRefs(text) {
  const body = text.replace(/^(```|~~~)[\s\S]*?^\1/gm, '');
  const imports = [...body.matchAll(/^(?:import|export)\s(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  const images = [...body.matchAll(/!\[[^\]]*\]\((\.[^)\s]+)/g)].map((m) => m[1]);
  const lost = [...body.matchAll(/^import\s/gm)].length > [...body.matchAll(/^import\s(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)].length;
  return { specs: [...imports, ...images], globs: [], problems: lost || /\{[^}]*\bimport\s*\(/.test(body) ? ['an import that cannot be read'] : [] };
}

const packagesOf = new Map(); // read once per root: a plan reads some hundred files
function packageNames(root) {
  if (!packagesOf.has(root)) {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    packagesOf.set(root, Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }));
  }
  return packagesOf.get(root);
}

/** Direct dependencies of one file: `{ files, problems }`. Test code may use a package that only another package lists. */
export function dependencies(root, file, { anyPackage = false } = {}) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const refs = file.endsWith('.astro') ? astroRefs(text) : /\.mdx?$/.test(file) ? markdownRefs(text) : file.endsWith('.css') ? cssRefs(text) : CODE.test(file) ? codeRefs(text, path.basename(file)) : merge();
  const packages = packageNames(root);
  const files = new Set();
  const problems = [...refs.problems];
  const from = path.dirname(path.join(root, file));
  const abs = (s) => (s.startsWith('/') ? path.join(root, s) : path.resolve(from, s));
  for (const raw of refs.specs) {
    const s = raw.replace(/[?#].*$/, '');
    if (!/^[./]/.test(s)) {
      if (s === 'astro:content') for (const f of ['src/content.config.ts', ...listFiles(root, 'src/content')]) files.add(f);
      else if (/^(node:)?fs(\/|$)/.test(s) && file.startsWith('src/')) problems.push('files read from disk');
      else if (!anyPackage && !s.startsWith('astro:') && !NODE.has(s) && !packages.some((p) => s === p || s.startsWith(`${p}/`))) problems.push(`the import "${s}"`);
      continue;
    }
    const hit = RESOLVE.map((e) => abs(s) + e).find(isFile);
    if (hit) files.add(posix(path.relative(root, hit)));
    else problems.push(`the import "${s}"`);
  }
  for (const g of refs.globs) {
    const pattern = posix(path.relative(root, abs(g)));
    if (pattern.startsWith('node_modules/')) continue; // a package: its version is in the lockfile, which runs everything
    for (const f of fs.globSync(pattern, { cwd: root })) if (isFile(path.join(root, f))) files.add(posix(f));
  }
  return { files: [...files], problems };
}

/** Every address the site builds with its page file, and the content file behind it where there is one. */
export function routes(root) {
  const out = new Map();
  const content = new Map();
  const problems = [];
  for (const file of listFiles(root, 'src/pages')) {
    const rel = file.slice('src/pages/'.length);
    if (rel.split('/').some((s) => s.startsWith('_'))) continue;
    if (!PAGE.test(rel)) { problems.push(`${file}: not a page file`); continue; }
    const stem = rel.replace(PAGE, '');
    if (!stem.includes('[')) { out.set(stem === 'index' ? '/' : `/${stem.replace(/\/index$/, '')}/`, file); continue; }
    const m = /^([^[]*)\[(?:\.\.\.)?\w+\]$/.exec(stem);
    const name = /getCollection\(\s*['"]([\w-]+)['"]/.exec(fs.readFileSync(path.join(root, file), 'utf8'))?.[1];
    const entries = m && name ? listFiles(root, `src/content/${name}`).filter((f) => PAGE.test(f)) : [];
    if (!entries.length) problems.push(`${file}: addresses are not known`);
    for (const e of entries) {
      const route = `/${m[1]}${e.slice(`src/content/${name}/`.length).replace(PAGE, '')}/`;
      out.set(route, file);
      content.set(route, e);
    }
  }
  return { routes: out, content, problems };
}

export function buildSiteMap(root) {
  const { routes: map, content, problems } = routes(root);
  const unresolved = [...problems];
  const direct = new Map();
  const closureOf = (start) => {
    const seen = new Set();
    const todo = [...start];
    while (todo.length) {
      const f = todo.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      if (!direct.has(f)) {
        const d = dependencies(root, f);
        direct.set(f, d.files);
        for (const p of d.problems) unresolved.push(`${f}: ${p}`);
      }
      todo.push(...direct.get(f));
    }
    return seen;
  };
  const byPageFile = new Map([...new Set(map.values())].map((f) => [f, closureOf([f])]));
  const pagesOf = (file) => [...map].filter(([, f]) => byPageFile.get(f).has(file)).map(([route]) => route).sort();
  /** The addresses a file is the page (or the guide text) of. */
  const addressesOf = (file) => [...map].filter(([route, f]) => f === file || content.get(route) === file).map(([route]) => route).sort();
  return { routes: map, unresolved, pagesOf, addressesOf };
}
