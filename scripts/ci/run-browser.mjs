// Runs one parallel browser job of the plan and records how many tests it ran. Nothing goes through a shell.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { patterns, testEnv, testsPerFile } from './plan.mjs';

const { BROWSER = '', SHARD = '' } = process.env;
const plan = JSON.parse(fs.readFileSync('ci-plan/plan.json', 'utf8'));
const files = plan.jobs[BROWSER]?.[Number(SHARD) - 1];
if (!files?.length) throw new Error('the plan has no such job'); // without file names Playwright would run everything
const report = 'ci-count/report.json';
fs.mkdirSync('ci-count', { recursive: true });
const run = spawnSync('pnpm', ['exec', 'playwright', 'test', `--project=${BROWSER}`, '--reporter=list,json', ...patterns(files)],
  { stdio: 'inherit', env: { ...process.env, ...testEnv(plan), CI: '1', PLAYWRIGHT_JSON_OUTPUT_NAME: report } });
const tests = Object.values(testsPerFile(JSON.parse(fs.readFileSync(report, 'utf8')))[BROWSER]).reduce((a, b) => a + b, 0);
fs.rmSync(report);
fs.writeFileSync(`ci-count/${BROWSER}-${SHARD}.json`, JSON.stringify({ browser: BROWSER, shard: Number(SHARD), tests }));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${BROWSER} ${SHARD}/${plan.jobs[BROWSER].length}: ${tests} tests\n`);
process.exit(run.status ?? 1);
