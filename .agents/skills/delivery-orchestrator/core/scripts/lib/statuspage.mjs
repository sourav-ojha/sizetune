// The delivery status page: one pinned GitHub issue, rendered from the specs on the base branch, the run's queue and open pull
// requests. Pure functions, no I/O. The page may be public, so it shows spec titles (already in the repository) and fixed phrases,
// never a reason, log or review text from this machine.
import { ACTIVE, FEATURE_ID } from './queue.mjs';

export const TITLE = 'Delivery status';
export const MARKER = '<!-- delivery-status:v1 -->';
const MAX_BODY = 60000; // GitHub refuses a body over 65,536 characters
const RECENT = 10;

const STEP = {
  building: 'being built', built: 'built, pull request next', pr_open: 'checks running', ci_failed: 'fixing failed checks',
  fixing: 'fixing what checks or review found', ci_passed: 'checks passed, review or merge next', verified: 'verified, merge next', verify_failed: 'fixing what verification found',
};
const HOLD = {
  review: 'review findings remain after the allowed fix rounds', budget: 'its budget is used up', no_progress: 'the fixes stopped making progress',
  antigaming: 'it changes tests or checks in a way a person must look at', infra_limit: 'the test services kept failing', verification: 'it could not be verified safely',
};
// Reasons the helper itself writes; anything else gets the general phrase.
const HOLD_REASON = [
  [/^T3 work/, 'high-risk change (sign-in, data, migrations or public API)'],
  [/^the change touches CI or ownership files/, 'it changes files that always need a person'],
  [/^the build plan says a person reviews/, 'the build plan asks for your review'],
  [/^merging was not authorised|is a protected branch in this project/, 'ready; merging is yours in this project'],
];
const holdText = (f) => HOLD[f.hold_kind] || HOLD_REASON.find(([re]) => re.test(f.reason || ''))?.[1] || 'it needs your decision';

// Free text as inert markdown: no markup, HTML, mention, issue reference or link comes out of a spec title.
export const plain = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').trim().replace(/^([\s\S]{100})[\s\S]*$/u, '$1')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\\`*_[\]()|~!$]/g, '\\$&')
  .replace(/@/g, '@\u200b').replace(/#/g, '#\u200b').replace(/\bGH-/gi, '$&\u200b').replace(/:\/\//g, ':\u200b//').replace(/\bwww\./gi, 'www\u200b.');

const num = (id) => Number(id.replace(/\D/g, ''));

// `git log -p -U0 -G'^delivery:'` output (see deliver.mjs) -> Map id -> { date, pr }, from the newest commit that set
// `delivery: complete` in that spec. The PR number is the "(#N)" a squash merge puts at the end of the subject.
export function parseDelivered(log) {
  const out = new Map();
  for (const chunk of String(log).split('\u0001').slice(1)) {
    const nl = chunk.indexOf('\n');
    const [date, subject = ''] = (nl === -1 ? chunk : chunk.slice(0, nl)).split('\u0002');
    const pr = Number(/\(#(\d{1,9})\)\s*$/.exec(subject)?.[1]) || null;
    let id = null;
    for (const line of nl === -1 ? [] : chunk.slice(nl).split('\n')) {
      if (line.startsWith('diff --git ')) id = null;
      else if (line.startsWith('+++ ')) id = /\/(FEATURE-\d+)\.md"?\s*$/.exec(line)?.[1] || null;
      else if (id && !out.has(id) && /^\+delivery:\s*["']?complete["']?\s*$/i.test(line)) out.set(id, { date, pr });
    }
  }
  return out;
}

// specs: [{ id, title, status, delivery, deps }] on the base; features: the queue's features (or []); prs: Map id -> PR number for open
// PRs of features that are not in the queue (a feature whose spec is not on the base shows as its id only); delivered: parseDelivered(). What the base says is delivered wins over an old queue.
export function sort({ specs, features = [], prs = new Map(), delivered = new Map() }) {
  const g = { waiting: [], building: [], next: [], specifying: [], delivered: [] };
  const queue = new Map(features.map((f) => [f.id, f]));
  const byId = new Map(specs.map((s) => [s.id, s]));
  const order = [...features.map((f) => f.id), ...specs.map((s) => s.id).sort((a, b) => num(a) - num(b))];
  for (const id of new Set(order)) {
    const s = byId.get(id); const f = queue.get(id);
    if (s?.status === 'superseded') continue;
    const row = { id, title: s?.title || '', onBase: !!s, pr: f?.pr?.number || prs.get(id) || null };
    const parts = f && (f.parts_total || 1) > 1 ? ` (part ${f.part || 1} of ${f.parts_total})` : '';
    if (['implemented', 'validated'].includes(s?.status) || s?.delivery === 'complete' || f?.state === 'merged') g.delivered.push({ ...row, pr: delivered.get(id)?.pr || row.pr, date: delivered.get(id)?.date || '' });
    else if (f?.state === 'awaiting_human') g.waiting.push({ ...row, note: holdText(f) + parts });
    else if (f?.state === 'blocked') g.waiting.push({ ...row, note: `stopped; the run's report says why${parts}` });
    else if (f && ACTIVE.includes(f.state)) g.building.push({ ...row, note: STEP[f.state] + parts });
    else if (!f && row.pr) g.building.push({ ...row, note: 'pull request open' });
    else if (s?.status === 'draft') g.specifying.push(row);
    else if (f?.state === 'skipped') g.next.push({ ...row, note: 'skipped in this run' });
    else if (f || s?.status === 'ready') g.next.push({ ...row, note: [s?.delivery === 'partial' ? 'partly delivered' : '', (s?.deps || f?.deps || []).filter((d) => FEATURE_ID.test(d) && !['implemented', 'validated'].includes(byId.get(d)?.status) && queue.get(d)?.state !== 'merged').map((d) => `after ${d}`).join(', ')].filter(Boolean).join(', ') + parts });
  }
  g.delivered.sort((a, b) => b.date.localeCompare(a.date) || num(b.id) - num(a.id));
  return g;
}

export function render(groups, { web, base, dir, now }) {
  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  const line = (r) => `- ${r.onBase ? `[${r.id}](${web}/blob/${enc(base)}/${enc(dir)}/${r.id}.md)` : r.id}${r.title ? ` ${plain(r.title)}` : ''}${r.note ? `: ${r.note}` : ''}${r.pr ? ` ([PR ${r.pr}](${web}/pull/${r.pr}))` : ''}${r.date ? `, ${r.date}` : ''}`;
  const n = (k) => groups[k].length;
  const build = (cap) => {
    const list = (rows) => [...rows.slice(0, cap).map(line), ...(rows.length > cap ? [`- and ${rows.length - cap} more`] : [])];
    const out = [MARKER, `**${n('waiting')} waiting for you · ${n('building')} being built · ${n('next')} next · ${n('delivered')} delivered**`, '',
      '_Written by the delivery queue after every step. Edits here are overwritten; close this issue to stop the updates._'];
    const sec = (title, rows, empty) => { if (rows.length || empty) out.push('', `## ${title}`, '', ...(rows.length ? list(rows) : [empty])); };
    sec('Waiting for you', groups.waiting, 'Nothing.');
    sec('Being built', groups.building, 'Nothing right now.');
    sec('Next', groups.next, 'No approved feature is waiting.');
    sec('Being specified', groups.specifying);
    sec('Delivered', groups.delivered.slice(0, RECENT), 'Nothing yet.');
    if (n('delivered') > RECENT) out.push('', `<details><summary>${n('delivered') - RECENT} earlier</summary>`, '', ...list(groups.delivered.slice(RECENT)), '', '</details>');
    out.push('', `_Last change: ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC_`);
    return out.join('\n');
  };
  let cap = 400; let body = build(cap);
  while (body.length > MAX_BODY && cap > 5) { cap = Math.floor(cap / 2); body = build(cap); }
  return body;
}

// The same page apart from its time stamp (GitHub may change line endings and trailing space).
const bare = (b) => String(b ?? '').replace(/\r\n/g, '\n').replace(/\n_Last change: [^\n]*_\s*$/, '').trim();
export const same = (a, b) => bare(a) === bare(b);

// The page's issue among the issues this login opened: title and marker match; an open one before a closed one, then the oldest. Never an issue somebody else opened.
export const findIssue = (issues) => (Array.isArray(issues) ? issues : []).filter((i) => i && Number.isInteger(i.number) && i.title === TITLE && String(i.body || '').startsWith(MARKER)).sort((a, b) => (b.state === 'OPEN') - (a.state === 'OPEN') || a.number - b.number)[0] || null;
