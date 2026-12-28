// The newest push to this branch whose whole CI run passed. Comparing with it, and not with the commit before the push, means a
// change whose tests failed (or whose waiting run was replaced by a newer push) is still tested by the next run.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const isAncestor = (a, b) => { try { execFileSync('git', ['merge-base', '--is-ancestor', a, b], { stdio: 'ignore' }); return true; } catch { return false; } };

/** @param {{ head_sha: string, run_number: number }[]} runs successful runs of this branch */
export function pickBase(runs, head, ancestor = isAncestor) {
  const newest = [...runs].sort((a, b) => b.run_number - a.run_number)[0]?.head_sha;
  if (!newest || !/^[0-9a-f]{40}$/.test(newest)) return { why: 'no earlier run of this branch has passed' };
  if (newest === head) return { why: 'this commit has already passed; it is run again in full' };
  return ancestor(newest, head) ? { base: newest } : { why: 'the last commit that passed is not part of this history' };
}

/** True when a newer commit of the branch has already passed (and deployed): an older run started again must not deploy over it. */
export function isSuperseded(runs, head, ancestor = isAncestor) {
  return runs.some((r) => r.head_sha !== head && ancestor(head, r.head_sha));
}

async function passedRuns() {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_TOKEN } = process.env;
  const q = new URLSearchParams({ branch: GITHUB_REF_NAME, event: 'push', status: 'success', per_page: '50' });
  const res = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/actions/workflows/ci.yml/runs?${q}`, { headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} when asked for earlier runs`);
  return (await res.json()).workflow_runs;
}
const head = () => execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

export const lastGoodRun = async () => pickBase(await passedRuns(), head());

if (import.meta.main) {
  const old = isSuperseded(await passedRuns(), head());
  if (old) console.log('::notice::A newer commit of this branch has already been deployed, so this older run does not deploy.');
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `superseded=${old}\n`);
}
