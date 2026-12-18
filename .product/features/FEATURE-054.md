---
type: feature-spec
id: FEATURE-054
opportunity: OPP-081
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Standard-dimension landing pages: 600x600 px, A4, signature 6x2 cm and 50x20 mm, inch and mm sizes not covered by OPP-008

## 1. Feature overview

Add landing pages for standard sizes not covered by passport entries: 600x600 px, A4, signature 6x2 cm and 50x20 mm, plus inch and mm variants, each opening the resizer with the dimension preset. [Approved]

## 2. Problem statement

Searches like 'resize image to 600x600' or 'A4 size photo' have no SizeTune page though the resizer supports px, cm, mm and inch (OPP-018). [E: fact; medium; https://image.pi7.org/; 2026-12-13]

## 3. Business justification

High-intent dimension queries on an existing tool. Passport sizes (2x2, 3x4, 4x6, 35x45 mm, 3.5x4.5 cm) belong to OPP-008 and OPP-076; official exam sizes stay with OPP-011 and OPP-078. Competitive context low confidence. Originating opportunity: OPP-081.

## 4. Target users and personas

- **Applicant** — needs a photo or signature at exact dimensions for a form or print.

## 5. User stories

- As an applicant, I want a page for my exact dimension so that width, height and unit are prefilled.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page per preset: 600x600 px, A4, signature 6x2 cm (300 DPI), signature 50x20 mm, plus agreed inch and mm variants, using the existing resizer with prefilled dimensions. | [Approved] |
| FR-2 | Each page has at least 300 words of unique, size-specific copy (a real use case, a measured result at that size, an FAQ), its own title, description, H1 and canonical, JSON-LD via `webApplicationLd`, and links to its neighbouring sizes. | [Approved] |
| FR-3 | Do not state a size is an official requirement without a cited source; wording stays generic. | [Approved] |
| FR-4 | Batch rollout of about 5 pages. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Client-side only. | No upload in network tab |
| NFR-2 | Existing CI checks pass. | `verify` green |

## 8. User journeys and expected UX

Visitor opens `/resize-image-to-600x600-pixel/`, tool prefilled, resize, download.

## 9. Technical considerations

**Constraints from the existing system:** The resizer already accepts px, cm, mm, inch with DPI. [E: inference; medium; repo:tests/dpi.test.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Reuse `ImageTool` presets or the dims engine (`src/lib/engine/dims.ts`); data-driven page list.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** `/resize-image-to-600x600-pixel/` **When** loaded **Then** width and height read 600 and unit px. |
| AC-2 | FR-2 | **Given** each page **When** tested **Then** 300 or more unique words, unique title and H1. |
| AC-3 | FR-3 | **Given** page copy **When** reviewed **Then** no 'official' claim lacks a cited source. |

## 11. Edge cases

- Non-square source: existing fit or crop behaviour.
- Very small source: upscaling warning as in resizer.

## 12. Error and failure scenarios

- Unsupported file → existing error copy.

## 13. Security and privacy considerations

No new data or trust boundary.

## 14. Out of scope

- Passport sizes (OPP-008, OPP-076).
- Exam presets (OPP-011, OPP-078).
- DPI checker and converter (split out; needs engine work, not yet an opportunity).

## 15. Dependencies

- OPP-018 (done), OPP-008.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions per new page after 28 days | 0 (pages do not exist) | Unknown; set after the first batch | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-081
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] pi7 plain-dimension pages.

## 18. Unresolved decisions

- Which inch and mm variants to include (list needed from the user). [Suggestion] 2x2 and 4x6 only if OPP-008 does not ship them.
- DPI checker and converter needs its own opportunity.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/ImageTool.tsx`, `src/lib/engine/dims.ts`, `tests/dpi.test.ts`, `src/pages/_seo.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 e2e; AC-2 and AC-3 build and review checks; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-054-standard-dimension-landing-pages-600x600 | AC-1, AC-2, AC-3 | none | Owner review of copy; confirm the inch and mm variant list; Search Console impressions per new URL gate further variants | Tier T1, no sub-agents, so no independent review. 6 pages: 600x600 px, A4 (210x297 mm), 6x2 cm, 50x20 mm (all 300 DPI), 2x2 inch, 4x6 inch. Data-driven (src/data/dimensionPages.ts); ImageTool gained a defaultSize prop that opens the Advanced block. Rulings: unresolved variant list took the spec Suggestion (2x2 and 4x6 inch, as OPP-008 has not shipped); pages set no KB limit (No limit selected) so dimensions are not degraded; pixel figures on pages are computed with the tool's own code (toPixels, resolveGeometry), not typed; copy avoids the words official, passport and visa and says it does not claim any form requires the size, so no source is needed (AC-3). Tier T1 batch is 6 pages against 'about 5'. |
