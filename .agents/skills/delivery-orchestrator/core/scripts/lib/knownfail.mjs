// Known failures: a committed list of local-check failures a project has already proven fail on its base branch, so the same failure
// is proven once, not once per PR. Pure; no I/O. The helper reads the file from origin/<base> (reviewed and merged), never from the
// branch under test, so a feature cannot list its own failure.
//
// An entry matches a failing local check only when EVERY failing line of that run is one the entry lists (so a new failure in the
// same check still blocks), it has not expired, and its evidence commit is on the base branch. Expired entries fail loudly.
import crypto from 'node:crypto';
// The committed list. It waives local checks, so a change to it is held for a person like the config file.
export const KNOWN_FAILURES_PATH = '.product/known-failures.json';
const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = new Set(['id', 'check', 'lines', 'evidence', 'first_seen', 'owner', 'expires', 'note']);
const MAX_ENTRIES = 50; const MAX_LINES = 20; const MAX_RUN_LINES = 200; const MAX_LINE = 200;

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g; // eslint-disable-line no-control-regex
// ● is Jest's heading for a failing test; it also heads console output and warnings, which are not failures.
const FAILISH = /(?:\bfail(?:ed|ure|ing|s)?\b|✖|✘|✕|✗|×|^\s*●(?!\s*(?:console\b|[a-z ]*warning\b))|\bnot ok\b|\bassertionerror\b|\berror\b)/i;
// One line of a runner's output as a stable string: lower case; only volatile parts are folded (durations, absolute paths, line:col,
// long hex ids), so a different test name, file or count is a different line. A line over the cap keeps its start plus a hash of the
// whole, so two long lines that differ late are still different.
export function normLine(l) {
  const t = String(l).replace(ANSI, '').toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s?(?:ms|µs|us|ns|secs?|seconds?|s)\b/g, '<t>')
    .replace(/(^|[\s(=])\/[^\s:'")]+/g, '$1<p>')
    .replace(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,}\b/g, '<h>')
    .replace(/:\d+(?::\d+)?\b/g, ':#')
    .replace(/\s+/g, ' ').trim()
    .replace(/^([✘✓]) \d+ (?=\[|\S+\.[cm]?[jt]sx?:)/, '$1 '); // Playwright's running index
  return t.length > MAX_LINE ? `${t.slice(0, MAX_LINE - 10)}~${crypto.createHash('sha1').update(t).digest('hex').slice(0, 8)}` : t;
}
// A line that states how many tests failed ("fail 2", "1 failing", "Tests: 1 failed", "failures: 3"). A run must print one, and an entry must list
// it (counts are not folded), so a new failure changes the count and blocks; a run that prints no count cannot be shown complete.
export const COUNT = /\bfail(?:ed|ing|ures?|s)?\b\W{0,4}\d|\d\W{0,4}\bfail(?:ed|ing|ures?|s)?\b/;
// A marker list is never complete, so a run is also judged by number: the failing tests read from it must be at least as many as it
// counts. A count line, a file line or a heading is not a test. One test printed twice (retry, summary, path > name) counts once.
const MARK = /^(?:(?:[✖✘✕✗×●]|not ok\b(?: \d+)?(?: -)?)\s*|fail\s+(?!\d))/;
const NOT_A_TEST = /^(?:✖ failing tests:?|fail\s+(?:[^\s>›]+\s+)?[^\s>›]*(?:\/|\.[cm]?[jt]sx?\b)[^\s>›]*(?: \(<t>\))?)$/;
const COUNT_LINE = /^\W*\d+\s+(?:tests?\s+)?fail/;
// Runners print one failure in more than one form (✕ and ●, × and FAIL), so count each form on its own and take the largest.
const family = (l) => (l[0] === '●' || l[0] === '✖' ? l[0] : l[0] === 'n' || l[0] === 'f' ? l.slice(0, 3) : '✕');
function failingTests(lines) {
  const seen = new Map();
  for (const l of lines) {
    if (!MARK.test(l) || NOT_A_TEST.test(l) || COUNT_LINE.test(l)) continue;
    const name = l.replace(MARK, '').replace(/\(retry #\d+\)|\(<t>\)|[─-]{2,}\s*$/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const f = family(l);
    seen.set(f, (seen.get(f) || new Set()).add(name));
  }
  return Math.max(0, ...[...seen.values()].map((x) => x.size));
}
function failureCount(lines) {
  let n = 0;
  for (const l of lines) {
    if ((MARK.test(l) && !COUNT_LINE.test(l)) || /\b(?:suites?|test files|snapshots?)\b/.test(l)) continue;
    const m = l.match(COUNT_VALUE);
    if (m) n = Math.max(n, Number(m[1] ?? m[2]));
  }
  return n;
}
// COUNT only detects; this reads the whole number.
const COUNT_VALUE = /(\d+)\W{0,4}\bfail(?:ed|ing|ures?|s)?\b|\bfail(?:ed|ing|ures?|s)?\b\W{0,4}(\d+)/;
// A line made of placeholders and punctuation says nothing about which failure it is.
const specific = (n) => COUNT.test(n) || n.replace(/<[a-z]+>|[^a-z]/g, '').length >= 12;
// The distinct normalised failing lines of a run, or null when there are too many to judge (a wholesale failure is never "known").
export function failLines(output) {
  const set = new Set();
  for (const l of String(output ?? '').split('\n')) if (FAILISH.test(l)) { const n = normLine(l); if (n) set.add(n); }
  return set.size > MAX_RUN_LINES ? null : [...set].sort();
}

const real = (s) => { const [y, m, d] = String(s).split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
// Strict parse: { entries, errors }. Any error makes the whole file unusable (fail loudly, never half-read).
export function parseRegistry(text) {
  const errors = []; const entries = [];
  let o;
  try { o = JSON.parse(text); } catch { return { entries, errors: ['not valid JSON'] }; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.version !== 1 || !Array.isArray(o.failures) || Object.keys(o).some((k) => !['version', 'failures'].includes(k))) return { entries, errors: ['expected {"version": 1, "failures": [...]}'] };
  if (o.failures.length > MAX_ENTRIES) errors.push(`at most ${MAX_ENTRIES} entries`);
  const seen = new Set();
  o.failures.slice(0, MAX_ENTRIES).forEach((e, i) => {
    const at = `failures[${i}]`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) return errors.push(`${at}: not an object`);
    for (const k of Object.keys(e)) if (!KEYS.has(k)) errors.push(`${at}: unknown key "${k}"`);
    if (typeof e.id !== 'string' || !ID.test(e.id)) errors.push(`${at}.id: lower-case letters, digits, . _ - (max 64)`); else if (seen.has(e.id)) errors.push(`${at}.id: duplicate "${e.id}"`); else seen.add(e.id);
    if (typeof e.check !== 'string' || !e.check.trim() || e.check.length > 80) errors.push(`${at}.check: the local check's name`);
    if (!Array.isArray(e.lines) || !e.lines.length || e.lines.length > MAX_LINES || e.lines.some((l) => typeof l !== 'string' || !l.trim() || l.length > MAX_LINE || !specific(normLine(l)))) errors.push(`${at}.lines: 1 to ${MAX_LINES} failing lines, each naming the failure (at least 12 letters beyond numbers, paths and times) and at most ${MAX_LINE} characters`);
    if (typeof e.evidence !== 'string' || !/^[0-9a-f]{7,40}$/i.test(e.evidence)) errors.push(`${at}.evidence: a commit sha on the base branch where it fails`);
    for (const k of ['first_seen', 'expires']) if (typeof e[k] !== 'string' || !DAY.test(e[k]) || !real(e[k])) errors.push(`${at}.${k}: YYYY-MM-DD`);
    if (typeof e.owner !== 'string' || !e.owner.trim() || e.owner.length > 80) errors.push(`${at}.owner: who will fix it`);
    if (e.note !== undefined && (typeof e.note !== 'string' || e.note.length > 300)) errors.push(`${at}.note: text up to 300 characters`);
    if (!errors.length) entries.push({ id: e.id, check: e.check, lines: [...new Set(e.lines.map(normLine))], evidence: e.evidence.toLowerCase(), first_seen: e.first_seen, owner: e.owner, expires: e.expires });
  });
  return errors.length ? { entries: [], errors } : { entries, errors };
}

// Judge one failing local check. lines: failLines() of its output; today: YYYY-MM-DD; onBase: (sha) => bool (evidence is on the base).
// known: every failing line is covered by live entries -> non-blocking. expired: entries that would have covered a line but ran out.
// Anything else: blocking, with the lines nothing covers.
export function judge(entries, check, lines, today, onBase = () => true) {
  const mine = entries.filter((e) => e.check === check);
  if (!mine.length) return { known: [], expired: [], uncovered: lines ?? [], reason: null };
  if (!lines || !lines.length) return { known: [], expired: [], uncovered: lines ?? [], reason: lines ? 'no failing line could be read, so a known failure cannot be proven' : 'too many failing lines to be a known failure' };
  if (!lines.some((l) => COUNT.test(l))) return { known: [], expired: [], uncovered: lines, reason: 'the runner printed no failure count, so a known failure cannot be shown complete' };
  const live = mine.filter((e) => e.expires >= today && onBase(e.evidence));
  const dead = mine.filter((e) => !live.includes(e));
  const covered = new Set(live.flatMap((e) => e.lines));
  const uncovered = lines.filter((l) => !covered.has(l));
  const read = failingTests(lines); const counted = failureCount(lines);
  if (!uncovered.length && (!counted || read < counted)) return { known: [], expired: [], uncovered: lines, reason: 'fewer failing tests could be read than the run counts, so a new one may be hidden' };
  const expired = dead.filter((e) => e.expires < today && uncovered.some((l) => e.lines.includes(l))).map((e) => e.id);
  const off = dead.filter((e) => e.expires >= today && uncovered.some((l) => e.lines.includes(l))).map((e) => e.id);
  const known = live.filter((e) => lines.some((l) => e.lines.includes(l))).map((e) => e.id);
  const reason = expired.length ? `known failure ${expired.join(', ')} expired` : off.length ? `known failure ${off.join(', ')} has evidence that is not on the base branch` : null;
  return { known: uncovered.length ? [] : known, expired, uncovered, reason };
}
