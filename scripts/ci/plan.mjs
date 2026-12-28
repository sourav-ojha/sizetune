// First CI step: which tests does this run need, and over how many parallel jobs? Writes ci-plan/plan.json, the step outputs and
// the run summary. Input comes only from the environment (see suite.yml); file names never reach a shell.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { lastGoodRun } from './last-good.mjs';

export const BROWSERS = ['chrome', 'firefox', 'webkit'];
/** Tests per job. Measured on GitHub in December 2026: about 1.0 s a test in Chrome and Firefox and 1.4 s in WebKit, so a job tests for 4 to 5 minutes. */
const PER_JOB = { chrome: 270, firefox: 270, webkit: 160 };
const MAX_JOBS = 6;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

/** `git diff --name-status -z --no-renames`: a rename arrives as the old path deleted and the new path added. */
export function parseChanges(z) {
  const t = z.split('\0');
  if (t.pop() !== '' || t.length % 2) throw new Error('the list of changed files is not readable');
  return t.flatMap((x, i) => (i % 2 ? [] : [{ status: x, path: t[i + 1] }]));
}

/** Tests of a Playwright JSON report: `{ chrome: { 'e2e/x.spec.ts': 12 }, ... }`. */
export function testsPerFile(report) {
  const out = Object.fromEntries(BROWSERS.map((b) => [b, {}]));
  const visit = (suite) => {
    suite.suites?.forEach(visit);
    suite.specs?.forEach((s) => s.tests.forEach((t) => { const files = out[t.projectName]; files[`e2e/${s.file}`] = (files[`e2e/${s.file}`] ?? 0) + 1; }));
  };
  report.suites.forEach(visit);
  return out;
}

/**
 * Shares whole files out over the jobs of a browser, the largest first, each to the job with the fewest tests so far. Playwright's own
 * --shard cuts the alphabetical list, which puts the slow e2e/ui files together in the last job (6.2 minutes against 2.5 in the first).
 */
export function split(files, perJob) {
  const names = Object.keys(files).sort((a, b) => files[b] - files[a] || (a < b ? -1 : 1));
  const jobs = Array.from({ length: Math.min(MAX_JOBS, names.length, Math.ceil(sum(files) / perJob)) }, () => ({ files: [], tests: 0 }));
  for (const f of names) {
    const job = jobs.reduce((a, b) => (b.tests < a.tests ? b : a));
    job.files.push(f);
    job.tests += files[f];
  }
  return jobs;
}

/** Playwright's file arguments are patterns: these match one file each. */
export const patterns = (files) => files.map((f) => `${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

/** The environment of a plan's tests: a limited run names the pages, a full run names none. */
export function testEnv(plan) {
  return {
    PW_ALL_BROWSERS: '1', PW_NO_BUILD: '1',
    ...(plan.newPages.length ? { E2E_NEW_PAGES: JSON.stringify(plan.newPages) } : {}),
    ...(plan.mode === 'some' ? { E2E_PAGES: JSON.stringify(plan.pages) } : {}),
  };
}

/** One unsplit run, listed only: what the parallel jobs have to add up to. */
function list(plan) {
  const out = execFileSync('pnpm', ['exec', 'playwright', 'test', '--list', '--reporter=json', ...patterns(plan.specs)], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...testEnv(plan) }, stdio: ['ignore', 'pipe', 'inherit'] });
  return testsPerFile(JSON.parse(out.slice(out.indexOf('{'))));
}

/** The commit to compare with, or a reason why there is none. */
async function comparison(event) {
  if (event === 'pull_request') {
    // GitHub checks out the pull request merged into its target: the first parent is the target.
    const parents = git('rev-list', '--parents', '-n', '1', 'HEAD').trim().split(' ').slice(1);
    return parents.length === 2 ? { base: parents[0] } : { why: 'the pull request is not checked out as a merge' };
  }
  if (event === 'push') return lastGoodRun();
  return { why: `a run started by "${event}" has nothing to compare with` };
}

const html = (s) => s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Names come from the pull request, so they are shown as plain text inside <pre>: no Markdown, HTML or control characters. */
const block = (lines, max = 500) => `<pre>\n${lines.slice(0, max).map(html).join('\n')}${lines.length > max ? `\n... and ${lines.length - max} more` : ''}\n</pre>\n`;

export function summary(plan) {
  const what = { documents: 'No tests: only documents or agent files changed.', all: 'Every browser test runs.', some: plan.specs.length ? `${plan.specs.length} browser test files run.` : 'No browser test is affected. The unit, page and ads tests run.' }[plan.mode];
  const parts = [`## Test plan\n\n${what}\n`, `### Reason\n\n${block(plan.reasons, 100)}`];
  if (plan.specs.length) parts.push(`### Chosen browser tests\n\n${block(plan.specs)}`);
  if (plan.pages.length) parts.push(`The tests that visit every page are limited to these pages:\n\n${block(plan.pages)}`);
  if (plan.matrix.length) parts.push(`### Tests and jobs per browser\n\n| Browser | Tests | Jobs |\n|---|---|---|\n${BROWSERS.map((b) => `| ${b} | ${plan.counts[b]} | ${plan.matrix.filter((m) => m.browser === b).length} |`).join('\n')}\n`);
  parts.push(`### Changed files (${plan.changes.length})\n\n${plan.changes.length ? block(plan.changes.map((c) => `${c.status}  ${c.path}`)) : 'Not compared.\n'}`);
  return parts.join('\n');
}

/**
 * Decides the plan. `load` brings in the selection, so a selection that cannot even start still ends in a full run (ER-1).
 * @param {{ full: string, z: string|undefined, why?: string, root: string, load?: () => Promise<any>, tests?: (plan: any) => Record<string, Record<string, number>> }} input
 */
export async function makePlan({ full, z, why, root, load = () => import('./select.mjs'), tests = list }) {
  let changes = [];
  let documentsOnly = false;
  let picked;
  try {
    if (z !== undefined) changes = parseChanges(z); // before the selection, so the summary has the files even when that fails
    const { onlyDocuments, selectTests, everything } = await load();
    documentsOnly = onlyDocuments(changes);
    picked = full ? everything([full], z === undefined ? [] : newPagesOf(selectTests, root, changes)) : z === undefined ? everything([why]) : selectTests({ root, changes });
  } catch (e) {
    picked = { mode: 'all', reasons: [...(full ? [full] : []), `the selection failed: ${e?.message ?? e}`], specs: [], pages: [], newPages: [] };
    documentsOnly = false;
  }
  let files = Object.fromEntries(BROWSERS.map((b) => [b, {}]));
  if (picked.mode === 'all' || picked.specs.length) {
    files = tests(picked);
    if (picked.mode === 'some' && !sum(files.chrome)) {
      picked = { ...picked, mode: 'all', reasons: ['the chosen files hold no Chrome test'], specs: [], pages: [] };
      files = tests(picked);
    }
    if (!sum(files.chrome) || (picked.mode === 'all' && BROWSERS.some((b) => !sum(files[b])))) throw new Error('a browser has no tests');
  }
  const jobs = Object.fromEntries(BROWSERS.map((b) => [b, split(files[b], PER_JOB[b]).map((j) => j.files)]));
  return {
    ...picked, changes, jobs, deploy: !documentsOnly,
    counts: Object.fromEntries(BROWSERS.map((b) => [b, sum(files[b])])),
    matrix: BROWSERS.flatMap((browser) => jobs[browser].map((_, i) => ({ browser, shard: i + 1, total: jobs[browser].length }))),
  };
}
const newPagesOf = (select, root, changes) => { try { return select({ root, changes }).newPages; } catch { return []; } };

if (import.meta.main) {
  const { FULL_REASON = '', GITHUB_EVENT_NAME: event = '', GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  let z;
  let why;
  try {
    const c = await comparison(event);
    why = c.why;
    if (c.base) z = git('diff', '--name-status', '-z', '--no-renames', c.base, 'HEAD');
  } catch (e) { why = `the changed files could not be read: ${e?.message ?? e}`; }
  const plan = await makePlan({ full: FULL_REASON, z, why, root: process.cwd() });
  fs.mkdirSync('ci-plan', { recursive: true });
  fs.writeFileSync('ci-plan/plan.json', JSON.stringify(plan, null, 1));
  const outputs = { mode: plan.mode, browsers: String(plan.matrix.length > 0), matrix: JSON.stringify({ include: plan.matrix }), counts: JSON.stringify(plan.counts), deploy: String(plan.deploy) };
  if (GITHUB_OUTPUT) fs.appendFileSync(GITHUB_OUTPUT, Object.entries(outputs).map(([k, v]) => `${k}=${v}\n`).join(''));
  if (GITHUB_STEP_SUMMARY) fs.appendFileSync(GITHUB_STEP_SUMMARY, summary(plan));
  console.log(outputs);
}
