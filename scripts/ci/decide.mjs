// Last CI step: did everything this change needed really pass? A job may be skipped only when the plan says it is not needed.
import fs from 'node:fs';
import path from 'node:path';

const BROWSERS = ['chrome', 'firefox', 'webkit'];
const parse = (s) => { try { return JSON.parse(s); } catch { return undefined; } };

/**
 * @param {{ needs: Record<string, { result: string, outputs?: Record<string, string> }>, full: boolean, counts: { browser: string, shard: number, tests: number }[] }} input
 * @returns {{ problems: string[], table: { browser: string, planned: number, ran: number, jobs: number }[] }} no problems = passed
 */
export function decide({ needs, full, counts }) {
  const plan = needs.plan;
  if (plan?.result !== 'success') return { problems: [`plan: ${plan?.result ?? 'missing'}`], table: [] };
  const out = plan.outputs ?? {};
  const planned = parse(out.counts);
  const jobs = parse(out.matrix)?.include;
  if (!['documents', 'some', 'all'].includes(out.mode) || !['true', 'false'].includes(out.browsers) || !['true', 'false'].includes(out.deploy) || !Array.isArray(jobs) || !BROWSERS.every((b) => Number.isInteger(planned?.[b]))) return { problems: ['plan: its result is not readable'], table: [] };

  const problems = [];
  if (full && out.mode !== 'all') problems.push(`plan: a full run was asked for, but the plan is "${out.mode}"`);
  const tests = out.mode !== 'documents';
  const browsers = out.browsers === 'true';
  if (browsers !== jobs.length > 0 || browsers !== planned.chrome > 0 || (out.mode === 'all' && !browsers) || (!tests && browsers)) problems.push('plan: it contradicts itself about the browser tests');
  for (const [name, needed] of [['static', tests], ['unit', tests], ['browsers', browsers]]) {
    const result = needs[name]?.result ?? 'missing';
    if (result !== (needed ? 'success' : 'skipped')) problems.push(`${name}: ${result}${needed ? '' : ' (not needed)'}`);
  }
  const table = !browsers ? [] : BROWSERS.map((browser) => {
    const own = jobs.filter((j) => j.browser === browser);
    const expected = own.length;
    // A run started again can have another split; the counts of its earlier attempt are still there and do not belong to this plan.
    const parts = counts.filter((c) => c.browser === browser && own.some((j) => j.shard === c.shard));
    const ran = parts.reduce((n, c) => n + c.tests, 0);
    if (new Set(parts.map((c) => c.shard)).size !== expected || parts.length !== expected || ran !== planned[browser]) problems.push(`${browser}: ${ran} tests ran in ${parts.length} jobs, planned ${planned[browser]} in ${expected}`);
    return { browser, planned: planned[browser], ran, jobs: parts.length };
  });
  return { problems, table };
}

if (import.meta.main) {
  const dir = 'ci-count';
  const counts = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) : [];
  const { problems, table } = decide({ needs: JSON.parse(process.env.NEEDS), full: process.env.FULL === 'true', counts });
  const lines = [`## Result: ${problems.length ? 'failed' : 'passed'}\n`, ...problems.map((p) => `- ${p}`), ''];
  if (table.length) lines.push('| Browser | One unsplit run | Added up over the jobs | Jobs |', '|---|---|---|---|', ...table.map((t) => `| ${t.browser} | ${t.planned} | ${t.ran} | ${t.jobs} |`), '');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'));
  console.log(lines.join('\n'));
  if (problems.length) process.exit(1);
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'verdict=passed\n');
}
