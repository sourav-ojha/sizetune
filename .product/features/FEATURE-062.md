---
type: feature-spec
id: FEATURE-062
opportunity: OPP-023
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Instagram grid splitter

## 1. Feature overview

Add a page that slices one picture into 3, 6 or 9 tiles in the browser and downloads them as one ZIP, reusing the ZIP writer. [Approved] The outcome is a ready set of tiles a creator can post in order to form a grid.

## 2. Problem statement

Creators split one image into tiles for a profile grid; autocomplete shows "split image into 9 squares for instagram". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=split+image+into+9+squares+for+instagram; 2026-11-17] Page one for the phrase listed small or brand tools plus blogs, not giants. [E: inference; low; search:split image into 9 squares for instagram; 2026-11-17]

## 3. Business justification

Small build on existing code (ZIP writer, social presets); expected value is unknown and likely low and off-brand, and the audience is creators rather than form fillers. [E: fact; low; repo:.product/opportunities.md; 2026-12-13] The owner approved it on 2026-12-13. Originating opportunity: OPP-023.

## 4. Target users and personas

- **Creator** — has one large picture and wants a grid on a profile; frustrated by cutting it by hand.

## 5. User stories

- As a creator, I want to split a picture into 3, 6 or 9 tiles so that they join up as one picture on my grid.
- As a creator, I want all tiles in one ZIP so that I do not download each by hand.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The page splits one loaded picture into 3, 6 or 9 tiles in the browser. | [Approved] |
| FR-2 | Tiles download together as one ZIP built with `src/lib/zip.ts`. | [Approved] |
| FR-3 | The page is listed in `src/data/tools.ts` with related tools and appears in the hub and sitemap. | [Approved] |
| FR-4 | No upload; the file stays in the browser. | [Approved] |
| FR-5 | Layouts are 3 columns by 1, 2 or 3 rows (3, 6, 9 tiles), numbered in posting order (last row first, so the first post lands top left). | [Suggestion] |
| FR-6 | A preview shows the grid lines on the picture; the picture is centre-cropped to the grid aspect ratio, with a choice to pad instead. | [Suggestion] |
| FR-7 | Output is JPG or PNG, with tile files named `tile-01.jpg` and so on, and each tile is also downloadable alone. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No upload and no third-party request. | `tests/verify-privacy.test.ts` passes |
| NFR-2 | Accessible and touch friendly. | axe 0 violations; controls at least 44 px |
| NFR-3 | Safe on big photos. | Input above `MAX_CANVAS_PIXELS` shows an error; tiles are drawn one at a time so memory stays bounded |
| NFR-4 | Tiles are exact: tile sizes sum to the used picture area with no gap or overlap. | Unit test on the layout function |

## 8. User journeys and expected UX

Visitor drops a picture, picks 3, 6 or 9, sees the grid overlay, chooses format, presses download and gets one ZIP. States: empty, ready, working, error, done (as `CaptionTool` and `HandwritingTool`).

## 9. Technical considerations

**Constraints from the existing system:**
- `makeZip` stores files uncompressed, refuses more than 65,535 files, and `uniqueNames` makes safe names; `HandwritingTool` and `IconTool` already download ZIPs. [E: fact; high; repo:src/lib/zip.ts; 2026-12-13]
- `src/lib/join-layout.ts` is a pure, tested layout module; follow its pattern for tile boxes. [E: fact; high; repo:src/lib/join-layout.ts; 2026-12-13]
- Intake uses `Dropzone`, `sniffImage`, `inspectSize`, `MAX_CANVAS_PIXELS` as in `CaptionTool`. [E: fact; high; repo:src/components/CaptionTool.tsx; 2026-12-13]
- `/instagram-image-resizer/` exists with sourced Instagram sizes. [E: fact; high; repo:src/pages/instagram-image-resizer.astro; 2026-12-13]
- Tool pages need an entry in `TOOLS`, a real page and at least two related tools. [E: fact; high; repo:tests/tools-data.test.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** `src/lib/grid-split.ts` (pure tile boxes, tested), `src/components/GridSplitTool.tsx`, page `/instagram-grid-splitter/`, family `social`, related `/instagram-image-resizer/`, `/crop-shapes/`, `/join-images/`. Draw each tile on an `OffscreenCanvas` or canvas, encode with `toBlob`, then `makeZip`. Page needs at least 300 words of unique guidance.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-5 | **Given** a 3000x3000 picture **When** the user picks 9 **Then** 9 tiles of 1000x1000 are produced, numbered in posting order. |
| AC-2 | FR-1, NFR-4 | **Given** any picture and 3, 6 or 9 **When** tile boxes are computed **Then** they do not overlap, leave no gap and lie inside the used area (unit test). |
| AC-3 | FR-2 | **Given** a split **When** the user presses download **Then** one ZIP downloads that holds exactly the chosen number of image files with unique names. |
| AC-4 | FR-6 | **Given** a 4000x3000 picture and 3 columns by 3 rows **When** centre-crop is chosen **Then** the used area is square and centred; **When** pad is chosen **Then** no part of the picture is cut. |
| AC-5 | FR-3 | **Given** `src/data/tools.ts` **When** `tests/tools-data.test.ts` runs **Then** it passes and the sitemap lists the page once. |
| AC-6 | FR-4, NFR-1 | **Given** the built site **When** `verify-privacy` runs **Then** it passes. |
| AC-7 | FR-7 | **Given** JPG chosen **When** the ZIP is opened **Then** every entry is a valid JPEG named `tile-NN.jpg`. |
| AC-8 | NFR-3 | **Given** a picture over `MAX_CANVAS_PIXELS` **When** chosen **Then** an inline error shows and no tile is made. |

## 11. Edge cases

- A picture smaller than 3 px per tile: refused with a message naming the minimum.
- A picture not matching the grid ratio: handled by crop or pad (FR-6).
- Transparent PNG: kept for PNG output; JPG fills with white.
- Switching 3, 6, 9 after loading: the preview updates without reloading the file.

## 12. Error and failure scenarios

- Not JPEG, PNG or WebP → existing "not a JPEG, PNG or WebP" message.
- Canvas or encode fails on a tile → inline message to try a smaller picture; no partial ZIP is offered.
- Download blocked by the browser → the per-tile links stay available.

## 13. Security and privacy considerations

No new data or trust boundary: the picture and tiles stay in memory in the browser and are never sent anywhere; object URLs are revoked after use. ZIP names pass through `uniqueNames`, which strips path segments.

## 14. Out of scope

- Posting to Instagram, accounts, scheduling.
- Other grids (4, 12 tiles), overlapping or story tiles.
- Any Instagram size claim not already sourced on `/instagram-image-resizer/`.
- OPP-016 social presets beyond what already ships.

## 15. Dependencies

- OPP-006 ZIP code (present as `src/lib/zip.ts`), OPP-016 social tools (shipped), OPP-005 platform, OPP-034 hub.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions for the page after 28 days | 0 (page does not exist) | Unknown; set after launch | Search Console, per URL |
| Total site clicks | 10 clicks in 90 days (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-023
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=split+image+into+9+squares+for+instagram; 2026-11-17] demand is autocomplete only.
- [E: fact; high; repo:src/lib/zip.ts; 2026-12-13] ZIP writer exists.

## 18. Unresolved decisions

- Tile order and aspect (square tiles versus 3:4 tiles for current Instagram grids). [Suggestion] square tiles, as the opportunity says "squares"; confirm before launch.
- Slug and title. [Suggestion] `/instagram-grid-splitter/`.
- Family placement (`social` or `convert`). [Suggestion] `social`.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/lib/zip.ts`, `src/lib/join-layout.ts`, `src/components/HandwritingTool.tsx` (ZIP download), `src/components/CaptionTool.tsx` (intake), `src/pages/instagram-image-resizer.astro`, `src/data/tools.ts`, `tests/join-layout.test.ts`, `tests/tools-data.test.ts`, `tests/seo-build.test.ts`, `tests/content-spacing.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1, AC-2, AC-4 unit tests on `grid-split.ts`; AC-3, AC-7, AC-8 UI tests; AC-5, AC-6 build tests; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-062-instagram-grid-splitter | AC-1 to AC-8 | none | Owner review of copy and of the square-tile choice before launch; Search Console impressions for /instagram-grid-splitter/; `pi transition OPP-023 Implemented` (pending, pi not run) | Tier T1, no new dependency (`fflate` is already a dev dependency used by tests only). Section 18 decisions taken per the spec Suggestions: square tiles, slug `/instagram-grid-splitter/`, family `social`. Ruling on FR-5: tiles are numbered last row first and, within a row, right to left (tile 1 is bottom right, the last tile is top left), because Instagram shows the newest post first, so posting 1, 2, 3 ... rebuilds the picture; numbering left to right within a row would mirror each row. Other choices: crop uses whole-pixel square tiles (area up to 2 px smaller than the picture on the cropped axis); pad grows the area to cover the picture and centres it; a picture under 3 px per tile (judged on the picture, not the border) is refused naming the minimum; JPG quality fixed at 92; per-tile buttons render the tile on click, so they work even if the ZIP download is blocked. New: src/lib/grid-split.ts, src/components/GridSplitTool.tsx, src/pages/instagram-grid-splitter.astro, entry in src/data/tools.ts, page added to the axe list. Reused: `Dropzone`, `sniffImage`, `inspectSize`, `makeZip`, `uniqueNames`. Tests: tests/grid-split.test.ts (AC-1, 2, 4, 7 naming, minimum size; written first and failed on the missing module), tests/grid-split-route.test.ts (AC-5), e2e/grid-splitter.spec.ts (AC-1, 3, 4, 7, 8, single tile, switching 3/6/9, no network). Verification: `pnpm test` exit 0 (1377), `astro check` 0 errors, `verify:html`, `verify:html:strict`, `verify:privacy` exit 0, full `CI=1 pnpm run test:e2e` after the last code change (see commit). No independent reviewer (single agent, self-review only). Ads e2e not run. |
