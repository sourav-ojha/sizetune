// Pure helpers for `deliver preflight`: a read-only look at what usually stops a delivery run on a real machine, before it starts.
// Nothing here runs a command or writes a file; deliver.mjs gathers the facts and passes them in.

// `git worktree list --porcelain` -> [{ path, branch|null, detached, prunable }]
export function parseWorktrees(text) {
  const out = [];
  let cur = null;
  for (const line of String(text || '').split('\n')) {
    if (line.startsWith('worktree ')) { cur = { path: line.slice(9), branch: null, detached: false, prunable: false }; out.push(cur); }
    else if (!cur) continue;
    else if (line.startsWith('branch ')) cur.branch = line.slice(7).replace(/^refs\/heads\//, '');
    else if (line === 'detached') cur.detached = true;
    else if (line.startsWith('prunable')) cur.prunable = true;
  }
  return out;
}

// Claude Code deny rules that would stop the commands a delivery run depends on. `docs` are parsed settings files [{ file, json }].
const NEEDS = [
  { re: /\bgit\s+(push|checkout|switch|commit|fetch|branch|merge|worktree)\b/i, why: 'a git command the run uses' },
  { re: /\bgh\s+(pr|api|repo)\b/i, why: 'a gh command the run uses' },
  { re: /\bnode\b.*deliver\.mjs|\bdeliver\b/i, why: 'the delivery helper itself' },
];
export function denyHits(docs) {
  const hits = [];
  for (const { file, json } of docs) {
    const deny = json && json.permissions && Array.isArray(json.permissions.deny) ? json.permissions.deny : [];
    for (const rule of deny) {
      if (typeof rule !== 'string') continue;
      const n = NEEDS.find((x) => x.re.test(rule));
      if (n) hits.push({ file, rule: rule.slice(0, 120), why: n.why });
    }
  }
  return hits;
}

// The scopes of one account in `gh auth status` output: the named account, else the active one, else the first. null = not shown (for
// example a fine-grained token), so nothing can be said about them.
export function tokenScopes(text, account) {
  const blocks = String(text || '').split(/(?=Logged in to \S+ account )/).filter((b) => b.startsWith('Logged in to '));
  const named = (b) => (b.match(/^Logged in to \S+ account (\S+)/) || [])[1];
  const b = account ? blocks.find((x) => named(x)?.toLowerCase() === account.toLowerCase()) : blocks.find((x) => /Active account: true/.test(x)) || blocks[0];
  const m = b?.match(/Token scopes: (.+)/);
  return m && !/^none$/i.test(m[1].trim()) ? m[1].split(',').map((x) => x.replace(/['"\s]/g, '')).filter(Boolean) : null;
}

// One finding: level 'problem' stops a run, 'warn' will probably cost time, 'info' is context.
export const finding = (level, topic, msg, fix) => ({ level, topic, msg, ...(fix ? { fix } : {}) });

export function loadFinding(load1, cpus) {
  if (!Number.isFinite(load1) || !(cpus >= 1)) return null;
  return load1 > cpus
    ? finding('warn', 'machine', `load average ${load1.toFixed(1)} is above the ${cpus} CPU cores: timing-sensitive checks can fail for no reason`, 'close other heavy jobs, or mark slow local_checks advisory so CI is the gate')
    : null;
}
