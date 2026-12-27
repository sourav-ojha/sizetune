// Spec drift (read-only): a file or identifier a ready spec cites in a `code span`, which existed at the commit that recorded the
// current approval and is gone at HEAD. It only reports; an approved spec changes through fi reopen and fi approve.
// `git(args)` returns { code, out }. Paths are relative to the project directory, so `rev:./path` works in a monorepo subfolder.
const EXT = 'md|ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|sql|json|yml|yaml|toml|sh|css|scss|html|rb|php|swift|kt';
const PATHISH = new RegExp(`^(?:[\\w.@-]+/)+[\\w.@-]+$|^[\\w.@-]+\\.(?:${EXT})$`);
// snake_case or camelCase/PascalCase with an inner capital, long enough not to be an ordinary word.
const IDENT = /^(?=.{6,80}$)(?:[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+|[A-Za-z]*[a-z][A-Z][A-Za-z0-9]*)$/;
const MAX_TOKENS = 200;

export function kindOf(token) {
  if (token.startsWith('-') || token.includes('..') || token.startsWith('/') || /^\.(git|product)(\/|$)/.test(token)) return null;
  return PATHISH.test(token) ? 'path' : IDENT.test(token) ? 'identifier' : null;
}

// Cited tokens outside fenced blocks, the approval history and the delivery log (those record the past).
export function citedTokens(spec) {
  const found = new Map();
  let fence = null; let past = false;
  for (const line of String(spec).split(/\r?\n/)) {
    const f = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    const opens = f && !(f[1][0] === '`' && f[2].includes('`'));
    if (fence) { if (opens && f[1][0] === fence[0] && f[1].length >= fence.length && !f[2].trim()) fence = null; continue; }
    if (opens) { fence = f[1]; continue; }
    const h = /^##\s+(?:\d+[a-z]?\.\s*)?(.*?)\s*$/.exec(line);
    if (h) past = /^(approval history|delivery log)$/i.test(h[1]);
    if (past) continue;
    for (const m of line.matchAll(/`([^`\n]+)`/g)) {
      const token = m[1].replace(/:\d+(?:-\d+)?$/, '');
      const kind = kindOf(token);
      if (kind && found.size < MAX_TOKENS) found.set(token, kind);
    }
  }
  return [...found].map(([token, kind]) => ({ token, kind }));
}

function existsAt(git, rev, { token, kind }) {
  if (kind === 'path') return git(['cat-file', '-e', `${rev}:./${token}`]).code === 0;
  return git(['grep', '-qwF', token, rev, '--', '.', ':(exclude).product']).code === 0;
}
// The newest commit that added the row with this content hash, or null (never committed, or not a git repository).
export function approvalCommit(git, file, hash) {
  if (!/^sha256:[0-9a-f]{64}$/.test(String(hash))) return null;
  const r = git(['log', '--format=%H', '-S', hash, '--', file]);
  return r.code === 0 ? r.out.split('\n')[0].trim() || null : null;
}
export function driftOf(git, spec, base) {
  const moved = new Map();
  const d = git(['diff', '-M', '--relative', '--name-status', base, 'HEAD']);
  if (d.code === 0) for (const l of d.out.split('\n')) { const [s, from, to] = l.split('\t'); if (s?.startsWith('R') && to) moved.set(from, to); }
  return citedTokens(spec).filter((t) => existsAt(git, base, t) && !existsAt(git, 'HEAD', t)).map((t) => ({ ...t, now: moved.get(t.token) || null }));
}
