---
type: feature-spec
id: FEATURE-075
opportunity: OPP-090
status: ready
delivery: partial
product_revision: 6
created: 2026-12-24
---
# UPSC photo and triple-signature page (prepare and check both files in one visit)

## 1. Feature overview

One page where an applicant prepares both UPSC upload files, the photo and the sheet with three signatures, sees each published rule as pass, fail or "check yourself", and downloads both with the right names. Everything runs in the browser.

## 2. Problem statement

UPSC rejects files outside its rules: a JPG photo named "photo" of 20 to 200 KB with the face covering about 75 percent on a plain white background, and a JPG named "signature" of 20 to 100 KB, 350 to 500 pixels, holding exactly three signatures one below another with gaps, in black ink on unlined white paper. [E: fact; high; https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf; 2026-12-24] SizeTune can crop and compress such files but names and checks none of the rules. [E: fact; high; repo:src/components/SignatureTool.tsx; 2026-12-24]

## 3. Business justification

OPP-090, approved by the owner on 2026-12-24, including an exception to the growth plan's hold on UPSC pages. It is a timed test of exam demand: Civil Services 2027 applications are scheduled for 13 January to 2 February 2027. [E: fact; medium; https://news.careers360.com/upsc-exam-calendar-2027-out-upsc-gov-in-cse-ifs-prelims-on-may-23-recruitment-exam-nda-na-cds-ii; 2026-12-24] Rivals already offer similar tools. [E: fact; medium; https://fincalculator.in/signature-generator/upsc-signature-size; 2026-12-24]

## 4. Target users and personas

- **UPSC applicant on a phone** — has a photo and a signed sheet photographed at home and needs both accepted first time.

## 5. User stories

- As an applicant, I want to prepare my photo and signatures on one page so that I do not guess the limits.
- As an applicant, I want to see which rules my files meet and which I must check myself.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One new page with a photo step and a signature step, each accepting one picture. | [Approved] |
| FR-2 | Photo step: crop with a face-coverage guide, then save `photo.jpg` within the KB limits (default 20 to 200 KB). | [Approved] |
| FR-3 | Signature step: take one picture of the signed sheet, trim it, offer paper clean-up that whitens the background and keeps the ink dark, and save `signature.jpg` within the KB and pixel limits (default 20 to 100 KB, both sides 350 to 500 px). | [Approved] |
| FR-4 | The tool never copies, repeats or joins signatures to make three. | [Approved] |
| FR-5 | List each rule as pass, fail or "check yourself". Measurable rules (format, KB, pixels, file name) are computed; face coverage, three signatures, black ink, unlined paper, gaps and background are "check yourself". | [Approved] |
| FR-6 | Limits are editable fields, filled with the defaults above. | [Approved] |
| FR-7 | Show a link to the official instruction and the date it was read, and say that passing these checks does not guarantee acceptance and that the current notice prevails. | [Approved] |
| FR-8 | Say that UPSC also captures a live photograph on its portal and compares it with the uploaded one. | [Suggestion] |
| FR-9 | Link the page from the signature pages, the tool directory and the related-tools list. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file content leaves the device and no third-party origin is added. | `pnpm verify:privacy` passes |
| NFR-2 | No new dependency and no size regression on other pages. | `package.json` dependencies unchanged; `pnpm verify:html` size budget passes |
| NFR-3 | Usable on a phone and by keyboard. | Axe specs pass; no horizontal scroll at 375 px |
| NFR-4 | Page content is its own, not a copy of the signature pages. | `pnpm verify:html:strict` similarity limit passes |

## 8. User journeys and expected UX

1. The page states the two files and their rules in a short table with the source and date.
2. Photo: choose a picture, set the crop using the face guide, press Prepare photo, see the size and download `photo.jpg`.
3. Signature: choose the picture of the signed sheet, confirm the crop, optionally switch on clean-up and compare before and after, press Prepare signature, download `signature.jpg`.
4. Each result lists its rules with pass, fail or "check yourself".
Either step works alone. Changing a setting clears that step's old result.

## 9. Technical considerations

**Constraints from the existing system:** the engine targets a maximum and minimum in KB and never pads a file. [E: fact; high; repo:ARCHITECTURE_DECISION_RECORD.md; 2026-12-24] Ink detection for trimming exists in `src/components/tool/trim.ts`, crop in `CropEditor` and `crop.ts`, and the current black-and-white effect uses one global threshold, which leaves uneven shadows. [E: fact; high; repo:src/lib/effects.ts; 2026-12-24]

**Suggested approach [Suggestion — implementer may choose otherwise]:** a local (neighbourhood-based) threshold or background flattening in a pure, tested module, kept separate so OPP-089 step 2 can reuse it. A sheet that is mostly white may compress below 20 KB even at top quality; prefer the larger allowed pixel size, and if it is still below the minimum, show it as a fail with advice (less aggressive clean-up, or no clean-up). Both sides between 350 and 500 px satisfies the instruction however it is read.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-2 | **Given** a portrait photo **When** it is cropped and prepared **Then** `photo.jpg` is a JPEG of 20 to 200 KB (decimal KB as the engine counts) |
| AC-2 | FR-3 | **Given** a photographed sheet with three signatures **When** prepared **Then** `signature.jpg` is a JPEG with both sides 350 to 500 px and 20 to 100 KB, or the result says which limit failed |
| AC-3 | FR-3 | **Given** a sheet with grey, unevenly lit paper **When** clean-up is on **Then** the background is white and the three strokes remain unbroken in the test picture |
| AC-4 | FR-4 | **Given** a sheet with one signature **When** prepared **Then** the output contains that one signature only and no control offers to duplicate or join |
| AC-5 | FR-5 | **Given** a finished file **When** results show **Then** computed rules show pass or fail and visual rules show "check yourself", never pass |
| AC-6 | FR-6 | **Given** the maximum is edited to 300 **When** prepared **Then** the new limit is used and shown |
| AC-7 | FR-7 | **Given** the built page **When** read **Then** it has the official link, the read date and the no-guarantee sentence |
| AC-8 | NFR-1 | **Given** a full session **When** network requests are logged **Then** none carries file content |

## 11. Edge cases

- Picture smaller than 350 px → enlarge only with a warning that detail does not improve.
- Very wide or tall sheet → pad with white to reach the allowed pixel range rather than distort.
- Faint ink erased by clean-up → the before and after view lets the user switch it off.
- Result below the minimum KB → fail with advice; no filler added.
- Edited limits that conflict (minimum above maximum) → inline message.

## 12. Error and failure scenarios

- File is not a JPEG, PNG or WebP, or is damaged → the existing message naming the problem.
- Too large for the device → existing size limit message; the other step's result stays.

## 13. Security and privacy considerations

- Photos and signatures are processed locally, not stored and not sent. Signatures are sensitive; nothing new is persisted. Cropping or cleaning a signature is allowed; producing signatures the applicant did not write is not.

## 14. Out of scope

- Bank exam, GATE, SSC or other exam pages (OPP-011 stays deferred).
- Automatic face detection, signature counting, or any AI model.
- Live photograph capture, background replacement, transparent PNG export.
- Step 2 of OPP-089 for the general signature pages.

## 15. Dependencies

- The KB engine, crop and trim modules.
- Owner: recheck the limits on 13 January 2027 when the notification appears.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and clicks for queries containing "upsc" | none | None set; reopen OPP-011 if the page earns exam-name impressions | Search Console, 28 days after release and after 2 February |

## 17. Research references

- Originating opportunity: OPP-090
- [E: fact; high; https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf; 2026-12-24] Official file rules (PDF created 4 February 2026).
- [E: fact; medium; https://news.careers360.com/upsc-exam-calendar-2027-out-upsc-gov-in-cse-ifs-prelims-on-may-23-recruitment-exam-nda-na-cds-ii; 2026-12-24] Application window.

## 18. Unresolved decisions

- Whether to add the clean-up to the general signature pages later (not blocking).
- An ESE 2027 notice reportedly allows a larger signature limit; recheck on 13 January (not blocking; fields are editable).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/components/SignatureTool.tsx`, `src/components/tool/{trim,crop,engine,options}.ts`, `src/lib/effects.ts`, `docs/growth/LANDING_PAGE_STRATEGY.md` (the owner lifted the UPSC hold for this page only), [official instruction](https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf)
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented. Add the page to the sitemap and tool list as other pages are.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** unit tests for clean-up and rule checks (AC-3 to AC-6); Playwright for AC-1, AC-2 and AC-8; `pnpm verify:html`, `verify:html:strict`, `verify:privacy`.
- **Timing:** aim to release before 13 January 2027.

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 0b8dbac, 910e1e3), not pushed | AC-1 to AC-6, AC-8; AC-7 in part | AC-7: the official address is plain text on the page and the link is in the photo size guide, because verify:privacy bars links to other sites on tool pages | owner to accept that wording of AC-7 or allow the link; recheck the UPSC limits on 13 January 2027; an older UPSC FAQ gives other limits | tested with generated sheets, not with real phone photos |
