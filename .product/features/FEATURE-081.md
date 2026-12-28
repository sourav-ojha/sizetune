---
type: feature-spec
id: FEATURE-081
title: Faster CI: test what changed, run everything daily and before a release
status: implemented
origin: intake
risk: elevated
depends_on:
delivery: complete
source_sha: none
---

# Faster CI: test what changed, run everything daily and before a release

## 1. Context and problem statement

Every pull request runs the whole pipeline, whatever it changes. The last 39 passing runs took a median of 15.6 minutes, and a recent one took 21. The owner wants pull requests tested on what they change, a full run every day, and a full run before every production release.

In 9 of the last 11 failed runs the only failing jobs were Firefox or WebKit. How many of those were real bugs and how many random was not checked.

## 2. Objective and expected behavior

A pull request into `dev` gets an answer in minutes because only the tests its change can affect run, split over parallel jobs. The complete suite runs every day at 12:00 noon India time on `dev`, and on every pull request into `main` and push to `main`.

## 3. Existing implementation analysis

- `.github/workflows/ci.yml` runs `verify` (one job) and `cross-browser` (two Firefox and three WebKit jobs) for every pull request and every push to `dev` or `main`.
- Measured in one `verify` run of 14.8 minutes: Chrome browser tests 10.8 minutes (787 tests, one at a time), unit tests 3 minutes, dependency install 9 seconds, site build 4 seconds. Splitting the browser tests is the main gain; more caching saves seconds.
- Each Firefox or WebKit job spends 20 to 50 seconds installing its browser. The pnpm store is already cached by `actions/setup-node`.
- `playwright.config.ts` builds the site again before the browser tests; `PW_NO_BUILD=1` skips that.
- `e2e/ui/axe.spec.ts` (159 tests) and `e2e/tools-hub.spec.ts` (76 tests) loop over every page, and are the first and third slowest files. A change to one tool needs only that tool's pages from them.
- Playwright's `--only-changed` follows imports of the test files. These tests open pages by address and import almost nothing from `src/`, so it would skip tests that are needed.
- `paths-ignore` skips the workflow for documents, so `verify` is never reported and `.product/delivery.json`, which requires `verify`, cannot confirm such a pull request.
- `deploy-staging` and `deploy-production` need `verify` and `cross-browser` to pass on the push.
- GitHub starts scheduled workflows only from the default branch, which is `main`.

## 4. Scope and non-goals

In scope: the CI workflow files, a script that picks the affected tests, small changes to the browser tests that loop over every page so they can be limited to some pages, caching, the daily run, and the CI documentation.

Non-goals: no test is deleted or weakened, no change to the site or to what is deployed, no paid or self-hosted runners, no change to GitHub branch protection settings.

## 5. Functional and technical requirements

| ID | Requirement |
|----|-------------|
| FR-1 | A pull request into any branch except `main` runs the type check, build, unit tests and HTML and privacy checks in full, and only the browser tests its changed files can affect. |
| FR-2 | A change to shared code, configuration, dependencies, CI files or test helpers, or to any file the selection cannot place, runs every browser test. |
| FR-3 | Affected browser tests run in Chrome, Firefox and WebKit. |
| FR-4 | A pull request that changes only documents or agent files reports `verify` as passed without running tests. |
| FR-5 | A pull request into `main` and a push to `main` run every test in every browser, with no path exceptions. |
| FR-6 | Every day at 12:00 noon India time (06:30 UTC) the complete suite runs on the latest `dev`, and it can also be started by hand. |
| FR-7 | A failed daily run opens one GitHub issue naming the commit and the failed jobs; while that issue is open, later failures are added to it. |
| FR-8 | A push to `dev` runs the same selection as a pull request, comparing with the commit before the push, and staging deploys only after it passes. |
| TR-1 | One final job named `verify` always reports, and passes only when every job the change needed has passed. |
| TR-2 | The browser tests are split over parallel jobs that reuse one site build. |
| TR-3 | Browser downloads are cached by Playwright version, and the pnpm store stays cached. |
| TR-4 | The selection follows the imports from each page to its components and code; it is not a hand-kept list of which file affects which page. |
| TR-5 | The run summary lists the changed files, the chosen tests and the reason. |
| TR-6 | Time targets, from start to `verify`: 6 minutes for a change to one tool, 10 minutes for a change that runs every browser test. |

## 6. Acceptance criteria

| ID | Requirement | Criterion |
|----|-------------|-----------|
| AC-1 | FR-1, TR-4 | **Given** a change only in `src/components/QrTool.tsx` **When** the selection runs **Then** it picks the QR page's own browser tests plus that page's accessibility and related-tools tests, and no other tool's tests |
| AC-2 | FR-2 | **Given** a change in `src/components/tool/Dropzone.tsx`, `src/layouts/`, `package.json`, `playwright.config.ts`, `e2e/ui/helpers.ts` or `.github/workflows/ci.yml` **When** the selection runs **Then** it picks every browser test |
| AC-3 | FR-2 | **Given** a changed file the selection does not recognise **When** it runs **Then** it picks every browser test and says which file caused that |
| AC-4 | FR-3 | **Given** a pull request that changes one tool **When** CI runs **Then** the chosen tests run in Chrome, Firefox and WebKit |
| AC-5 | FR-4, TR-1 | **Given** a pull request that changes only `.product/` or `docs/` files **When** CI runs **Then** `verify` passes within 2 minutes and no test job runs |
| AC-6 | FR-5 | **Given** a pull request into `main` that changes one document **When** CI runs **Then** every unit and browser test runs in all three browsers |
| AC-7 | FR-6 | **Given** the workflow is on `main` **When** 06:30 UTC comes or it is started by hand **Then** the complete suite runs on the latest `dev` commit, not on `main` |
| AC-8 | FR-7 | **Given** two daily runs fail in a row **When** both have finished **Then** one open issue exists and holds both commits and their failed jobs |
| AC-9 | FR-8 | **Given** a push to `dev` whose selected tests fail **When** CI ends **Then** staging is not deployed |
| AC-10 | TR-1 | **Given** any needed job fails, is cancelled or is skipped by mistake **When** CI ends **Then** `verify` fails |
| AC-11 | TR-2 | **Given** a run of every browser test **When** the parallel jobs' test counts are added up per browser **Then** they equal the count of one unsplit run, and the site was built once for them |
| AC-12 | TR-3 | **Given** a second run with the same Playwright version **When** a browser job starts **Then** the browser comes from the cache |
| AC-13 | TR-5 | **Given** any pull request run **When** its summary is opened **Then** it shows the changed files, the chosen tests and the reason |
| AC-14 | TR-6 | **Given** three real runs of each kind **When** their times are read from GitHub **Then** the median is at most 6 minutes for one tool and at most 10 minutes for every browser test |

## 7. Edge cases

- EC-1: a file is deleted or renamed -> both its old and new path count as changed
- EC-2: a new page or tool has no browser test of its own -> its accessibility and related-tools tests still run
- EC-3: a change touches two tools -> the tests of both run
- EC-4: a new commit is pushed while CI runs on a pull request -> the older run is cancelled, as today
- EC-5: a first push has no earlier commit to compare with -> every browser test runs

## 8. Error and failure scenarios

- ER-1: the selection script fails -> every browser test runs, and the summary says why
- ER-2: the selection is empty although site files changed -> every browser test runs
- ER-3: a cache is missing or damaged -> the job downloads what it needs and continues
- ER-4: the daily issue cannot be created -> the daily run still shows as failed

## 9. Technical considerations

- Keep the required check name `verify`, so `.product/delivery.json` needs no change.
- The daily workflow must check out `dev` explicitly, and starts working only after a release brings it to `main`. GitHub turns schedules off in public repositories after 60 days without activity.
- The repository is public, so standard GitHub runners cost nothing; the number of parallel jobs is limited, so choose the split from measured times.
- Keep the one CI retry for Firefox and none for Chrome and WebKit, as `playwright.config.ts` explains.

## 10. Security and performance

The main risk is a skipped test that would have caught a bug. Unknown files run everything, the daily run covers what a pull request skipped, and nothing reaches production without a full run. Third-party actions stay pinned to a commit. Workflows keep read-only permissions; only the daily issue job gets `issues: write`. Pull request text and file names are never placed directly in shell commands. The change is undone by reverting the workflow files.

## 11. Testing and verification

- `pnpm test` covers the selection script: AC-1, AC-2, AC-3, EC-1, EC-2, EC-3, EC-5, ER-1 and ER-2.
- `pnpm run verify` still passes unchanged on a developer machine.
- CI runs on GitHub, linked in the pull request, prove AC-4, AC-5, AC-9 to AC-14.
- On GitHub later: AC-6 is proved on the next release pull request; AC-7 and AC-8 after that release, starting the daily run by hand.

## 12. Assumptions and unresolved decisions

- Decided by the owner on 2026-12-25: affected tests run in Chrome, Firefox and WebKit on pull requests into `dev`.
- Assumed: unit tests always run in full. They take 3 minutes and run beside the browser tests, so limiting them would not shorten a run.
- Decided by the owner on 2026-12-25: the daily run starts at 12:00 noon India time, because the owner works at night. GitHub can start scheduled runs some minutes late.
- Assumed: a failed daily run opens an issue but does not stop work on `dev`; the full run on the release pull request protects production.
- Assumed: risk is elevated because a mistake here could hide a broken page until the daily run.

## 13. Approval history

| Date | Action | By | Note | Content hash |
|------|--------|----|------|--------------|
| 2026-12-25 | approve | sourav ojha | Approve FEATURE-081 | sha256:97d3069cfbb5f9c8ce7600899205085ce3b9c787824869eae88d37aa6acfff0f |

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/feature-081-faster-ci-test-what-changed-run-everythi (commits 858b7a6 and later) | AC-1, AC-2, AC-3 proved by unit tests; AC-4 to AC-14 built, the parts that need GitHub not proved yet | none | GitHub runs on the pull request: AC-4, AC-5, AC-9 to AC-14 (AC-14 needs three runs of each kind). Next release pull request: AC-6. After that release, daily run started by hand: AC-7, AC-8. **AC-6, AC-7 and AC-8 are not proved** | Built and tested locally; no GitHub run yet. **Mapping audit** (Chrome, all 787 tests through a logging proxy, not committed): no test file opened a page the map misses (58 of 58); 6 files map to one or two pages they never open, which only runs more. For the 3 files that visit every page, all 274 tests were checked page by page against the limit (344 visits, none missed), and every built page passes the accessibility test. **Split** by file and test count: Chrome 3, Firefox 3, WebKit 5 jobs; listed counts add up to 787 / 783 / 783. A QR change picks 21 tests per browser, passed locally in all three. **Decisions:** (1) FR-8 says "the commit before the push"; the run compares with the last push to `dev` whose whole run passed, because otherwise a failed or replaced push followed by a good one would reach staging untested. (2) Pushes that change only documents do not deploy, to either site, as before. (3) A deleted or renamed file runs everything. (4) A file used by more than 12 pages is shared code. (5) One LaTeX test that opens other tools' pages moved to its own file, unchanged. (6) A QR change also runs two hub tests, because they request the QR page. (7) The daily run uses no cache, since it would save caches for `main`. (8) No rollback guard on the production deploy: pushes to `main` stay serialised by the unchanged `ci-<ref>` group, and only a manual re-run of an old run could deploy older code, as before. (9) `retarget.yml` covers a pull request moved to `main`, but the older `verify` stays green until the next commit. (10) Unit tests run in 2 jobs, to meet the 6 minutes. An independent review found no critical issue; its High finding (addresses joined at run time) and the count, query and re-run findings were fixed. Known limit: Tailwind's shared stylesheet, see `docs/ci.md`. |
| 2026-12-25 | same branch, review fixes | none new | none | unchanged | The reader of browser tests is now safe by default: an address or page object it cannot follow makes the test always run (rules in `docs/ci.md`). Page sets of all 58 files are unchanged and none is undetermined; one line of `e2e/ui/audit-remediation.spec.ts` was reworded, same check. Workflow wiring is tested. Unit tests stay at 2 jobs: `tests/verify-html.test.ts` alone takes 220 s of the 247 s job on GitHub. |
