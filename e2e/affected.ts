// Lets CI limit the tests that visit every page to the pages a change can affect (scripts/ci/select.mjs, docs/ci.md).
// Without E2E_PAGES, which is how everybody runs the suite locally, nothing is limited.
const list = (name: string): string[] | null => (process.env[name] ? (JSON.parse(process.env[name]) as string[]) : null);
const limit = list('E2E_PAGES');
const added = list('E2E_NEW_PAGES') ?? [];
const NOT_FOUND = '/404/';

/** True when a test that opens these pages has to run. A test in one of these files without this check always runs. */
export const affects = (...pages: string[]) => !limit || pages.some((p) => limit.includes(p));

/** The affected ones of `pages`. */
export const onlyAffected = (pages: string[]) => pages.filter((p) => affects(p));

/** Like onlyAffected for a list meant to hold every page: a page the list does not have yet is added when it is new or the only thing that changed. */
export const pagesToVisit = (pages: string[], missing: string) => [
  ...pages.filter((p) => affects(p === missing ? NOT_FOUND : p)),
  ...new Set([...(limit ?? []), ...added].filter((p) => p !== NOT_FOUND && !pages.includes(p))),
];
