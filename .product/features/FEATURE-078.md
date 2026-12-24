---
type: feature-spec
id: FEATURE-078
opportunity: OPP-094
status: implemented
delivery: complete
product_revision: 6
created: 2026-12-24
depends_on: FEATURE-043
---
# Finish the task on a phone without long scrolling

## 1. Feature overview

On a phone, the choose-file button is on the first screen and the Download button is at the top of the result.

## 2. Problem statement

At 375x667, Download sat about 1090 to 1730 px down after processing and the choose-file button was below the first screen on several tool pages. [E: fact; low; ref:visitor test of the live site in headless Chrome; 2026-12-24] In the result panel the preview comes before the details and the download control. [E: fact; high; repo:src/components/tool/ResultPanel.tsx; 2026-12-24] Choose-button bottom edges measured against 667 px: signature 988, image checker 804, 20 KB, Instagram and YouTube 786, LinkedIn 760, image-to-PDF 719, home 666 (already passes).

## 3. Business justification

Owner asked for improvements to existing pages. Affects completion, not search traffic.

## 4. Target users and personas

- **Phone visitor** — wants the file with as little scrolling as possible.

## 5. User stories

- As a phone user, I want the Download button in front of me when my file is ready.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | In the shared result panel (image and signature tools), Download is directly under the result heading and its one-line summary; comparison and details follow. | [Approved] |
| FR-2 | The social tool (Instagram, YouTube, LinkedIn) shows Download at the top of its result and brings the result into view after processing. | [Approved] |
| FR-3 | At 375x667, after processing one image on the home, 20 KB, signature, Instagram, YouTube and LinkedIn pages, Download is inside the viewport without the user scrolling. | [Approved] |
| FR-4 | At 375x667, the choose button is fully visible on load on the home, 20 KB, signature, Instagram, YouTube, LinkedIn, image checker and image-to-PDF pages. | [Approved] |
| FR-5 | Room is found by: a one-row phone header with the six links behind a menu button; moving the intro below the tool on the other pages; on the signature page also moving the tips box below the chooser (it needs about 320 px). No text is removed. | [Suggestion] |
| FR-6 | The image-to-PDF choose button says "Add more images" once an image is added. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file leaves the device; no third-party origin or new dependency. | `pnpm verify:privacy` passes; dependencies unchanged |
| NFR-2 | Existing quality gates hold on phone and desktop. | `pnpm test`, `verify:html`, `verify:html:strict` and the axe specs pass |

## 8. User journeys and expected UX

Land, see the choose button, pick a file, see "ready" with Download under it, scroll down only for details.

## 9. Technical considerations

**Constraints from the existing system:** `ResultPanel` is used by the image and signature tools only, the social pages use `SocialTool`, and browser tests use its test ids. [E: fact; high; repo:src/components/tool/ResultPanel.tsx; 2026-12-24]

**Suggested approach [Suggestion — implementer may choose otherwise]:** reorder the panel and keep test ids; keep warnings above or beside Download.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-3 | **Given** 375x667 **When** a large JPEG is processed on the home, 20 KB and signature pages **Then** Download is within the viewport |
| AC-2 | FR-2, FR-3 | **Given** 375x667 **When** a large JPEG is processed on Instagram, YouTube and LinkedIn **Then** Download is within the viewport |
| AC-3 | FR-1 | **Given** a result that misses the limit **When** shown **Then** its warning is read before or with "Download anyway" |
| AC-4 | FR-4 | **Given** 375x667 **When** each of the eight pages loads **Then** the choose button is within the viewport |
| AC-5 | FR-5 | **Given** the phone header **When** used by keyboard **Then** all six links can be opened and reached |
| AC-6 | FR-6 | **Given** one image added **When** the button is read **Then** it says "Add more images" |

## 11. Edge cases

- Long translated or wrapped headings → Download may move but must stay visible at 375 px.
- Landscape phones and very short screens → not required.
- Batch results → per-file downloads unchanged.

## 12. Error and failure scenarios

- A failed run shows its message where the result would appear, in view.

## 13. Security and privacy considerations

- No data change.

## 14. Out of scope

- Visual redesign, sticky ads, desktop layout changes beyond what the reorder causes.

## 15. Dependencies

- Build after FEATURE-043, which changes headings and titles on some of these pages.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Search Console clicks and impressions for the changed pages | 28 days before release | none set; record | Search Console, 28 days after release |

## 17. Research references

- Originating opportunity: OPP-094

## 18. Unresolved decisions

- None blocking.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/components/tool/ResultPanel.tsx`, `src/components/SignatureTool.tsx`, `src/components/ImageTool.tsx`, `src/components/SocialTool.tsx`, `src/layouts/Base.astro`, `src/components/ImagePdfTool.tsx`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** Playwright viewport tests for AC-1, AC-3; existing e2e suite

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 3153d56, 910e1e3), not pushed | AC-1 to AC-6 | none | owner look at the phone header and menu; Search Console: record the 28 days before release, compare 28 days after | menu is a native popover; browsers without it show the wrapped links as before |
