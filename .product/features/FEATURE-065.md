---
type: feature-spec
id: FEATURE-065
opportunity: OPP-062
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Text toolkit extension (remove duplicate lines, sort lines, text diff, find and replace, repeater, reverse, slug, reading time)

## 1. Feature overview

Extend the existing text workbench at `/text-tools/` with eight more tools as sections or tabs on the same page: remove duplicate lines, sort lines, text diff, find and replace, text repeater, reverse text, slug generator and reading time. [Approved] All work happens in the browser; pasted text is never sent anywhere. [Approved]

## 2. Problem statement

People search for these small text jobs by name, and SizeTune has only counting, case change and filler text. Autocomplete shows queries exist for "remove duplicate lines online", "text compare online free", "sort text alphabetically", "text repeater 100 times" and "slug generator online"; their size is unknown. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=remove+duplicate+lines+online; 2026-12-13] [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-12-13]

## 3. Business justification

Low-effort extension of an implemented page (OPP-028, FEATURE-017). Text diff and dedupe have repeat use, and browser-only handling is a contrast with ad-heavy incumbents such as diffchecker.com and textfixer (strength unassessed). [E: assumption; low; search:autocomplete; 2026-12-13] Expected value is unknown; Search Console after launch is the test. Originating opportunity: OPP-062.

## 4. Target users and personas

- **Writer or student** — has a block of text; wants it cleaned, sorted, compared or timed to read; dislikes sites that upload text or bury the result in ads.
- **Site owner or marketer** — needs a URL slug from a title, or a list deduplicated and sorted.

## 5. User stories

- As a list keeper, I want to remove duplicate lines so that each line appears once.
- As a writer, I want to compare two versions of a text so that I see what changed.
- As a site owner, I want a slug from a title so that I can use it in a URL.
- As a presenter, I want a reading-time estimate so that I can plan a talk.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The text workbench at `/text-tools/` shall gain tools for remove duplicate lines, sort lines, text diff, find and replace, repeater, reverse and slug, plus reading time, all on the same page and not as separate pages. | [Approved] |
| FR-2 | All processing shall run in the browser with no upload. | [Approved] |
| FR-3 | Remove duplicates shall offer options: case-sensitive or not, trim whitespace, ignore empty lines; keep first occurrence and original order. | [Suggestion] |
| FR-4 | Sort lines shall offer A to Z, Z to A, numeric, by length and reverse order. | [Suggestion] |
| FR-5 | Text diff shall take two inputs and show added and removed lines (line-level; word-level highlighting optional). | [Suggestion] |
| FR-6 | Find and replace shall support plain text with a case option and a whole-word option, and show the replacement count; a regular-expression option is optional and must not hang the page on a bad pattern. | [Suggestion] |
| FR-7 | Repeater shall repeat a text N times with a chosen separator (none, space, new line), with an upper limit on N and on output size. | [Suggestion] |
| FR-8 | Reverse shall offer reverse characters (by grapheme, so emoji and accents stay intact), reverse words and reverse line order. | [Suggestion] |
| FR-9 | Slug shall lower-case, strip accents, replace runs of non-alphanumerics with a single hyphen and trim hyphens. | [Suggestion] |
| FR-10 | Reading time shall be computed from the word count in `countText` at a stated words-per-minute (for example 200 silent, 130 aloud) and shown with that assumption. | [Suggestion] |
| FR-11 | Each tool shall have a copy button and show its result live or on one button press. | [Suggestion] |
| FR-12 | The `/text-tools/` hub entry in `src/data/tools.ts` shall be updated (title and blurb) to name the new tools; no new hub entry or page per tool. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No network request carries user text. | `tests/verify-privacy.test.ts` and the Network tab show no outbound call with text |
| NFR-2 | Stays responsive on large input. | 100,000 lines dedupe and sort complete in under 1 s on a mid-range laptop; diff input has a documented size cap with a message |
| NFR-3 | Accessible: every control labelled, results in an `aria-live` region, keyboard-operable tabs. | Existing a11y checks pass; manual keyboard pass |
| NFR-4 | New logic is in `src/lib/textcalc.ts` (or a sibling lib) as pure functions. | Unit tests exist for each function |

## 8. User journeys and expected UX

Visitor opens `/text-tools/`, picks a tool, pastes text, sees the result update (or presses a button), copies it. States: empty (hint text, no result), working (large input: result after a short delay), error (invalid regular expression or oversize input: inline message), done (result plus counts such as "12 duplicates removed"). The page keeps the existing section style: `panelCls`, `labelCls`, `hintCls` from `src/components/tool/ui`. [E: fact; high; repo:src/components/TextTools.tsx:1-4; 2026-12-13]

## 9. Technical considerations

**Constraints from the existing system:** `TextTools.tsx` is one Preact component with three stacked sections (count, case, filler) using local `useState` and shared UI classes. [E: fact; high; repo:src/components/TextTools.tsx:1-60; 2026-12-13] Pure helpers live in `src/lib/textcalc.ts` (`countText`, `convertCase`, `generateFiller`) and use `Intl.Segmenter` with a fallback. [E: fact; high; repo:src/lib/textcalc.ts:1-60; 2026-12-13] The page is `src/pages/text-tools.astro` with `Prose`, `webApplicationLd` and `client:load`. [E: fact; high; repo:src/pages/text-tools.astro:1-15; 2026-12-13] The hub list is `TOOLS` in `src/data/tools.ts` and `tests/tools-data.test.ts` requires unique hrefs, a real page file and at least two related tools. [E: fact; high; repo:src/data/tools.ts:21-24; 2026-12-13] Existing tests: `tests/textcalc.test.ts`, `tests/text-page.test.ts`. [E: fact; high; repo:tests/text-page.test.ts; 2026-12-13] No diff library is a dependency today. [E: fact; high; repo:package.json:23-35; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Add pure functions to `textcalc.ts` (or `src/lib/textlines.ts`); write a line-level LCS or Myers diff by hand rather than add a dependency, unless a small MIT library is preferred (see section 18). Split `TextTools.tsx` into tabbed sections (a tab list with `role="tablist"`) and keep the three existing tools' test ids unchanged. Extend `text-tools.astro` prose with a short explanation of each new tool so the page stays distinct and useful, not a keyword list.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-12 | **Given** the built site **When** the pages and `TOOLS` are listed **Then** the new tools exist only on `/text-tools/`, no new page or hub entry was added for them, and the `/text-tools/` entry blurb names them. |
| AC-2 | FR-2, NFR-1 | **Given** any new tool with text entered **When** the page runs **Then** no network request is made containing the text and `pnpm run verify:privacy` passes. |
| AC-3 | FR-3 | **Given** the lines "a", "A", "a", "" **When** dedupe runs case-sensitive **Then** the result is "a", "A", "" in that order; **and when** case-insensitive with empty lines ignored **Then** the result is "a". |
| AC-4 | FR-4 | **Given** lines "10", "9", "2" **When** sorted A to Z **Then** the order is "10", "2", "9"; **and when** sorted numerically **Then** "2", "9", "10". |
| AC-5 | FR-5 | **Given** two texts differing by one line **When** diff runs **Then** exactly that line shows as removed and its replacement as added, and identical texts show "No differences". |
| AC-6 | FR-6 | **Given** "cat Cat concat" **When** replacing "cat" with "dog", case-sensitive, whole word **Then** the result is "dog Cat concat" and the count shown is 1. |
| AC-7 | FR-6 | **Given** the regular-expression option and the pattern "(" **When** replace runs **Then** an inline error appears, the page does not throw and the input is unchanged. |
| AC-8 | FR-7 | **Given** "ab" repeated 3 times with a space separator **When** generated **Then** the result is "ab ab ab"; **and given** N above the limit **Then** the output is capped and a message states the cap. |
| AC-9 | FR-8 | **Given** the text "a👍b" **When** reversed by characters **Then** the result is "b👍a" with the emoji intact. |
| AC-10 | FR-9 | **Given** "  Héllo, Wörld!! 2026  " **When** the slug is made **Then** the result is "hello-world-2026". |
| AC-11 | FR-10 | **Given** 400 words **When** reading time is shown at 200 words per minute **Then** it reads 2 minutes and states the rate used. |
| AC-12 | NFR-3 | **Given** the tab list **When** a keyboard user presses arrow keys and Tab **Then** tabs and controls are reachable and each has an accessible name. |
| AC-13 | FR-1 | **Given** the existing count, case and filler tools **When** the feature ships **Then** their test ids and results are unchanged (`tests/text-page.test.ts` and `tests/textcalc.test.ts` still pass). |

## 11. Edge cases

- Empty input: result area empty, no error.
- Windows (CRLF) and Unix line endings: treated the same; output uses "\n".
- Trailing newline: does not create a phantom empty line.
- Very long single line: no freeze; sorting and dedupe are line-based.
- Find string empty: no replacement, hint shown.
- Replacement text containing "$&" or similar: inserted literally in plain mode.

## 12. Error and failure scenarios

- Invalid regular expression → inline message "That pattern is not valid", input unchanged.
- Input above the size cap (diff or repeater) → result withheld and a message states the cap.
- `Intl.Segmenter` missing → fall back to code-point reversal, as `textcalc.ts` already does for counting. [E: fact; high; repo:src/lib/textcalc.ts:5-6; 2026-12-13]

## 13. Security and privacy considerations

No new data or trust boundary. Text stays in page memory and is not stored or sent; regular-expression use must not allow catastrophic backtracking to freeze the tab (cap input length or omit the regex option).

## 14. Out of scope

- A separate page per tool; the opportunity forbids it.
- Server-side processing, accounts or saving history.
- Spelling, grammar or AI rewriting.
- Word-level or character-level diff beyond what is stated (optional).

## 15. Dependencies

- OPP-028 / FEATURE-017 (implemented) for the page and `textcalc.ts`.
- No new third-party service.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| `/text-tools/` impressions for the new query families | Unknown; no keyword data | Set after 28 days of Search Console data | Search Console, per query |
| Existing-page clicks and impressions | See PRODUCT.md | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-062
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+compare+online+free; 2026-12-13] a query for text compare exists.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=slug+generator+online; 2026-12-13] a query for slug generator exists.
- [E: fact; high; repo:src/components/TextTools.tsx; 2026-12-13] current component.

## 18. Unresolved decisions

- Diff approach: hand-written line-level diff (no new dependency) or a small MIT library. [Suggestion] hand-written.
- Include the regular-expression option in find and replace? [Suggestion] yes with an input-length cap; omit if the cap cannot be made safe.
- Reading-time rate(s): [Suggestion] 200 words per minute silent and 130 aloud.
- Tabs or stacked sections for the layout. [Suggestion] tabs, to keep the page short.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/TextTools.tsx`, `src/lib/textcalc.ts`, `src/pages/text-tools.astro`, `src/data/tools.ts`, `tests/textcalc.test.ts`, `tests/text-page.test.ts`, `tests/tools-data.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-3 to AC-11 as unit tests on the pure functions; AC-1, AC-13 via `tests/tools-data.test.ts` and `tests/text-page.test.ts`; AC-2 via `pnpm run verify:privacy`; AC-12 manual keyboard pass or e2e; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-14 | feat/feature-065-text-toolkit-extension-remove-duplicate- | AC-1 to AC-13 | none | `pi transition OPP-062 Implemented` pending (pi not run); Search Console check after 28 days; manual keyboard pass beyond the e2e arrow-key test | Tier T1, no new dependency. Rulings (spec Suggestions taken): hand-written line-level LCS diff (cap 500,000 characters per side and about 4M compared cells); regular-expression option included with limits (text up to 20,000 characters, pattern up to 200 characters, nested-repeat patterns such as `(a+)+` refused as invalid); reading time 200 silent and 130 aloud, rounded up; tabs layout under "More text tools". Copy uses `execCommand` with a selected textarea because `verify:privacy` forbids `navigator.clipboard`. Page title, description and hub blurb updated. |
