---
type: feature-spec
id: FEATURE-021
opportunity: OPP-036
status: implemented
delivery: complete
product_revision: 6
created: 2026-11-18
---

# Image or JPG to PDF under a KB limit


## 1. Feature overview

Add an optional KB limit to the existing `/image-to-pdf/` tool. When a limit is set, the tool lowers picture quality and then size until the finished PDF fits, or says how close it got. Updated 2026-12-24: the first version assumed a new page and an open library choice; `/image-to-pdf/` has shipped since (FEATURE-058).

## 2. Problem statement

Forms ask for a PDF under a size cap; autocomplete shows "jpg to pdf under 100kb" with many variants. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=jpg+to+pdf+under+100kb; 2026-11-18] No user statement was gathered, so the need is an assumption. [E: assumption; low; search:no user statement found; 2026-11-18]

## 3. Business justification

Objective: add a related tool to the same site and engine, in line with the owner's breadth strategy and the relatedness constraint. A competitor (pi7) lists the tool; that shows it is buildable, not that it is searched. [E: fact; medium; https://image.pi7.org/; 2026-11-18] Owner approved on 2026-11-18 (user: 'I approve all these - I would add all other as well from the https://image.pi7.org/'). The opportunity is Low confidence and was not independently reviewed; approval does not upgrade the evidence. Originating opportunity: OPP-036 (score 76, Needs evidence, Low confidence, effort M). One distinct workbench; no per-keyword or per-variant pages (scaled-content and doorway gate). [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17]

## 4. Target users and personas

- **Form applicant** — needs a document as a PDF under a KB limit.

## 5. User stories

- As an applicant, I want my photo as a PDF under 100 KB so that a portal accepts it.
- As an applicant, I want several images in one PDF.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Keep building a PDF from one or more images with page order controls, as the page does today. | [Approved] |
| FR-2 | With a KB limit set, reduce image quality and then size until the whole PDF is at or under the limit, using the existing KB engine. | [Approved] |
| FR-3 | A KB limit field with common presets (50, 100, 200, 500 KB). | [Approved] |
| FR-4 | Report the final size. If the limit cannot be met, say so, give the smallest size reached and do not call it a success. | [Suggestion] |
| FR-5 | The limit is optional and off at first; without it the output is the same as today. | [Suggestion] |
| FR-6 | Correct the page copy that says the tool sets no size target. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on other pages, no new URL and no new dependency. | `verify:html` size budget unchanged; `package.json` dependencies unchanged |
| NFR-2 | No third-party origins; no file content leaves the device. | `pnpm run verify:privacy` passes |
| NFR-3 | The new controls are accessible and match the page. | Axe specs pass; keyboard operable |
| NFR-4 | The search for a fitting size always ends. | A fixed maximum number of attempts, covered by a unit test |

## 8. User journeys and expected UX

1. Add images and order them, as today.
2. Optionally type a KB limit or press a preset. While a limit is set, the tool chooses the quality, and the quality menu says so.
3. Press Make PDF. The button shows progress for each image and attempt.
4. The result shows pages, final size and the limit. If the limit was missed, the message suggests fewer images or a higher limit, and the smallest file can still be downloaded.

Changing the limit clears the old result, as the other settings do.

## 9. Technical considerations

**Constraints from the existing system:** `ImagePdfTool.tsx` converts each picture to JPEG through the KB engine (longest side 2,000 px, quality 90, 80 or 60) and `buildPdf` in `src/lib/pdf-images.ts` places them with pdf-lib, which is already shipped. [E: fact; high; repo:src/components/ImagePdfTool.tsx; 2026-12-24] A maximum in KB counts 1 KB as 1,000 bytes in the engine. [E: fact; high; repo:ARCHITECTURE_DECISION_RECORD.md; 2026-12-24] The PDF adds its own overhead, so the check must use the finished file, not the sum of the pictures.

**Suggested approach [Suggestion — implementer may choose otherwise]:** build once to measure overhead, share the remaining bytes between pages by pixel count, run each picture through the engine with that maximum, rebuild, and tighten if the finished file is still over. Keep the search in a pure, tested module.

**Sequencing:** on 2026-12-24 the owner exempted this feature from the rule that holds larger PDF work until the PDF guides show demand.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-2 | **Given** two photos and a 200 KB limit that can be met **When** the PDF is made **Then** the downloaded file is at most 200,000 bytes and opens with two pages |
| AC-2 | FR-1 | **Given** the image order is changed and a limit is set **When** the PDF is made **Then** its pages follow that order without distortion |
| AC-3 | FR-3 | **Given** the tool with an image **When** the 100 KB preset is pressed **Then** the limit field shows 100 and the next PDF uses it |
| AC-4 | FR-4 | **Given** a limit that cannot be met **When** the PDF is made **Then** a message gives the smallest size reached and the result is not shown as meeting the limit |
| AC-5 | FR-5 | **Given** no limit **When** the PDF is made **Then** the pictures use the chosen quality exactly as before |
| AC-6 | FR-6 | **Given** the built page **When** its text is read **Then** it describes the KB limit and no longer says the tool sets no size target |
| AC-7 | NFR-2 | **Given** a full session **When** network requests are logged **Then** none carries file content |
| AC-8 | NFR-4 | **Given** any valid input **When** the search runs **Then** it stops within the fixed number of attempts |

## 11. Edge cases

- Limit empty, zero, negative or not a number → an inline message; no PDF is made with a bad limit.
- Limit far below what the pages can reach → the message in FR-4.
- PDF already under the limit at good quality → keep the good quality; do not shrink further.
- Many images and a small limit → quality falls on every page; the result says how many pages share the limit.
- Transparent PNG → flattened on white, as today.

## 12. Error and failure scenarios

- A picture cannot be read → the existing message that names the file.
- Building fails or the device runs out of memory → the existing "Could not build the PDF" message; earlier settings stay.

## 13. Security and privacy considerations

Processed locally in the browser; no file content leaves the device; no retention; no new trust boundary.

## 14. Out of scope

- A new page or one page per KB value (OPP-001 rules apply).
- Shrinking an existing PDF (FEATURE-003) or raising a PDF to a minimum size (OPP-037, deferred).
- OCR or editable PDFs.
- Title changes beyond what the new limit makes true.

## 15. Dependencies

- FEATURE-058 (`/image-to-pdf/`), shipped.
- The KB engine and pdf-lib, both already in the project.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions for "to pdf" queries with a KB value on `/image-to-pdf/` | Record the last 28 days before release | None set until a baseline exists | Search Console |

## 17. Research references

- Originating opportunity: OPP-036
- [E: fact; medium; https://image.pi7.org/; 2026-11-18] Competitor listing.

## 18. Unresolved decisions

- None.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/components/ImagePdfTool.tsx`, `src/lib/pdf-images.ts`, `src/pages/image-to-pdf.astro`, `tests/pdf-images.test.ts`, `e2e/image-to-pdf.spec.ts`, `docs/engine/ENGINE.md`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** unit tests for the search (AC-4, AC-5, AC-8); Playwright for AC-1 to AC-4 and AC-7; `pnpm verify:html`, `pnpm verify:html:strict` and `pnpm verify:privacy`.

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits baf7c4a, 3153d56, 910e1e3), not pushed | AC-1 to AC-8 | none | none | with a limit set the tool starts at quality 90 and the quality menu says it is chosen for you |
