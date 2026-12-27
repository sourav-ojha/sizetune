---
type: feature-spec
id: FEATURE-083
title: Thumb impression resizer
status: implemented
origin: intake
risk: low
depends_on:
delivery: complete
source_sha: none
---

# Thumb impression resizer

## 1. Context and problem statement

Some Indian application forms ask for a scan of the applicant's thumb impression as a separate file, with a pixel size and a file size range. SizeTune prepares photos and signatures but has nothing for a thumb impression: `docs/growth/KEYWORD_RESEARCH.md` records "thumb impression size for ibps/sbi" as a query people type, and "thumb preset no". Today a visitor has to use the signature tool, whose words, shapes and 20 KB maximum are wrong for this job.

## 2. Objective and expected behavior

A visitor opens `/resize-thumb-impression/`, chooses a photo or scan of their thumb impression, checks the square crop, and downloads a JPG that meets the pixel size and file size range shown on the page.

## 3. Existing implementation analysis

- Closest tool: `src/components/SignatureTool.tsx` (crop, trim to ink, white paper, size range, result). Its `defaultMaxKb`, `defaultWidthPx`, `defaultHeightPx` and `paperSwitch` props cover part of this; it has no props for a minimum size, a DPI or its wording.
- Reuse: `CropEditor.tsx`, `CleanPreview.tsx`, `findInkBounds` in `src/components/tool/trim.ts`, `padRect` and `fitAspectKeeping` in `src/components/tool/crop.ts`, `whitenCanvas` in `src/components/tool/sheet.ts`, `stampDpi` in `src/components/tool/dpi.ts`, and the form options (which already hold a minimum size and a DPI) in `src/components/tool/options.ts`.
- `src/components/UpscTool.tsx` and `src/lib/upload-rules.ts` already show pass or fail per rule for a finished file.
- The engine raises JPEG quality to reach a minimum size and refuses to pad (`src/lib/engine/search.ts`, `src/lib/engine/options.ts`).
- Registration: `src/data/tools.ts` (family `signature`), `src/data/og.json` with its picture from `scripts/gen-og.mjs`, and `e2e/ui/axe.spec.ts`.

## 4. Scope and non-goals

In scope: one new page for one thumb impression, its settings and wording, registration in the tool list, links to and from the signature page, and tests.

Non-goals: the handwritten declaration; exam-named pages or presets (the exam preset pack, OPP-011, stays deferred); a promise that a form will accept the file; judging whether the print is clear enough; sharpening, recolouring or redrawing the ridges; fingerprint matching; several thumbs at once; padding a file to a minimum size; any change to the compression engine.

## 5. Functional and technical requirements

| ID | Requirement |
|----|-------------|
| FR-1 | The visitor chooses a JPG, PNG or WebP picture of a thumb impression, and the page places a square crop around the ink with a small margin. The visitor can move and resize it. |
| FR-2 | The print is never stretched: the crop stays square, and white is added when a square around the print does not fit inside the picture. |
| FR-3 | The visitor can turn on white paper, off by default, and compare the result with the original before saving. |
| FR-4 | The page has fields for width, height, smallest size and largest size. They start at 240 px, 240 px, 20 KB and 50 KB, and every one can be changed. |
| FR-5 | The download is a JPG with exactly the chosen pixel size, inside the chosen size range, tagged 200 DPI and named `thumb-impression.jpg`. |
| FR-6 | Before the download the page shows the finished file's pixel size and file size with pass or fail for each. |
| FR-7 | When the range cannot be met, the page says so, says what to change, and does not call the file ready. |
| FR-8 | The page tells the visitor to check the size and which thumb to use in their own form's notice, and does not promise acceptance. |
| TR-1 | The picture is processed in the browser and is never sent over the network. |
| TR-2 | The page works by keyboard, passes the site's accessibility scan, and appears in the tool hub, tool search and sitemap. |
| TR-3 | The signature pages behave as before. |

## 6. Acceptance criteria

| ID | Requirement | Criterion |
|----|-------------|-----------|
| AC-1 | FR-1 | **Given** a 1200 by 1600 photo with a dark print off centre on white paper **When** it is chosen **Then** the crop is square, holds the whole print and is smaller than the photo |
| AC-2 | FR-1 | **Given** the crop was placed automatically **When** the visitor moves or resizes it **Then** the download shows the visitor's crop |
| AC-3 | FR-2 | **Given** a print that nearly fills a 600 by 1000 picture **When** the file is made **Then** the print's height to width ratio is within 2% of the original and the added area is white |
| AC-4 | FR-3 | **Given** a print on grey, unevenly lit paper **When** white paper is on **Then** the corners of the download are white and the ridges are still visible, and with it off the paper keeps its tone |
| AC-5 | FR-4 | **Given** the page has just opened **When** the visitor looks at the size fields **Then** they show 240, 240, 20 and 50 |
| AC-6 | FR-4, FR-5 | **Given** width 300, height 300 and a range of 10 to 100 KB are typed **When** the file is made **Then** it is 300 by 300 px and between 10 and 100 KB |
| AC-7 | FR-5 | **Given** width 240, height 240 and a range of 20 to 50 KB **When** a file is made from a clear print, with white paper off and on **Then** `thumb-impression.jpg` is a valid 240 by 240 JPG of 20 to 50 KB tagged 200 DPI |
| AC-8 | FR-6 | **Given** a finished file **When** the result appears **Then** its pixel size and file size are each shown with pass or fail in words |
| AC-9 | FR-7 | **Given** a range of 200 to 300 KB at 240 by 240 px **When** the file is made **Then** the page says the smallest size cannot be reached, suggests more pixels or a lower smallest size, and the size row says fail |
| AC-10 | FR-8 | **Given** the page **When** the visitor reads the text beside the size fields **Then** it says to check their form's notice, without opening anything |
| AC-11 | TR-1 | **Given** the page has loaded and one file has been made **When** the browser goes offline and a second file is made and saved **Then** it works, and no request carries picture data |
| AC-12 | TR-2 | **Given** the built site **When** the accessibility scan and page checks run **Then** there are no violations and the page is in the hub, tool search and sitemap |
| AC-13 | TR-2 | **Given** only a keyboard **When** the visitor chooses a file, moves the crop, makes the file and saves it **Then** every step works with visible focus and the result is announced |
| AC-14 | TR-3 | **Given** the existing signature tests **When** they run unchanged **Then** they pass |

## 7. Edge cases

- EC-1: no ink is found -> a centred square crop is used and the page asks the visitor to place it by hand
- EC-2: writing next to the print, such as a name -> the crop may include it, and the page says to move the crop to the print only
- EC-3: a crop smaller than the chosen pixel size -> the file is made and the page warns that the print may look blurred
- EC-4: a photo taken sideways on a phone -> it is shown and saved upright
- EC-5: width and height differ -> the crop takes that shape, and the print is still not stretched
- EC-6: smallest size above largest size -> the page says so beside the fields and the button is disabled
- EC-7: a transparent PNG -> transparent areas become white

## 8. Error and failure scenarios

- ER-1: the file is not a picture the site can read -> the page says which types work and stays usable
- ER-2: the paper cannot be cleaned on this device -> the file is made from the original picture and the page says so
- ER-3: the browser runs out of memory -> a message suggests a smaller picture and nothing is saved

## UI contract

- `/resize-thumb-impression/`

## 9. Technical considerations

No API, database, accounts or new dependency. Prefer sharing the parts under `src/components/tool/` over adding many props to `src/components/SignatureTool.tsx`. The start values live in one place in `src/data/`.

## 10. Security and performance

A thumb impression is biometric data. It is read, drawn and encoded in the browser only; it is not uploaded, stored or kept after the tab closes, and the page says so. The site's existing input and pixel limits bound memory.

## 11. Testing and verification

- `pnpm test`: square crop around the ink, added white, start values and limits (AC-1, AC-3, AC-5, AC-9).
- `pnpm test:e2e`: the page in Chrome, Firefox and WebKit, with decoded downloads, DPI, offline use, keyboard, accessibility scan and the existing signature tests (AC-1 to AC-14).
- `pnpm check`, `pnpm build`, `pnpm verify:html`, `pnpm verify:html:strict` and `pnpm verify:privacy`: types, build and page rules (AC-12).

## 12. Assumptions and unresolved decisions

- Assumed: no exam is named as a preset, because the owner deferred the exam preset pack (OPP-011) and rules change each cycle.
- Assumed: JPG only, because the recorded form rules are JPG and one format keeps the page simple.
- Assumed: the file is tagged 200 DPI, because the recorded IBPS rule names it and the tag does not change the picture.
- Assumed: white paper is off by default, as on the signature page, because cleaning can thin faint ridges.
- Assumed: test prints are drawn by code, so no real person's fingerprint enters the public repository.
- Assumed: the address is `/resize-thumb-impression/`, matching `/resize-signature/`.
- Measured on 2026-12-27 with drawn prints in Chromium: at 240 by 240 px, quality 95 gave 11 to 20 KB and quality 100 gave 30 to 59 KB, so 20 to 50 KB can be reached without padding. Real prints were not measured.

### Key decisions

| ID | Decision | Options considered | Choice | Decided by |
|----|----------|--------------------|--------|------------|
| D-1 | What the first version covers | Thumb impression only: one page, one job, smallest build. Also the handwritten declaration: the same forms ask for it, but it is a wide page of handwriting that needs its own crop and readability checks. | Thumb impression only | sourav |
| D-2 | What the size fields show when the page opens | 240 by 240 px and 20 to 50 KB, changeable: ready at once for the bank forms on record, but wrong for a form with other rules if the visitor does not check. Empty: never wrong, but every visitor must find and type four numbers. | 240 by 240 px and 20 to 50 KB, changeable | sourav |

## 13. Approval history

| Date | Action | By | Note | Content hash |
|------|--------|----|------|--------------|
| 2026-12-27 | approve | sourav | Approve FEATURE-083 | sha256:ffc85677e578ad852ca2e0ab2a1180ed64521d929fc28a9a44ba9ac41f518930 |

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-27 | feat/feature-083-thumb-impression-resizer | AC-1 to AC-14 | none | owner to try a photo of a real thumb print on a phone and read the page wording; Search Console data after launch | Page `/resize-thumb-impression/`. **Decisions:** (1) when a square around the print does not fit in the picture, the box starts as the ink area and white is added in the file; the first resize brings it back to the file's shape; (2) typing another width and height reshapes the box from the same area, so it does not grow; (3) a smallest size counts 1,024 bytes per KB and a largest size 1,000, as elsewhere on the site, and the result shows the bytes; (4) no exam is named on the page. Reviewed once by a separate reviewer: no Critical or High finding, 3 Medium and 7 Low, all fixed and tested; the fixes were not reviewed again. Built in a cloud session where only Chrome was available, so Firefox and WebKit are covered by CI. Only drawn prints were tested. |
