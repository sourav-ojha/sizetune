---
type: feature-spec
id: FEATURE-053
opportunity: OPP-080
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Exact-size ladder pages (extends OPP-001): image to 10, 15, 25, 30, 40 KB and 1, 2 MB first, later 5, 60 to 90, 150, 300, 500 KB

## 1. Feature overview

Add landing pages that open the existing compressor with a fixed KB limit, one per size, starting with 10, 15, 25, 30 and 40 KB and 1 and 2 MB. [Approved] Later tranches (5, 60 to 90, 150, 300, 500 KB) ship only after the earlier batch shows Search Console impressions.

## 2. Problem statement

People search for many exact KB limits; SizeTune has pages only for 20, 50 and 100 KB (plus signature 10 KB). [E: fact; medium; https://image.pi7.org/; 2026-12-13]

## 3. Business justification

Cheapest long-tail surface: the compressor and per-size template exist (OPP-001). Competitive context is low confidence: pi7 lists 21 exact-size pages plus a 20-50 KB range; their traffic was not measured. Risk: thin template pages could count against AdSense approval, so the rollout is batched and gated. Originating opportunity: OPP-080.

## 4. Target users and personas

- **Form filler** — has a photo or scan and a form that demands a specific size in KB; frustrated by trial-and-error.

## 5. User stories

- As a form filler, I want a page for my exact KB limit so that the tool starts with that limit selected.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide one page per size in the first tranche (10, 15, 25, 30, 40 KB; 1 MB, 2 MB) that mounts `ImageTool` with that default maximum. | [Approved] |
| FR-2 | Each page has at least 300 words of unique, size-specific copy (a real use case, a measured result at that size, an FAQ), its own title, description, H1 and canonical, JSON-LD via `webApplicationLd`, and links to its neighbouring sizes. | [Approved] |
| FR-3 | Roll out in batches of about 5 pages; each later batch waits for impressions on the previous one. | [Approved] |
| FR-4 | Every page is listed in the tool hub, sitemap and cross-links to its neighbouring sizes. | [Suggestion] |
| FR-5 | Defer the JPG to PDF ladder; it belongs to OPP-036. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No upload; compression stays in the browser. | Network tab shows no file upload |
| NFR-2 | Pages pass the existing a11y and SEO tests. | CI `verify` green |

## 8. User journeys and expected UX

Visitor lands on `/resize-image-to-25kb/`, sees the tool with 25 KB preselected, compresses, downloads. States follow `ImageTool` (empty, working, error, done).

## 9. Technical considerations

**Constraints from the existing system:** Existing pages `src/pages/resize-image-to-50kb.astro` use `ImageTool` with `defaultMaxKb` and `Prose`. [E: fact; high; repo:src/pages/resize-image-to-50kb.astro; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Factor the per-size page into a shared data-driven template or add pages by copy; per-page prose must stay unique, so keep copy in data, not generated filler. Keep the `/size/` slug pattern `resize-image-to-<n>kb`; 1 MB and 2 MB use `resize-image-to-1mb`, `resize-image-to-2mb` (confirm with the user).

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** `/resize-image-to-25kb/` **When** the page loads **Then** the tool shows a 25 KB maximum preselected. |
| AC-2 | FR-2 | **Given** each new page **When** its prose is counted **Then** it has 300 or more unique words and a unique title, H1 and description (checked by test). |
| AC-3 | FR-3 | **Given** the first tranche **When** released **Then** no more than the agreed batch size ships in one release. |
| AC-4 | FR-4 | **Given** the sitemap **When** built **Then** every new page appears once with a canonical URL. |

## 11. Edge cases

- A photo already under the limit: tool reports it already fits.
- A source that cannot reach the limit: existing error message.

## 12. Error and failure scenarios

- Compression cannot hit target → existing `ImageTool` error copy; no new states.

## 13. Security and privacy considerations

No new data or trust boundary; files stay in the browser.

## 14. Out of scope

- JPG to PDF ladder (OPP-036).
- New compression engine work.
- Sizes outside the first tranche until gated.

## 15. Dependencies

- OPP-001 (done), OPP-034 hub, OPP-036 for the PDF ladder.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions per new page after 28 days | 0 (pages do not exist) | Unknown; set after the first batch | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-080
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] pi7 lists the exact-size pages.
- [E: fact; medium; repo:.product/PRODUCT.md; 2026-12-13] baseline traffic.

## 18. Unresolved decisions

- Confirm 1 MB and 2 MB URL naming. [Suggestion] `resize-image-to-1mb`.
- Choose the batch gate threshold in impressions (unknown baseline).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/pages/resize-image-to-50kb.astro`, `src/components/ImageTool.tsx`, `src/pages/_seo.ts`, `tests/seo-build.test.ts`, `tests/content-spacing.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 e2e per page; AC-2 and AC-4 unit or build tests; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-053-exact-size-ladder-pages-extends-opp-001- | AC-1, AC-2, AC-3, AC-4 | none | Measured result (real source and output sizes) per page, as FR-2 words it; batch gate threshold in impressions (unset); confirm 1mb/2mb slugs with owner; Search Console impressions gate the next tranche | Tranche 1 only (7 pages). Data-driven template (src/data/sizeLadder.ts). 1 MB = 1000 KB, 2 MB = 2000 KB. Example stories on pages are labelled illustrations, not measurements. Related blocks of the 20, 50 and 100 KB pages now list their ladder neighbours. Rulings: batch gate threshold and slugs took the spec Suggestion. |
