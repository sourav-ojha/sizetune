---
type: feature-spec
id: FEATURE-055
opportunity: OPP-082
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Reverse and generic converters: JPG to PNG, PNG to JPEG, WebP to PNG, JPEG to JPG, any image to JPG or JPEG, JPG to KB

## 1. Feature overview

Add converter landing pages for the other direction and generic pairs: JPG to PNG, PNG to JPEG, WebP to PNG, JPEG to JPG, and any image to JPG or JPEG, reusing the existing canvas conversion. [Approved]

## 2. Problem statement

SizeTune converts WebP, AVIF, JFIF and PNG to JPG only; JPG to PNG, PNG to JPEG, WebP to PNG and JPEG to JPG searches have no page. [E: fact; medium; https://image.pi7.org/; 2026-12-13]

## 3. Business justification

Format-pair queries are a standard high-volume family and the converter code is nearly done (OPP-012, OPP-046). Competitive context low confidence. Originating opportunity: OPP-082.

## 4. Target users and personas

- **Everyday user** — has a file in the wrong format for an upload or app.

## 5. User stories

- As a user, I want to convert my image to the format I need so that a site accepts it.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide pages for JPG to PNG, PNG to JPEG, WebP to PNG, JPEG to JPG and generic image to JPG. | [Approved] |
| FR-2 | Flatten transparency on white when output is JPEG and say so on the page. | [Approved] |
| FR-3 | Each page has at least 300 words of unique, size-specific copy (a real use case, a measured result at that size, an FAQ), its own title, description, H1 and canonical, JSON-LD via `webApplicationLd`, and links to its neighbouring sizes. | [Approved] |
| FR-4 | Out of scope formats (HEIC, ICO, SVG) are not added here; cross-link OPP-065 and OPP-002 work when it ships. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Client-side only. | No upload |
| NFR-2 | CI passes. | `verify` green |

## 8. User journeys and expected UX

User drops a file, sees converted preview, downloads. Follows `png-to-jpg` page pattern.

## 9. Technical considerations

**Constraints from the existing system:** `src/pages/png-to-jpg.astro` and `webp-to-jpg.astro` exist; converters use canvas. [E: fact; high; repo:src/pages/png-to-jpg.astro; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Generalise the existing converter component by source and target type; one data-driven page per pair.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a JPG **When** converted on `/jpg-to-png/` **Then** a PNG downloads. |
| AC-2 | FR-2 | **Given** a PNG with transparency **When** converted to JPEG **Then** the background is white. |
| AC-3 | FR-3 | **Given** each page **When** tested **Then** 300 or more unique words and unique title. |

## 11. Edge cases

- Animated sources: first frame only, stated on the page.
- Corrupt file: error.

## 12. Error and failure scenarios

- Unreadable or unsupported file → clear message, no crash.

## 13. Security and privacy considerations

No new data or trust boundary.

## 14. Out of scope

- HEIC (OPP-002), ICO and SVG (OPP-065), compression to KB.

## 15. Dependencies

- OPP-012, OPP-046, OPP-065 cross-links.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions per new page after 28 days | 0 (pages do not exist) | Unknown; set after the first batch | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-082
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] pi7 converter pages.

## 18. Unresolved decisions

- Final URL slugs. [Suggestion] `jpg-to-png`, `png-to-jpeg`, `webp-to-png`, `jpeg-to-jpg`, `image-to-jpg`.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/pages/png-to-jpg.astro`, `src/pages/webp-to-jpg.astro`, `src/components/AvifTool.tsx`, existing converter tests.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1, AC-2 e2e; AC-3 build check; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-055-reverse-and-generic-converters-jpg-to-pn | AC-1, AC-2, AC-3 | none | Owner review of copy; Search Console impressions per new URL | Tier T1, no sub-agents, so no independent review. 5 pages: jpg-to-png, png-to-jpeg, webp-to-png, jpeg-to-jpg, image-to-jpg. Data-driven (src/data/converterPages.ts, src/components/ConverterPage.astro); image-to-jpg reuses AvifTool (now takes a label prop) so it also reads AVIF and JFIF. Rulings: unresolved slugs took the spec Suggestion; the JPG to KB part of OPP-082 is out of scope per section 14 (compression to KB), so it has no page; HEIC, ICO and SVG pages are not added and are only named as refused (OPP-002 and OPP-065 have not shipped, so there is nothing to cross-link yet). Sizes quoted in copy were measured by encoding repo fixtures with sharp at quality 85 and are written as "about". Transparency to JPEG is white by default and stated on the PNG to JPEG and any-image pages; animated sources use the first frame, stated on the pages. |
