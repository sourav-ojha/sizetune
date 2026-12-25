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

// One finding: level 'problem' stops a run, 'warn' will probably cost time, 'info' is context.
export const finding = (level, topic, msg, fix) => ({ level, topic, msg, ...(fix ? { fix } : {}) });

export function loadFinding(load1, cpus) {
  if (!Number.isFinite(load1) || !(cpus >= 1)) return null;
  return load1 > cpus
    ? finding('warn', 'machine', `load average ${load1.toFixed(1)} is above the ${cpus} CPU cores: timing-sensitive checks can fail for no reason`, 'close other heavy jobs, or mark slow local_checks advisory so CI is the gate')
    : null;
}
