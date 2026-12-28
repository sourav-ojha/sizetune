// FEATURE-081: the plan, the final `verify` decision, the commit a push is compared with, and the issue of the daily run.
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { makePlan, patterns, split, summary, testEnv, testsPerFile } from '../scripts/ci/plan.mjs';
import { decide } from '../scripts/ci/decide.mjs';
import { isSuperseded, pickBase } from '../scripts/ci/last-good.mjs';
import { TITLE, reportFailure } from '../scripts/ci/daily-issue.mjs';

const COUNTS = { chrome: 787, firefox: 783, webkit: 783 };
const MATRIX = Object.entries({ chrome: 3, firefox: 3, webkit: 5 }).flatMap(([browser, total]) => Array.from({ length: total }, (_, i) => ({ browser, shard: i + 1, total })));
const FILES = Object.fromEntries(Object.entries(COUNTS).map(([b, n]) => [b, { 'e2e/a.spec.ts': 300, 'e2e/b.spec.ts': 200, 'e2e/c.spec.ts': n - 500 }]));
const few = (n: number) => ({ chrome: { 'e2e/a.spec.ts': n }, firefox: { 'e2e/a.spec.ts': n }, webkit: { 'e2e/a.spec.ts': n } });
const plan = (o: object) => makePlan({ full: '', z: undefined, root: process.cwd(), tests: () => FILES, ...o });

describe('plan', () => {
  it('EC-5: with nothing to compare with, everything runs and the reason is given', async () => {
    expect(await plan({ why: 'no earlier run' })).toMatchObject({ mode: 'all', reasons: ['no earlier run'], deploy: true });
  });

  it('ER-1: when the selection cannot start or fails, everything runs and the reason is given', async () => {
    const r = await plan({ z: 'M\0docs/a.md\0', load: async () => { throw new Error('broken'); } });
    expect(r).toMatchObject({ mode: 'all', reasons: ['the selection failed: broken'], deploy: true, changes: [{ status: 'M', path: 'docs/a.md' }] });
    expect(await plan({ z: 'M\0half' })).toMatchObject({ mode: 'all', deploy: true });
  });

  it('AC-6: a full run ignores the changed files, except that documents alone do not deploy', async () => {
    expect(await plan({ full: 'into main', z: 'M\0docs/a.md\0' })).toMatchObject({ mode: 'all', reasons: ['into main'], deploy: false });
    expect((await plan({ full: 'into main', z: 'M\0src/components/QrTool.tsx\0' })).specs).toEqual([]);
  });

  it('AC-4: a limited run has jobs in all three browsers, and chosen files without a test run everything instead', async () => {
    const z = 'M\0src/components/QrTool.tsx\0';
    const r = await plan({ z, tests: () => few(20) });
    expect(r.matrix.map((m: { browser: string }) => m.browser)).toEqual(['chrome', 'firefox', 'webkit']);
    const empty = await plan({ z, tests: (p: { mode: string }) => (p.mode === 'some' ? few(0) : FILES) });
    expect(empty.mode).toBe('all');
    await expect(plan({ why: 'x', tests: () => ({ ...FILES, webkit: {} }) })).rejects.toThrow('a browser has no tests');
  });

  it('AC-11: every file goes to exactly one job, and the jobs have about the same number of tests', () => {
    const jobs = split({ 'e2e/a.spec.ts': 159, 'e2e/b.spec.ts': 76, 'e2e/c.spec.ts': 40, 'e2e/d.spec.ts': 35, 'e2e/e.spec.ts': 1 }, 160);
    expect(jobs).toEqual([{ files: ['e2e/a.spec.ts'], tests: 159 }, { files: ['e2e/b.spec.ts', 'e2e/c.spec.ts', 'e2e/d.spec.ts', 'e2e/e.spec.ts'], tests: 152 }]);
    expect(split({ 'e2e/a.spec.ts': 900 }, 160)).toHaveLength(1);
    expect(split({}, 160)).toEqual([]);
  });

  it('hands Playwright exact file names, and the page limit only for a limited run', () => {
    expect(patterns(['e2e/tool.spec.ts'])).toEqual(['e2e/tool\\.spec\\.ts$']);
    expect(testEnv({ mode: 'some', pages: ['/a/'], newPages: [] })).toMatchObject({ E2E_PAGES: '["/a/"]', PW_NO_BUILD: '1' });
    expect(testEnv({ mode: 'all', pages: [], newPages: ['/new/'] })).toEqual({ PW_ALL_BROWSERS: '1', PW_NO_BUILD: '1', E2E_NEW_PAGES: '["/new/"]' });
  });

  it('AC-13: the summary shows files, tests and reason, and a file name cannot add markup', () => {
    const text = summary({ mode: 'some', reasons: ['why'], specs: ['e2e/qr-tool.spec.ts'], pages: ['/qr/'], matrix: MATRIX, counts: COUNTS, changes: [{ status: 'A', path: 'src/</pre><img src=x>\n## fake' }] });
    for (const s of ['why', 'e2e/qr-tool.spec.ts', '/qr/', 'A  src/&lt;/pre&gt;&lt;img src=x&gt;\\u000a## fake']) expect(text).toContain(s);
  });
});

describe('verify', () => {
  const matrix = MATRIX;
  const outputs = { mode: 'all', browsers: 'true', deploy: 'true', matrix: JSON.stringify({ include: matrix }), counts: JSON.stringify(COUNTS) };
  const counts = matrix.map((m) => ({ ...m, tests: m.shard === 1 ? COUNTS[m.browser as keyof typeof COUNTS] : 0 }));
  const ok = { result: 'success' };
  const needs = { plan: { result: 'success', outputs }, static: ok, unit: ok, browsers: ok };
  const problems = (o: object, extra: object = {}) => decide({ needs: { ...needs, ...o }, full: false, counts, ...extra }).problems;
  const planned = (o: object) => ({ plan: { result: 'success', outputs: { ...outputs, ...o } } });
  const skipped = { result: 'skipped' };
  const none = { matrix: '{"include":[]}', browsers: 'false', counts: '{"chrome":0,"firefox":0,"webkit":0}' };

  it('passes when everything needed passed, and AC-5 when documents needed nothing', () => {
    expect(problems({}, { full: true })).toEqual([]);
    expect(problems({ ...planned({ ...none, mode: 'documents', deploy: 'false' }), static: skipped, unit: skipped, browsers: skipped }, { counts: [] })).toEqual([]);
    expect(problems({ ...planned({ ...none, mode: 'some' }), browsers: skipped }, { counts: [] })).toEqual([]);
  });

  it.each(['static', 'unit', 'browsers'])('AC-10: fails when %s failed, was cancelled or was skipped by mistake', (job) => {
    for (const result of ['failure', 'cancelled', 'skipped']) expect(problems({ [job]: { result } })).toEqual([`${job}: ${result}`]);
    expect(problems({ [job]: undefined })).toEqual([`${job}: missing`]);
  });

  it('AC-10: fails when the plan failed, is unreadable, contradicts itself or is smaller than asked for', () => {
    for (const result of ['failure', 'cancelled', 'skipped']) expect(problems({ plan: { result, outputs } })).toEqual([`plan: ${result}`]);
    for (const o of [{ mode: '' }, { mode: undefined }, { matrix: 'x' }, { counts: '{}' }, { browsers: '' }, { deploy: '' }]) expect(problems(planned(o)), JSON.stringify(o)).toEqual(['plan: its result is not readable']);
    expect(problems({ ...planned(none), browsers: skipped }, { counts: [] })).not.toEqual([]); // "all" without browser tests
    expect(problems({ ...planned({ ...none, mode: 'documents' }), static: skipped, unit: skipped, browsers: skipped }, { full: true, counts: [] })[0]).toContain('a full run was asked for');
  });

  it('AC-11: fails when the parallel jobs together ran another number of tests than one unsplit run', () => {
    expect(problems({}, { counts: counts.map((c) => (c.browser === 'webkit' && c.shard === 1 ? { ...c, tests: c.tests - 1 } : c)) })).toEqual(['webkit: 782 tests ran in 5 jobs, planned 783 in 5']);
    expect(problems({}, { counts: counts.slice(1) })[0]).toContain('chrome: 0 tests ran in 2 jobs');
    expect(problems({}, { counts: [...counts, counts[0]] })[0]).toContain('chrome:');
  });

  it('ignores the counts an earlier attempt with another split left behind', () => {
    expect(problems({}, { counts: [...counts, { browser: 'chrome', shard: 6, tests: 9 }] })).toEqual([]);
  });

  it('counts tests per browser in nested groups', () => {
    const t = (projectName: string) => ({ file: 'ui/a.spec.ts', tests: [{ projectName }] });
    expect(testsPerFile({ suites: [{ specs: [t('chrome'), t('webkit')], suites: [{ specs: [t('chrome')] }] }] })).toEqual({ chrome: { 'e2e/ui/a.spec.ts': 2 }, firefox: {}, webkit: { 'e2e/ui/a.spec.ts': 1 } });
  });
});

describe('a browser job', () => {
  it('ends with the exit code of Playwright, records its count, and refuses a job the plan does not have', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-browser-'));
    try {
      fs.mkdirSync(path.join(dir, 'ci-plan'));
      fs.writeFileSync(path.join(dir, 'ci-plan/plan.json'), JSON.stringify({ mode: 'all', pages: [], newPages: [], jobs: { chrome: [['e2e/a.spec.ts']] } }));
      const report = JSON.stringify({ suites: [{ specs: [{ file: 'a.spec.ts', tests: [{ projectName: 'chrome' }] }] }] });
      fs.writeFileSync(path.join(dir, 'pnpm'), `#!/bin/sh\nprintf '%s' '${report}' > "$PLAYWRIGHT_JSON_OUTPUT_NAME"\nexit "$FAKE_EXIT"\n`, { mode: 0o755 });
      const job = (exit: string, SHARD = '1') => spawnSync(process.execPath, [path.resolve('scripts/ci/run-browser.mjs')], { cwd: dir, env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, BROWSER: 'chrome', SHARD, FAKE_EXIT: exit, GITHUB_STEP_SUMMARY: '' } }).status;
      expect([job('0'), job('3')]).toEqual([0, 3]);
      expect(JSON.parse(fs.readFileSync(path.join(dir, 'ci-count/chrome-1.json'), 'utf8'))).toEqual({ browser: 'chrome', shard: 1, tests: 1 });
      expect(job('0', '2')).not.toBe(0);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('push to dev', () => {
  const sha = (c: string) => c.repeat(40);
  // History: a - b - c - d
  const ancestor = (x: string, y: string) => x <= y;
  const run = (c: string, run_number: number) => ({ head_sha: sha(c), run_number });

  it('compares with the last push that passed, so a failed push in between is tested again', () => {
    expect(pickBase([run('a', 1), run('b', 2)], sha('d'), ancestor)).toEqual({ base: sha('b') });
  });
  it('runs everything without such a commit, for a rewritten branch, and for a commit that is run again', () => {
    expect(pickBase([], sha('d'), ancestor)).toHaveProperty('why');
    expect(pickBase([run('a', 1), run('e', 5)], sha('d'), ancestor)).toHaveProperty('why');
    expect(pickBase([run('d', 4)], sha('d'), ancestor)).toHaveProperty('why');
  });
  it('does not let an older run started again deploy over a newer one', () => {
    expect(isSuperseded([run('c', 3)], sha('b'), ancestor)).toBe(true);
    expect(isSuperseded([run('b', 2), run('a', 1)], sha('b'), ancestor)).toBe(false);
  });
});

describe('daily issue', () => {
  it('AC-8: two failures in a row leave one open issue with both commits and their failed jobs', async () => {
    const issues: { number: number; title: string; body: string; comments: string[]; pull_request?: object }[] = [{ number: 1, title: TITLE, body: '', comments: [], pull_request: {} }];
    const api = async (method: string, path: string, body?: any) => {
      if (path.startsWith('/actions/')) return { jobs: [{ name: 'suite / webkit 2/5', conclusion: path.includes('/9/') ? 'timed_out' : 'failure' }, { name: 'suite / plan', conclusion: 'success' }, { name: 'issue', conclusion: null }] };
      if (method === 'GET') return issues;
      if (path === '/issues') { issues.push({ number: 2, comments: [], ...body }); return { number: 2 }; }
      issues.find((i) => path === `/issues/${i.number}/comments`)!.comments.push(body.body);
      return {};
    };
    await reportFailure({ api, runId: '8', attempt: '1', commit: 'aaa', runUrl: 'u' });
    await reportFailure({ api, runId: '9', attempt: '1', commit: 'bbb', runUrl: 'u' });
    expect(issues).toHaveLength(2);
    expect(issues[1].body).toContain('Commit: aaa');
    expect(issues[1].body).toContain('- suite / webkit 2/5 (failure)');
    expect(issues[1].body).not.toContain('suite / plan');
    expect(issues[1].comments).toEqual([expect.stringMatching(/Commit: bbb[\s\S]*- suite \/ webkit 2\/5 \(timed_out\)/)]);
  });
});

describe('workflows', () => {
  const read = (name: string) => parse(fs.readFileSync(`.github/workflows/${name}.yml`, 'utf8'));
  const steps = (w: any) => Object.values<any>(w.jobs).flatMap((j) => j.steps ?? []);

  // A scheduled run saves caches in the scope of `main`, which the production deploy restores; the daily run executes code of `dev`.
  it('the daily run saves no cache, other runs keep both', () => {
    const [daily, suite] = [read('daily'), read('suite')];
    expect(daily.jobs.suite.with.cache).toBe(false);
    expect(steps(daily).filter((s) => s.with?.cache || s.uses?.startsWith('actions/cache'))).toEqual([]);
    expect(suite.on.workflow_call.inputs.cache.default).toBe(true);
    const node = steps(suite).filter((s) => s.with?.cache);
    expect(node.length).toBeGreaterThan(0);
    for (const s of node) expect(s.with.cache).toBe("${{ inputs.cache && 'pnpm' || '' }}");
    const browsers = steps(suite).filter((s) => s.uses?.startsWith('actions/cache'));
    expect(browsers).toHaveLength(1);
    expect(browsers[0].if).toBe("matrix.browser != 'chrome' && inputs.cache");
    for (const name of ['ci', 'retarget']) for (const j of Object.values<any>(read(name).jobs)) expect(j.with ?? {}).not.toHaveProperty('cache');
  });

  it('AC-9, AC-10: verify always reports, and both deploys need it to have passed', () => {
    const { jobs } = read('ci');
    expect(jobs.verify.if).toBe('always()');
    for (const j of ['deploy-staging', 'deploy-production']) {
      expect(jobs[j].needs).toContain('verify');
      expect(jobs[j].if).toContain("!cancelled() && needs.verify.result == 'success'");
    }
  });

  /** The value of a workflow expression made of ==, !=, && and ||: the same in JavaScript, except that a missing value equals ''. */
  const evaluate = (text: string, context: object) => new Function(...Object.keys(context), `return ${text.replace(/^\$\{\{|\}\}$/g, '')}`)(...Object.values(context));

  it('AC-6: a pull request into main and a push to main run everything, others choose', () => {
    const { suite } = read('ci').jobs;
    const reason = (base_ref: string, ref: string) => evaluate(suite.with.full_reason, { github: { base_ref, ref } });
    expect(reason('main', 'refs/pull/1/merge')).toContain('into main');
    expect(reason('', 'refs/heads/main')).toContain('push to main');
    expect([reason('dev', 'refs/pull/1/merge'), reason('', 'refs/heads/dev')]).toEqual(['', '']);
  });

  it('AC-6: a pull request moved to main starts a full run, another edit does not', () => {
    const w = read('retarget');
    expect(w.on.pull_request.types).toEqual(['edited']);
    const starts = (changes: object, base_ref: string) => evaluate(w.jobs.full.if, { github: { base_ref, event: { changes } } });
    expect([starts({ base: {} }, 'main'), starts({ title: {} }, 'main'), starts({ base: {} }, 'dev')]).toEqual([true, false, false]);
    expect(w.jobs.full.uses).toBe('./.github/workflows/suite.yml');
    expect(w.jobs.full.with.full_reason).toBeTruthy();
  });

  it('AC-10: verify passes only for a suite that ended well and says "passed"', () => {
    const [step] = read('ci').jobs.verify.steps;
    expect(step.env).toEqual({ RESULT: '${{ needs.suite.result }}', VERDICT: '${{ needs.suite.outputs.verdict }}' });
    const status = (RESULT: string, VERDICT: string) => spawnSync('bash', ['-e', '-c', step.run], { env: { ...process.env, RESULT, VERDICT } }).status;
    expect(status('success', 'passed')).toBe(0);
    for (const [r, v] of [['success', ''], ['failure', 'passed'], ['cancelled', ''], ['skipped', ''], ['', '']]) expect(status(r, v), `${r}/${v}`).not.toBe(0);
  });

  it('only a release branch may go into main, and verify fails with any other', () => {
    const { jobs } = read('ci');
    const run = (step: any, env: object) => spawnSync('bash', ['-e', '-c', step.run], { env: { ...process.env, ...env } }).status;
    const [check] = jobs['release-branch'].steps;
    expect(jobs['release-branch'].if).toBeUndefined(); // skipped would not be "success"
    expect(check.env).toEqual({ BASE: '${{ github.base_ref }}', HEAD: '${{ github.head_ref }}' });
    for (const [BASE, HEAD] of [['main', 'release/20261225-134332'], ['dev', 'claude/some-name'], ['', '']]) expect(run(check, { BASE, HEAD }), `${HEAD} to ${BASE}`).toBe(0);
    for (const HEAD of ['claude/inspiring-allen-5ojwky', 'dev', 'release/', 'x/release/1', '']) expect(run(check, { BASE: 'main', HEAD }), HEAD).not.toBe(0);
    expect(jobs.verify.needs).toContain('release-branch');
    const last = jobs.verify.steps.at(-1);
    expect(last.env).toEqual({ BRANCH: '${{ needs.release-branch.result }}' });
    expect(['success', 'failure', 'cancelled', 'skipped'].map((BRANCH) => run(last, { BRANCH }) === 0)).toEqual([true, false, false, false]);
  });

  it('AC-10: the result job sees every other job, and the full-run request reaches the decision', () => {
    const { jobs, on } = read('suite');
    expect([...jobs.result.needs].sort()).toEqual(Object.keys(jobs).filter((j) => j !== 'result').sort());
    expect(jobs.result.if).toBe('always()');
    const decideStep = jobs.result.steps.find((s: any) => s.id === 'decide');
    expect(decideStep.run).toBe('node scripts/ci/decide.mjs');
    expect(decideStep.env.NEEDS).toBe('${{ toJSON(needs) }}');
    expect(['', 'why'].map((full_reason) => evaluate(decideStep.env.FULL, { inputs: { full_reason } }))).toEqual([false, true]);
    expect(jobs.plan.steps.find((s: any) => s.id === 'plan').env.FULL_REASON).toBe('${{ inputs.full_reason }}');
    expect(on.workflow_call.outputs.verdict.value).toBe('${{ jobs.result.outputs.verdict }}');
  });

  it('every part of the unit tests has a job', () => {
    const { unit } = read('suite').jobs;
    const parts: number[] = unit.strategy.matrix.part;
    expect(parts).toEqual(parts.map((_, i) => i + 1));
    expect(unit.steps.at(-1).run).toBe(`CI=1 pnpm test --shard=\${{ matrix.part }}/${parts.length}`);
  });

  it('AC-7: the daily run tests the commit of dev in every job, in full', () => {
    const { jobs } = read('daily');
    expect(jobs.commit.steps[0].with.ref).toBe('dev');
    expect(jobs.commit.outputs.sha).toBe('${{ steps.sha.outputs.sha }}');
    expect(jobs.suite.with.ref).toBe('${{ needs.commit.outputs.sha }}');
    expect(jobs.suite.with.full_reason).toBeTruthy();
    const checkouts = steps(read('suite')).filter((s) => s.uses?.startsWith('actions/checkout'));
    expect(checkouts).toHaveLength(Object.keys(read('suite').jobs).length);
    for (const s of checkouts) expect(s.with.ref).toBe('${{ inputs.ref }}');
  });
});
