# CI: what runs, when and why

Three workflows start tests; all of them call `.github/workflows/suite.yml`, which tests one commit and never deploys.

| Workflow | When | What |
|---|---|---|
| `ci.yml` | every pull request, every push to `dev` or `main` | affected tests; everything for `main` |
| `retarget.yml` | the base of a pull request is changed to `main` | everything |
| `daily.yml` | 06:30 UTC (12:00 noon in India) and by hand | everything, on the latest `dev` |

`verify` in `ci.yml` is the one required check. It always reports, also when nothing had to run.

## The suite

`plan` chooses the tests and builds the site once. `static` (type check, page and privacy checks, ads tests), `unit` (2 jobs) and the browser jobs then run side by side on that build. `result` passes only when every job the plan needed succeeded and the browser jobs together ran exactly as many tests as one unsplit run lists. The numbers are in the run summary.

Type check, unit tests, page checks and ads tests always run in full. Only the browser tests are selected.

Firefox and WebKit jobs run in Playwright's own container image, which has the browsers and their system packages. Its tag follows the installed `@playwright/test`, so an update of that package needs nothing else. Chrome jobs use the Chrome of the GitHub runner.

## How browser tests are selected

`scripts/ci/select.mjs`, tested by `tests/ci-select.test.ts`:

1. **Files to pages** (`site-map.mjs`): follows the imports of every page, including dynamic imports, workers, styles, file patterns and guides.
2. **Pages to test files** (`spec-map.mjs`): reads the addresses each test file opens, from its text, the helpers it calls and the data it loops over (also from other files and JSON). The default is the safe one: a test file always runs, with the reason in the summary, when
   - an address cannot be read to its end (built by a call, reassigned, from a package, a class or a re-export);
   - a `page`, `context`, `browser` or `request` object goes somewhere the reader cannot follow (a list, an object, a class, a helper with a destructured parameter, a package);
   - it calls something of another test file that cannot be read, uses `test.extend` or an unknown fixture, or imports a file that registers hooks;
   - it opens no address at all.
3. Test files that visit every page (`axe`, `tools-hub`, `katex-only-on-latex-page`) are limited to the affected pages through `e2e/affected.ts`. Without `E2E_PAGES` they run in full, as they do locally.

Every browser test runs when:

- a file cannot be placed (configuration, dependencies, CI files, test helpers, fixtures, `public/`, anything new and unknown) or was deleted or renamed;
- a source file is used by more than 12 pages;
- an import in the site cannot be followed;
- the selection fails or finds nothing for a site change, or there is no commit to compare with;
- the target is `main`, or it is the daily run.

Documents and agent files (`*.md` in the root, `docs/`, `QA/`, `AUDIT/`, `.product/`, `.claude/`, `.agents/`, `.growth/`, `skills-lock.json`) need no tests and no deploy.

Known limit: Tailwind builds one stylesheet from all files, so a class added in one tool changes a file that every page loads. The selection does not count this; the daily run and the run for `main` cover it.

## Writing tests

- Before adding a test, name the bug that would make it fail. Leave it out when the type check already finds that bug, when another test does, or when it only repeats a sentence, a list or a constant of the source. Do not test that something never built, or removed, is absent.

Browser tests:


- Name the address in the test: `page.goto('/x/')`, a table of addresses, or a helper's argument. Export helpers and tables directly from their file and pass `page` as a plain argument. A test that cannot be read always runs, and `tests/ci-select.test.ts` fails and names it, so that you notice.
- `// GOOD TEST` marks a test that caught a real bug in the product (pull requests, CI and local runs of December 2026). Do not delete or weaken one without a replacement that fails on the same bug.
- After a click that opens another page, wait for its address with `toHaveURL`. The selection cannot see where a click, a form or markup set by the test leads, and does not report it.
- Put `@chromium-only` in the title of a test whose result cannot depend on the browser: a request without a page, static HTML, the text of a list. It then runs in Chrome only. Anything that decodes, draws, downloads, focuses or drags stays in all three: every real bug CI found in December 2026 was in Firefox or WebKit.
- In a file that imports `e2e/affected.ts`, a test outside the loop needs `affects(...)` with every page it opens. Without it the test always runs.

## What a push is compared with

A pull request is compared with its target branch. A push to `dev` is compared with the last push to `dev` whose whole run passed, not with the commit just before it. A push whose tests failed, or whose waiting run GitHub replaced by a newer one, is therefore tested again by the next push, and staging never gets a change whose tests did not pass.

Runs of one branch wait for each other. An older run started again by hand does not deploy to staging over a newer one. For production there is no such check, as before: do not re-run an old run of `main`.

## Daily run

It starts only from the workflow on `main`, so changes to `daily.yml` need a release. It calls the suite of `dev`, so that workflow and scripts match. A failure opens the issue "Daily full test run failed on dev"; later failures are added to it as comments while it is open. It uses no cache: a scheduled run would save its caches for `main`, where the production deploy restores them, and this run executes code of `dev`. Pull requests and pushes keep the pnpm cache.

GitHub switches schedules off after 60 days without activity in the repository.

## Changing the split

`PER_JOB` in `scripts/ci/plan.mjs` sets how many tests one job gets. The account runs about 20 jobs at once; a full run uses 15 browser jobs plus 4 others. `playwright` in the job log prints the time of each test.

The unit tests are split by file over two jobs. The longest files (`tests/verify-privacy.test.ts` and the two halves of `tests/verify-html*.test.ts`) check a changed copy of the whole site in every test; when one of them becomes the longest wait again, split that file rather than adding a job.

## Release branches

A pull request into `main` must come from `release/<date>-<time>`, the name `pnpm release:prod` gives. The job `release-branch` fails any other name, and `verify` with it. When a pull request is moved to `main` later, this is checked only at its next commit.

## Moving a pull request to `main`

GitHub does not start `ci.yml` when only the base changes. `retarget.yml` then runs everything and reports it as "full suite for main / result"; the older `verify` stays as it was until the next commit. Look at both before merging. A push to `main` runs everything again before production deploys.
