---
type: feature-spec
id: FEATURE-058
opportunity: OPP-013
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Client-side image-to-PDF and JPG-to-PDF

## 1. Feature overview

One in-browser workbench at `/image-to-pdf/` that turns one or more images (JPG, PNG, WebP) into a single PDF: the user adds images, orders them, picks page size and orientation, and downloads the PDF. [Approved] Images pass through the existing resize step before embedding so the PDF stays small, and nothing is uploaded. [Approved] A second landing page, `/jpg-to-pdf/`, may mount the same workbench only if it carries its own unique copy (see FR-8).

## 2. Problem statement

Forms often ask for a document as PDF, so applicants must convert a photo or scan. No user statement was found, so the need is assumed. [E: assumption; low; user:none found, owner direction to broaden tools; 2026-11-17] Autocomplete shows "jpg to pdf under 1mb". [E: inference; low; search:suggestqueries.google.com compress pdf to 100kb; 2026-11-17] SizeTune has no PDF output today. [E: fact; high; repo:.product/PRODUCT.md; 2026-12-13]

## 3. Business justification

Owner direction is to broaden the domain with client-side tools. [E: fact; high; repo:.product/PRODUCT.md; 2026-12-13] "jpg to pdf" is a large keyword at iLovePDF (about 7.5M estimated searches, India-filtered Semrush; an estimate, low confidence). [E: inference; low; https://www.semrush.com/website/ilovepdf.com/overview/; 2026-11-17] Competition is extreme (iLovePDF, Smallpdf, many client-side tools), so this is not a differentiator; its value is pairing with the KB resizer. Expected value is unknown. Originating opportunity: OPP-013 (ratings: user_value 2, differentiation 1, feasibility 3).

## 4. Target users and personas

- **Form applicant** — holds a phone photo or scan of a certificate and a portal that wants PDF; frustrated by installing software or uploading private documents.
- **Multi-page submitter** — has several photos (front and back of an ID) that must become one PDF.

## 5. User stories

- As a form applicant, I want to turn my photo into a PDF in my browser so that my document never leaves my device.
- As a multi-page submitter, I want to order several images into one PDF so that the portal receives a single file.
- As a form applicant, I want the images shrunk before embedding so that the PDF stays small.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The tool shall accept one or more images, allow reordering and removal, and build one PDF with one image per page. | [Approved] |
| FR-2 | The tool shall run entirely in the browser with no upload. | [Approved] |
| FR-3 | Each image shall go through the existing resize step before it is embedded, and the page shall show the resulting PDF size. | [Approved] |
| FR-4 | The PDF shall be built with pdf-lib (MIT) or a permissively licensed fork. | [Approved] |
| FR-5 | The tool shall offer page size (A4, Letter, fit to image), orientation and margin options, defaulting to A4 portrait with the image fitted inside the page without cropping or stretching. | [Suggestion] |
| FR-6 | The tool shall cap the number of images and total input bytes, and name any file left out, as `JoinTool` does (12 images, 60 MB). | [Suggestion] |
| FR-7 | A hub entry for `/image-to-pdf/` shall be added to `src/data/tools.ts` with a blurb and at least two related tools, and the page shall appear in the sitemap. | [Approved] |
| FR-8 | Each page shall have at least 300 words of unique copy, its own title, description, H1, canonical and `webApplicationLd` JSON-LD. Variant pages (for example `/jpg-to-pdf/`) are added only if their copy is unique; otherwise one page covers all image types (cluster rule: one workbench per family, no per-keyword pages). | [Approved] |
| FR-9 | The page shall link to the KB resizer and explain that a PDF size limit is reached by lowering image quality; a "PDF under N KB" target is not part of this feature (OPP-036). | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file content leaves the device. | Network panel shows no request carrying file bytes; `node scripts/verify-privacy.mjs` passes |
| NFR-2 | PDF code loads only on the PDF page. | Existing image pages' first-load size unchanged (`scripts/verify-html.mjs`) |
| NFR-3 | Controls are keyboard operable and labelled, including Move earlier/later and Remove. | Existing axe checks pass; reorder works with keyboard only |
| NFR-4 | A 12-image set of 4 MP photos completes without crashing the tab on a mid-range phone. | Manual check on a real phone; limits to be confirmed |

## 8. User journeys and expected UX

Happy path: visitor opens `/image-to-pdf/`, drops or picks images, sees thumbnails in order, moves or removes them, chooses page size and orientation, presses Make PDF, sees progress, then a result panel with page count, file size and a Download PDF button. Alternates: one image only; a rejected file (message names it, others continue); over the cap (message lists what was left out). States: empty (dropzone), loading (progress), error (message with next step), done (download plus link to the KB resizer). Reuse `Dropzone`, `ui.ts` button styles and the list pattern in `src/components/JoinTool.tsx`.

## 9. Technical considerations

**Constraints from the existing system:**
- Tools are Preact islands under `src/components/` mounted by an Astro page with `Base`, `Hero`, `Prose`, `RelatedTools` and `webApplicationLd`. [E: fact; high; repo:src/pages/join-images.astro; 2026-12-13]
- `JoinTool` already implements a multi-image list with Earlier/Later/Remove, a 12-image cap and a 60 MB total cap. [E: fact; high; repo:src/components/JoinTool.tsx; 2026-12-13]
- The compression engine is reached only through `src/components/tool/engine.ts`; it runs a worker, enforces 25 MiB and 100 MP limits and a 16 MP output ceiling. [E: fact; high; repo:src/lib/engine/limits.ts; 2026-12-13]
- `package.json` has no PDF library; pdf-lib or a fork must be added as a dependency. [E: fact; high; repo:package.json; 2026-12-13]
- Tool script chunks are served with `script-src 'self'; connect-src 'none'`, so the library must be bundled, not fetched. [E: fact; high; repo:public/_headers; 2026-12-13]
- The build verifiers forbid dynamic `import()` and third-party origins on tool routes, so the PDF library must be imported statically into the page's island. [E: fact; high; repo:src/components/tool/engine.ts; 2026-12-13] [E: fact; high; repo:scripts/verify-html.mjs; 2026-12-13]
- Tools are registered by adding an entry to `TOOLS` in `src/data/tools.ts`; `tests/tools-data.test.ts` requires a real page file, a blurb over 20 characters, a known family and at least two related tools. [E: fact; high; repo:src/data/tools.ts; 2026-12-13] [E: fact; high; repo:tests/tools-data.test.ts; 2026-12-13]
- pdf-lib is MIT, last pushed 2024-07-17; the `@cantoo/pdf-lib` fork is MIT, pushed 2026-09-11. [E: fact; high; https://api.github.com/repos/Hopding/pdf-lib; 2026-11-17] [E: fact; high; https://api.github.com/repos/cantoo-scribe/pdf-lib; 2026-11-17]
- Verifier and privacy gates were written for image tools (OPP-005 dependency). [E: inference; medium; repo:scripts/verify-privacy.mjs; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Add `src/lib/pdf-images.ts` with pure page-layout maths (fit image into page with margin, unit tested like `src/lib/join-layout.ts`) and `src/components/ImagePdfTool.tsx`. For each image, call `processImage` from `tool/engine.ts` with a JPEG quality or max-edge setting (default a quality that keeps text legible), then `PDFDocument.embedJpg` and draw. Convert PNG/WebP through the engine to JPEG first, so only JPEG embedding is needed. Add a new `pdf` family to `FAMILIES` (shared with FEATURE-059; whichever lands first adds it) or use `convert`.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** three images added in order A, B, C **When** the user moves C before A and presses Make PDF **Then** the PDF has three pages in order C, A, B. |
| AC-2 | FR-1 | **Given** a list of images **When** the user removes one **Then** it is absent from the PDF and the page count matches. |
| AC-3 | FR-2 | **Given** the page open with the network panel recording **When** a PDF is made **Then** no request carries file bytes and `verify-privacy` passes. |
| AC-4 | FR-3 | **Given** a 4 MB JPEG **When** it is embedded **Then** the result panel shows a PDF size smaller than the source file's size at the default setting. |
| AC-5 | FR-4 | **Given** `package.json` after the change **When** the PDF library licence is checked **Then** it is MIT, Apache-2.0 or BSD and not AGPL/GPL. |
| AC-6 | FR-5 | **Given** a landscape photo and A4 portrait **When** the PDF is made **Then** the image is fully visible, centred, not stretched, inside the margins. |
| AC-7 | FR-6 | **Given** 13 images are added **When** the 13th is added **Then** it is left out and the message names it. |
| AC-8 | FR-7 | **Given** the built site **When** `TOOLS` and the sitemap are read **Then** `/image-to-pdf/` appears once in each and `tests/tools-data.test.ts` passes. |
| AC-9 | FR-8 | **Given** each new page **When** the build verifiers run **Then** the page has 300 or more unique words, a unique title, H1, description and canonical, and passes the near-duplicate check in `scripts/verify-html.mjs`. |
| AC-10 | FR-9 | **Given** the done state **When** the result shows **Then** a link to the KB resizer is present and the copy states PDF size depends on image quality. |
| AC-11 | FR-1 | **Given** the layout maths **When** unit tests run on portrait, landscape, square and tiny images **Then** the placed box stays inside the page and keeps the image's aspect ratio. |

## 11. Edge cases

- Single image → one-page PDF.
- Image with EXIF rotation → drawn upright (the engine applies orientation).
- PNG with transparency → flattened onto white, stated in the page notes.
- Animated WebP/GIF → first frame only, with a note; or refuse (see section 18).
- Duplicate file names → no problem; the list keys on an internal id.
- A very tall scan (aspect over 4:1) → fitted to page width; if it cannot be read, the user is told to choose "fit to image" page size.

## 12. Error and failure scenarios

- Unsupported or corrupt file → that file is skipped with a message naming it; the rest continue.
- File over 25 MiB or over the pixel limit → existing `EngineError` message, file skipped.
- Total over the cap → the extras are left out and named.
- Out of memory or PDF build throws → "Could not build the PDF on this device. Try fewer or smaller images." No partial file offered.
- Zero valid images → the Make PDF button stays disabled.

## 13. Security and privacy considerations

Files are read with the File API and processed in the page and worker; nothing is sent over the network (CSP `connect-src 'none'`). Output is created as a Blob URL and revoked after use. No account, cookie or storage of file content. Abuse surface is limited to local memory exhaustion, handled by the caps. A third-party library enters the bundle, so its licence and a lockfile pin are required.

## 14. Out of scope

- Compressing an existing PDF (OPP-003) and "PDF under N KB" targeting (OPP-036).
- PDF to JPG (merged into OPP-013 as a later idea, not in this feature).
- Page-per-keyword or per-size variants without unique copy.
- OCR, password protection, PDF editing (FEATURE-059 covers page tools).

## 15. Dependencies

- OPP-005 platform work: satisfied in part by `src/data/tools.ts` and the shared tool components; verifier gates for non-image tools may need an update.
- The existing engine (`src/lib/engine`) and `src/components/tool/*`.
- A permissively licensed PDF library (new dependency).
- Sequencing with OPP-003 Phase 0 is an owner decision (section 18).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Search Console impressions for the new page after 28 days | 0 (page does not exist) | Unknown; set after first read | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |
| Completed PDF builds | unknown | Unknown; no analytics exist for tool use | Only if privacy-safe counting is approved (not assumed) |

## 17. Research references

- Originating opportunity: OPP-013
- [E: inference; low; https://www.semrush.com/website/ilovepdf.com/overview/; 2026-11-17] keyword size estimate for "jpg to pdf".
- [E: fact; high; https://github.com/Hopding/pdf-lib; 2026-11-17] pdf-lib is MIT.
- [E: fact; high; repo:src/components/JoinTool.tsx; 2026-12-13] multi-image list pattern to reuse.
- Related: OPP-036 (image to PDF under a KB cap), OPP-003 (PDF compression).

## 18. Unresolved decisions

- Whether to ship a separate `/jpg-to-pdf/` page; default Suggestion: no, until unique copy exists (the cluster rule).
- Sequencing against OPP-003 Phase 0 (owner decision, not blocking this build).
- Animated images: first frame with a note, or refuse. [Suggestion] first frame with a note.
- PDF library choice: `pdf-lib` or `@cantoo/pdf-lib`. [Suggestion] the fork if its bundle size and API match.
- Default image quality in the PDF. [Suggestion] the engine's default JPEG quality, adjustable.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/JoinTool.tsx`, `src/lib/join-layout.ts`, `src/components/tool/engine.ts`, `src/components/tool/Dropzone.tsx`, `src/pages/join-images.astro`, `src/pages/_seo.ts`, `src/data/tools.ts`, `tests/tools-data.test.ts`, `tests/join-layout.test.ts`, `public/_headers`, `scripts/verify-privacy.mjs`, `scripts/verify-html.mjs`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-11 and AC-1/AC-2 ordering logic as unit tests (`tests/pdf-images.test.ts`, parse output page count with the library); AC-8 via `tests/tools-data.test.ts`; AC-3, AC-5, AC-9 via `CI=1 pnpm run verify` and the verify scripts; AC-4, AC-6, AC-7, AC-10 by a Playwright check on the built page.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-058-client-side-image-to-pdf-and-jpg-to-pdf | AC-1 to AC-11 | none | Owner review of copy; manual check of a 12-image 4 MP set on a real phone (NFR-4); Search Console impressions for /image-to-pdf/; `pi transition OPP-013 Implemented` (pi not installed in this run) | Tier T2. Section 18 decisions taken per the spec Suggestions: no separate /jpg-to-pdf/ page (cluster rule; the one page covers JPG, PNG, WebP); animated WebP uses its first frame, with a note in the copy; default image quality is JPEG 80 with a 2,000 px longest side, adjustable (High 90, Balanced 80, Small 60). Library: new dependency `pdf-lib` 1.17.1 (MIT; its dependencies @pdf-lib/standard-fonts, @pdf-lib/upng MIT, pako MIT AND Zlib, tslib 0BSD), pinned in package.json and the lockfile. The `@cantoo/pdf-lib` fork (MIT) was tried and not used: its chunk was about 248 KB gzipped against 179 KB, it added more transitive dependencies and 13 external-URL strings for the privacy gate. One privacy allow-list entry added (pdf-lib's default Producer string, a github.com address that is overwritten with "SizeTune" before saving and never fetched). Page /image-to-pdf/, src/lib/pdf-images.ts, src/components/ImagePdfTool.tsx. PNG and WebP go through the engine to JPEG, so only JPEG embedding is used; transparency is flattened onto white. Review was a self-review, not independent. Verification: `pnpm test` exit 0 (1270 unit tests), `CI=1 pnpm run test:e2e` exit 0 (580), `astro check` 0 errors, `verify:html`, `verify:html:strict` and `verify:privacy` exit 0. Ads e2e not run. |
