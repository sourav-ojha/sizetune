// Which mistakes keep coming back. Pure: turns the kept review findings and the lesson events of a repository into patterns with a
// count and a state. The files are read and written by deliver.mjs. A pattern is the name of one mistake that one check could catch.
import crypto from 'node:crypto';
import { FEATURE_ID } from './queue.mjs';

export const REPEATS = 3; // "more than two times": seen in this many different features
export const SOURCES = ['ci', 'run', 'person']; // besides "review", which comes from the kept findings
export const LIFECYCLE = ['propose', 'decide', 'fixed'];
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+){1,7}$/; // two words at least: "tests" or "bug" would group unlike mistakes
export const isPattern = (s) => typeof s === 'string' && s.length <= 60 && NAME.test(s);

export const findingId = (x) => crypto.createHash('sha256').update([x.pr, x.head, x.file, x.title].map((v) => String(v ?? '')).join('\n')).digest('hex').slice(0, 10);

const time = (x) => Date.parse(x.ts);
const TEXT = ['kind', 'event', 'pattern', 'finding', 'feature', 'source', 'title', 'file', 'severity', 'fix', 'where', 'verdict', 'by', 'note', 'ref', 'head'];
const usable = (x) => x && typeof x === 'object' && !Array.isArray(x) && Number.isFinite(time(x)) && TEXT.every((k) => x[k] == null || typeof x[k] === 'string') && (x.pr == null || typeof x.pr === 'number')
  && (!(x.kind === 'review-finding' || x.event === 'seen') || (FEATURE_ID.test(x.feature || '') && !!x.title));
const features = (list) => new Set(list.map((s) => s.feature)).size;

// Lines of a JSON-lines file; a damaged line is skipped.
export function parseLines(text) {
  return String(text).split('\n').filter(Boolean).flatMap((l) => { try { const o = JSON.parse(l); return usable(o) ? [o] : []; } catch { return []; } });
}

// { patterns: [{ pattern, state, count, total, seen, proposal, decision, fix }], unlabelled: [finding with id] }
// States: watching (fewer than REPEATS features), due (propose a fix), proposed (the user decides), approved (fix not delivered yet),
// declined (watched again from zero), fixed, came_back (seen again after the fix).
export function fold(findings, events) {
  const label = new Map();
  for (const e of events) if (e.event === 'label' && isPattern(e.pattern)) label.set(e.finding, e.pattern);
  const by = new Map();
  const add = (pattern, s) => { if (!by.has(pattern)) by.set(pattern, []); by.get(pattern).push(s); };
  const unlabelled = []; const byId = new Map();
  for (const x of findings) {
    if (x.kind !== 'review-finding') continue;
    const id = findingId(x); const pattern = label.get(id) || (isPattern(x.pattern) ? x.pattern : null);
    if (!byId.has(id) || (pattern && !byId.get(id).pattern)) byId.set(id, { x, pattern }); // the same report recorded twice counts once
  }
  for (const [id, { x, pattern }] of byId) {
    if (pattern) add(pattern, { ts: x.ts, feature: x.feature, source: 'review', title: x.title, file: x.file });
    else unlabelled.push({ id, ...x });
  }
  for (const e of events) if (e.event === 'seen' && isPattern(e.pattern)) add(e.pattern, { ts: e.ts, feature: e.feature, source: e.source, title: e.title });
  const life = new Map();
  for (const e of events) if (LIFECYCLE.includes(e.event) && isPattern(e.pattern)) {
    if (!by.has(e.pattern)) by.set(e.pattern, []); // a recorded fix is never lost, also when its findings were given another name
    if (!life.has(e.pattern)) life.set(e.pattern, {});
    const l = life.get(e.pattern); l.event = e.event; l[e.event] = e;
    if (e.event === 'fixed') l.fixedWhere = l.propose?.where; // of the proposal this fix delivered, not of a later one
  }
  const patterns = [...by].map(([pattern, seen]) => {
    seen.sort((a, b) => time(a) - time(b));
    const last = life.get(pattern) || {};
    const since = last.event === 'fixed' ? last.fixed : last.event === 'decide' && last.decide.verdict === 'declined' ? last.decide : null;
    // Only features not seen before the fix (or the decline) count: an open finding of an old one is reported again on each new commit.
    const old = new Set(since ? seen.filter((s) => time(s) <= time(since)).map((s) => s.feature) : []);
    const fresh = seen.filter((s) => !old.has(s.feature));
    const count = features(fresh);
    let state = count >= REPEATS ? 'due' : 'watching';
    if (last.event === 'propose') state = 'proposed';
    else if (last.event === 'decide' && last.decide.verdict === 'approved') state = 'approved';
    else if (last.event === 'fixed') state = count ? 'came_back' : 'fixed';
    else if (last.event === 'decide' && state !== 'due') state = 'declined';
    const e = last;
    return {
      pattern, state, count, total: features(seen), seen,
      ...(e.propose ? { proposal: { fix: e.propose.fix, where: e.propose.where } } : {}),
      ...(e.decide ? { decision: { verdict: e.decide.verdict, by: e.decide.by, note: e.decide.note } } : {}),
      ...(e.fixed ? { fix: { ref: e.fixed.ref, ts: e.fixed.ts, where: e.fixedWhere } } : {}),
    };
  });
  patterns.sort((a, b) => b.count - a.count || (a.pattern < b.pattern ? -1 : 1));
  return { patterns, unlabelled };
}

// A fix belongs in the shared skills once a second product shows the same mistake. repos: [{ key, patterns, events }].
// Returns every pattern fixed in some product: waiting (one product only), due (a second one has it), done (recorded with "shared").
export function shared(repos) {
  const out = new Map();
  for (const r of repos) for (const p of r.patterns) {
    if (!out.has(p.pattern)) out.set(p.pattern, { pattern: p.pattern, fixed_in: [], seen_in: [], ref: null });
    const o = out.get(p.pattern);
    if (p.total) o.seen_in.push(r.key);
    if (p.fix) o.fixed_in.push(r.key);
    if (p.fix?.where === 'skill') o.ref = p.fix.ref; // the fix was made in the shared skills already
  }
  for (const r of repos) for (const e of r.events) if (e.event === 'shared' && out.has(e.pattern)) out.get(e.pattern).ref = e.ref;
  return [...out.values()].filter((o) => o.fixed_in.length).map((o) => ({ ...o, state: o.ref ? 'done' : new Set([...o.seen_in, ...o.fixed_in]).size > 1 ? 'due' : 'waiting' }));
}

// What a person has to look at, for the end of a run; null when there is nothing. Findings without a name are mentioned beside it only.
export function attention({ patterns, unlabelled }, sharedList = []) {
  const names = (s) => patterns.filter((p) => p.state === s).map((p) => p.pattern);
  const o = { due: names('due'), came_back: names('came_back'), proposed: names('proposed'), approved: names('approved'), shared_due: sharedList.filter((s) => s.state === 'due').map((s) => s.pattern) };
  const out = Object.fromEntries(Object.entries(o).filter(([, v]) => v.length));
  if (!Object.keys(out).length) return null;
  return { ...out, ...(unlabelled.length ? { unlabelled: unlabelled.length } : {}) };
}
