// Pure queue logic for the delivery-orchestrator skill. No I/O except reading spec files in discover().
import fs from 'node:fs';
import path from 'node:path';

export const FEATURE_ID = /^FEATURE-\d+$/;

// Allowed state transitions. Anything else throws: the state file cannot jump from "queued" to "merged".
export const TRANSITIONS = {
  queued: ['building', 'skipped', 'blocked'],
  building: ['built', 'blocked', 'awaiting_human'], // awaiting_human: a budget hold only (deliver hold --kind budget)
  built: ['pr_open', 'blocked'],
  pr_open: ['ci_passed', 'ci_failed', 'fixing', 'awaiting_human', 'blocked'], // fixing: deliver sync met a merge conflict
  ci_failed: ['fixing', 'pr_open', 'blocked', 'awaiting_human'], // pr_open: deliver recheck or sync; awaiting_human: a repeated review finding, or the convergence stop (deliver hold --kind no_progress)
  verify_failed: ['fixing', 'blocked', 'awaiting_human'], // awaiting_human: the convergence stop only
  fixing: ['pr_open', 'blocked', 'awaiting_human'], // awaiting_human: a budget hold only
  ci_passed: ['merged', 'queued', 'verified', 'verify_failed', 'pr_open', 'fixing', 'awaiting_human', 'blocked'], // awaiting_human: also a verification budget hold (U48)
  verified: ['merged', 'queued', 'pr_open', 'awaiting_human', 'blocked'],
  awaiting_human: ['merged', 'queued', 'skipped', 'pr_open', 'building', 'fixing', 'ci_passed'], // building/fixing/ci_passed: deliver unhold after a budget hold
  blocked: ['skipped', 'pr_open', 'merged', 'queued'], // pr_open: deliver retry after a hand fix; merged: a person merged its PR; queued: it merged PR 1 of a several-PR feature
  merged: [],
  skipped: ['queued'], // queued: only revive() uses it, for a dependent skipped because a dependency died
};
// queued from ci_passed/verified/awaiting_human/blocked: only advancePart() uses it, when a PR of a several-PR feature (parts_total > 1) merged and more remain.
export const ACTIVE = ['building', 'built', 'pr_open', 'ci_passed', 'ci_failed', 'fixing', 'verified', 'verify_failed'];
export const FAILED = ['blocked'];

// A person's anti-gaming override counts only for the exact commit it was given on (any later push voids it) and only for the
// G-ids it was given for: every id in `hitIds` must be in f.override_ids. `hitIds` must be an array.
export function overrideValid(f, headSha, hitIds) {
  if (!(f && f.override_note && f.override_sha && headSha && f.override_sha === headSha)) return false;
  if (!Array.isArray(hitIds) || !Array.isArray(f.override_ids)) return false;
  return hitIds.every((id) => f.override_ids.includes(id));
}

export function transition(item, to, reason) {
  if (!(TRANSITIONS[item.state] || []).includes(to)) throw new Error(`${item.id}: cannot go from "${item.state}" to "${to}"`);
  item.state = to;
  if (reason !== undefined) item.reason = String(reason);
  item.history = [...(item.history || []), { ts: new Date().toISOString(), state: to, ...(reason ? { reason: String(reason).slice(0, 200) } : {}) }];
  return item;
}

// Minimal frontmatter reader: top-level "key: value" lines only.
export function frontmatter(text) {
  const m = String(text).replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].replace(/^["']|["']$/g, '').trim();
  }
  return out;
}

export function parseDeps(v) {
  if (!v) return [];
  return String(v).replace(/^\[|\]$/g, '').split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
}

export function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'feature';
}

// Reads <dir>/FEATURE-NNN.md (strict names). Returns every spec with its status; callers filter.
export function discover(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`features directory not found: ${dir}`);
  const out = [];
  for (const f of fs.readdirSync(dir).sort()) {
    const m = f.match(/^(FEATURE-\d+)\.md$/);
    if (!m) continue;
    const full = path.join(dir, f);
    if (fs.lstatSync(full).isSymbolicLink()) continue; // never follow links out of the folder
    out.push({ file: full, ...specInfo(m[1], fs.readFileSync(full, 'utf8')) });
  }
  return out;
}

export function specInfo(id, text) {
  const fm = frontmatter(text);
  const title = (text.match(/^#\s+(.+)$/m) || [, id])[1].trim().replace(/^([\s\S]{100})[\s\S]*$/u, '$1');
  return { id, title, status: (fm.status || '').toLowerCase(), delivery: (fm.delivery || 'none').toLowerCase(), opportunity: fm.opportunity || '', deps: parseDeps(fm.depends_on), ...(/^[1-9]\d{0,8}$/.test(fm.issue || '') ? { issue: Number(fm.issue) } : {}) };
}

// Ready specs, ordered so a feature comes after the ones it depends on (ties: id order).
// A dependency must be in the queue, or already implemented; anything else is an error the user should see before the run starts.
export function buildQueue(specs, { only, limit, plan } = {}) {
  const byId = new Map(specs.map((s) => [s.id, s]));
  if (only?.length) for (const id of only) if (!byId.has(id)) throw new Error(`--only names ${id}, which is not in the features directory`);
  let pick = specs.filter((s) => s.status === 'ready' && s.delivery !== 'complete' && (!only?.length || only.includes(s.id)));
  const inQueue = new Set(pick.map((s) => s.id));
  // A build plan adds dependencies the approved specs do not carry (the spec files stay as approved). A plan dependency is held to the same rule.
  const fromPlan = new Map();
  if (plan) pick = pick.map((s) => { const x = (plan.features.get(s.id)?.depends_on ?? []).filter((d) => !s.deps.includes(d)); if (!x.length) return s; fromPlan.set(s.id, new Set(x)); return { ...s, deps: [...s.deps, ...x] }; });
  for (const s of pick) {
    for (const d of s.deps) {
      if (!FEATURE_ID.test(d)) throw new Error(`${s.id}: depends_on has invalid id "${d}"`);
      const dep = byId.get(d);
      if (!inQueue.has(d) && !(dep && (dep.status === 'implemented' || dep.status === 'validated'))) throw new Error(`${s.id} depends on ${d}${fromPlan.get(s.id)?.has(d) ? ' (the build plan\'s depends_on)' : ''}, which is neither in this queue nor implemented`);
    }
  }
  const cur = new Map(pick.map((s) => [s.id, s])); // the copies with the plan's dependencies, not the specs they came from
  const ordered = [];
  const seen = new Set();
  const visiting = new Set();
  const visit = (s) => {
    if (seen.has(s.id)) return;
    if (visiting.has(s.id)) throw new Error(`dependency cycle through ${s.id}`);
    visiting.add(s.id);
    for (const d of s.deps) if (inQueue.has(d)) visit(cur.get(d));
    visiting.delete(s.id);
    seen.add(s.id);
    ordered.push(s);
  };
  for (const s of pick) visit(s);
  pick = plan?.order.length ? byPlanOrder(ordered, plan.order, inQueue) : ordered;
  if (limit && pick.length > limit) pick = pick.slice(0, limit);
  const keep = new Set(pick.map((s) => s.id));
  return pick.map((s) => {
    const pf = plan?.features.get(s.id);
    return { id: s.id, file: s.file, title: s.title, deps: s.deps.filter((d) => keep.has(d) || !inQueue.has(d)), state: 'queued', fix_rounds: 0, history: [], ...(s.issue ? { issue: s.issue } : {}), ...(pf?.hold ? { plan_hold: pf.hold } : {}), ...(pf?.note ? { plan_note: pf.note } : {}), ...(pf?.prs > 1 ? { parts_total: pf.prs, part: 1, ...(pf.parts.length ? { part_scopes: pf.parts } : {}) } : {}) };
  });
}

// The plan's order is a priority, not a promise: a feature never comes before a dependency still in the queue, and a feature the plan
// ranks high pulls the dependencies it needs up with it. Of the features whose dependencies are placed, the best ranked goes next;
// features the plan does not list follow, in their old dependency order.
function byPlanOrder(ordered, order, inQueue) {
  const rank = new Map(order.map((id, i) => [id, i]));
  const base = new Map(ordered.map((s, i) => [s.id, i]));
  const eff = new Map(ordered.map((s) => [s.id, rank.has(s.id) ? rank.get(s.id) : order.length + base.get(s.id)]));
  for (let moved = true; moved;) { moved = false; for (const s of ordered) for (const d of s.deps) if (inQueue.has(d) && eff.get(d) > eff.get(s.id)) { eff.set(d, eff.get(s.id)); moved = true; } }
  const left = [...ordered].sort((a, b) => eff.get(a.id) - eff.get(b.id) || base.get(a.id) - base.get(b.id));
  const out = [];
  const done = new Set();
  while (left.length) {
    const i = left.findIndex((s) => s.deps.every((d) => done.has(d) || !inQueue.has(d)));
    if (i < 0) throw new Error(`dependency cycle through ${left[0].id}`); // buildQueue already rejected cycles; this keeps a bug from looping
    const [s] = left.splice(i, 1);
    out.push(s); done.add(s.id);
  }
  return out;
}

// Next feature to work on, never built on a missing base. A feature whose dependency is blocked or skipped is skipped with the
// reason: nothing will merge it unless a person revives it by hand. A feature whose dependency is held for a person
// (awaiting_human: not authorised, T3, a hold path, a budget cap) keeps waiting as queued, because the person may merge or release
// that PR and the feature should then proceed in the same run; `waiting` lists them.
export function pickNext(q) {
  revive(q);
  const active = q.features.find((f) => ACTIVE.includes(f.state));
  if (active) return { item: active, resume: true };
  // A several-PR feature whose earlier PR merged goes before anything else: its next PR builds on what just merged.
  const nextPart = q.features.find((f) => f.state === 'queued' && (f.part || 1) > 1);
  if (nextPart) return { item: nextPart, resume: false };
  for (const f of q.features) {
    if (f.state !== 'queued') continue;
    const unmerged = f.deps.map((d) => q.features.find((x) => x.id === d)).filter((d) => d && d.state !== 'merged');
    const dead = unmerged.find((d) => ['blocked', 'skipped'].includes(d.state));
    if (dead) { transition(f, 'skipped', `dependency ${dead.id} is ${dead.state}, not merged`); f.skip_dep = dead.id; continue; }
    if (unmerged.length) continue; // still queued (it comes first in order) or held for a person: wait
    return { item: f, resume: false };
  }
  return { item: null };
}

// A dependent skipped because its dependency died (skip_dep) comes back to queued once that dependency is not blocked or skipped any
// more (a person merged its PR or revived it with `deliver retry`), chains included. A feature skipped by hand has no skip_dep and
// is never revived. Returns the revived ids.
export function revive(q) {
  const out = [];
  for (let changed = true; changed;) {
    changed = false;
    for (const f of q.features) {
      if (f.state !== 'skipped' || !f.skip_dep) continue;
      const d = q.features.find((x) => x.id === f.skip_dep);
      if (!d || ['blocked', 'skipped'].includes(d.state)) continue;
      const via = f.skip_dep;
      delete f.skip_dep;
      transition(f, 'queued', `dependency ${via} is ${d.state}, no longer blocked`);
      out.push(f.id);
      changed = true;
    }
  }
  return out;
}

// Queued features that wait on a person: a dependency is held (awaiting_human) or is itself waiting this way. [{ id, on: [dependency ids] }].
// A dependency that is merely queued or being worked on is ordinary ordering, not a wait, and is not listed.
export function waiting(q) {
  const byId = new Map(q.features.map((f) => [f.id, f]));
  const memo = new Map();
  const isWaiting = (f) => {
    if (memo.has(f.id)) return memo.get(f.id);
    memo.set(f.id, false); // a cycle cannot loop
    const w = f.state === 'queued' && f.deps.some((d) => { const x = byId.get(d); return x && x.state !== 'merged' && (x.state === 'awaiting_human' || isWaiting(x)); });
    memo.set(f.id, w);
    return w;
  };
  const out = [];
  for (const f of q.features) {
    if (!isWaiting(f)) continue;
    const on = f.deps.filter((d) => { const x = byId.get(d); return x && x.state !== 'merged' && (x.state === 'awaiting_human' || isWaiting(x)); });
    out.push({ id: f.id, on });
  }
  return out;
}

export function runStop(q) {
  if (q.stop) return q.stop;
  let streak = 0;
  for (const f of [...q.features].reverse()) {
    // A convergence hold (Phase 4) is a failure too: a fix loop that repeated itself; any other hold waits for a person and ends the streak.
    if (f.state === 'blocked' || (f.state === 'awaiting_human' && f.hold_kind === 'no_progress')) streak++;
    else if (f.state === 'merged' || f.state === 'awaiting_human' || f.parts_done?.length) break; // a several-PR feature with a PR in is progress
  }
  if (streak >= q.max_failures) return `circuit breaker: ${streak} features blocked or held without progress in a row`;
  return null;
}

// Paths whose change must be looked at by a person: a feature agent must not be able to edit the checks that gate it.
export const CI_PATHS = [/^\.github\//i, /^\.circleci\//i, /^\.gitlab-ci\.ya?ml$/i, /^Jenkinsfile$/i, /^azure-pipelines\.ya?ml$/i, /^\.buildkite\//i, /(^|\/)CODEOWNERS$/i];
export const touchesCi = (files) => files.filter((f) => CI_PATHS.some((re) => re.test(f)));

export function summarize(q) {
  const by = {};
  for (const f of q.features) (by[f.state] ||= []).push(f);
  return by;
}
