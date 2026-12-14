---
type: feature-spec
id: FEATURE-072
opportunity: OPP-085
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Home-page tool directory and search on /tools/ (builds on the existing hub, OPP-034)

## 1. Feature overview

Make every live tool easy to find: add a client-side search box to `/tools/`, add a compact "Browse all tools" block to the home page, and tighten the test that every page is listed. [Approved]

## 2. Problem statement

`/tools/` already lists every tool by family and "All tools" is in the main nav and footer, but the home page shows a short "Start from the job you have" block, there is no search, and the family list has only seven families. pi7's homepage lists every tool by category. [E: fact; medium; https://image.pi7.org/; 2026-12-13] [E: fact; high; repo:src/pages/tools.astro, src/layouts/Base.astro, src/pages/index.astro; 2026-12-13]

## 3. Business justification

Breadth is the strategy and about 60 more tools are specced; each needs a visible entry point. Expected value is unknown. Builds on OPP-034 / FEATURE-012. Risk: duplicating the full list on the home page would dilute link weight, so only a compact block ships. Originating opportunity: OPP-085.

## 4. Target users and personas

- **Visitor** — arrives for one job, does not know the tool's name, wants to see what else exists.

## 5. User stories

- As a visitor, I want to type a few letters and see matching tools so that I find mine fast.
- As a visitor on the home page, I want to see the kinds of tools available so that I know the site does more than resize.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | `/tools/` has a search box that filters the tool cards by title and blurb as the user types; all links stay in the server HTML. | [Approved] |
| FR-2 | The home page has a compact "Browse all tools" block below the resizer: family headings with a few top tools each and a link to `/tools/`; not the full list. | [Approved] |
| FR-3 | The completeness test covers every page in `src/pages` except the allowed non-tool pages (home, 404, about, privacy, terms, tools, guides). | [Approved] |
| FR-4 | Only live tools are listed; no planned tools. | [Approved] |
| FR-5 | Add families to `FAMILIES` as new tool types ship (for example PDF, video and GIF, developer tools); keep the family list in `src/data/tools.ts`. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Search box adds no layout shift. | CLS unchanged; box height reserved |
| NFR-2 | Works without JavaScript (all cards visible). | Page readable with JS off |
| NFR-3 | Keyboard and screen-reader usable: labelled input, results count announced. | Passes existing a11y tests |

## 8. User journeys and expected UX

Visitor opens `/tools/`, types "pdf", sees only matching cards and a count ("3 tools"); clearing the box restores all. On the home page, scrolls past the resizer and sees family headings with a few tools each and a "See all tools" link. Empty result: "No tool matches. Clear the search."

## 9. Technical considerations

**Constraints from the existing system:** `src/data/tools.ts` is the single list (`TOOLS`, `FAMILIES`, `toolsByFamily()`); `tools.astro` renders it; `tests/tools-data.test.ts` checks hrefs, pages, families and related links but only for pages typed `tool` or `home`. [E: fact; high; repo:src/data/tools.ts, tests/tools-data.test.ts; 2026-12-13] `FamilyKey` is a fixed union of seven keys. [E: fact; high; repo:src/data/tools.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Small React island or inline script on `/tools/` toggling a `hidden` attribute per card; home block built from `toolsByFamily()` with a per-family cap. Update the test to scan `src/pages/*.astro` against `TOOLS` plus an allowlist.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** `/tools/` **When** the user types `qr` **Then** only cards whose title or blurb match remain visible and a count is shown. |
| AC-2 | FR-1 | **Given** a search with no matches **When** it renders **Then** a no-match message and a clear button appear. |
| AC-3 | FR-1 | **Given** JavaScript is off **When** `/tools/` loads **Then** every tool card is visible. |
| AC-4 | FR-2 | **Given** the home page **When** loaded **Then** the resizer is above the directory block and the block links to `/tools/`. |
| AC-5 | FR-3 | **Given** a new page file not in `TOOLS` or the allowlist **When** the test runs **Then** it fails. |
| AC-6 | FR-4 | **Given** `TOOLS` **When** the test runs **Then** every entry has an existing page. |

## 11. Edge cases

- Tool with no blurb match but a title match: still shown.
- Search with punctuation or capitals: case-insensitive.
- Very long family: card grid wraps.

## 12. Error and failure scenarios

- Search script fails to load → all cards stay visible (no-JS behaviour).

## 13. Security and privacy considerations

No data collected; search stays in the browser and is not sent or stored.

## 14. Out of scope

- Showing planned or unbuilt tools.
- A mega-menu or new top navigation.
- Per-tool page changes.

## 15. Dependencies

- OPP-034 / FEATURE-012 (done). New families as other specs ship.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Home-to-tool-page clicks | Unknown | Set after first month | Analytics events (cookie-free) if available; otherwise Search Console clicks per tool page |
| Pages missing from `TOOLS` | Unknown | 0 | The test |

## 17. Research references

- Originating opportunity: OPP-085
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] pi7 home directory.
- [E: fact; high; repo:.product/pi7-coverage.md; 2026-12-13] coverage matrix.

## 18. Unresolved decisions

- Which family names to add (suggest: PDF tools, Video and GIF, Developer tools). Not blocking; can follow the tools that ship.
- How many tools per family on the home block (suggest 4).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/data/tools.ts`, `src/pages/tools.astro`, `src/pages/index.astro`, `src/layouts/Base.astro`, `tests/tools-data.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-3 e2e on `/tools/`; AC-4 e2e on `/`; AC-5 and AC-6 unit; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-15 | feat/feature-072-home-page-tool-directory-and-search-on-t (commits 1881d3e, aca63a1) | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6 | none | owner review of the hub as a `tool` page type; push and PR; `pi transition OPP-085 Implemented` | No new families: pdf and developer already exist, and no video or GIF tool is registered. Home block caps 4 tools per family. /tools/ became pageType tool (it now runs a script, which the HTML verifier allows only on tool pages) with WebApplication JSON-LD. |
