// A failed daily run is written to one GitHub issue: opened the first time, added to while it stays open.
export const TITLE = 'Daily full test run failed on dev';

/** @param {{ api: (method: string, path: string, body?: object) => Promise<any>, runId: string, attempt: string, commit: string, runUrl: string }} input */
export async function reportFailure({ api, runId, attempt, commit, runUrl }) {
  const failed = [];
  for (let page = 1; ; page++) {
    const { jobs } = await api('GET', `/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100&page=${page}`);
    failed.push(...jobs.filter((j) => j.conclusion && !['success', 'skipped', 'neutral'].includes(j.conclusion)).map((j) => `- ${j.name} (${j.conclusion})`));
    if (jobs.length < 100) break;
  }
  const body = [`Commit: ${commit || 'not known, the run stopped before it was read'}`, `Run: ${runUrl}`, '', 'Failed jobs:', ...(failed.length ? failed : ['- none reported by GitHub, see the run'])].join('\n');
  // Listed, not searched: GitHub's search index lags behind, which would open a second issue.
  let open;
  for (let page = 1; !open; page++) {
    const issues = await api('GET', `/issues?state=open&creator=${encodeURIComponent('github-actions[bot]')}&per_page=100&page=${page}`);
    open = issues.find((i) => i.title === TITLE && !i.pull_request);
    if (issues.length < 100) break;
  }
  if (open) { await api('POST', `/issues/${open.number}/comments`, { body }); return `added to issue ${open.number}`; }
  const made = await api('POST', '/issues', { title: TITLE, body: `${body}\n\nLater failures are added here while this issue is open. Close it when the run passes again.` });
  return `opened issue ${made.number}`;
}

if (import.meta.main) {
  const { GITHUB_API_URL, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_TOKEN, COMMIT = '' } = process.env;
  const api = async (method, path, body) => {
    const res = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}${path}`, { method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} to ${method} ${path}`);
    return res.json();
  };
  console.log(await reportFailure({ api, runId: GITHUB_RUN_ID, attempt: GITHUB_RUN_ATTEMPT, commit: COMMIT, runUrl: `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` }));
}
