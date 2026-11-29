---
type: feature-spec
id: FEATURE-045
opportunity: OPP-068
status: draft
product_revision: 3
created: 2026-11-29
---
# PDF extras (PDF to text and PDF crop)

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions". Status stays `draft` while any `[BLOCKING]` decision is open (section 18).

## 1. Feature overview

One browser-only PDF workbench with two modes: extract the text of a PDF as plain text, and crop a PDF's pages to a smaller area. No file is uploaded; both modes run on the user's device. The outcome is two more PDF tools on the same domain, built on the permissive libraries the owner named (pdfjs-dist, Apache-2.0; pdf-lib, MIT). Watermark and markdown or HTML to PDF were dropped from scope after review.

## 2. Problem statement

People look for a free "PDF to text converter" and for ways to cut a PDF down to part of a page; Google autocomplete returns suggestions for "pdf to text converter free online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pdf+to+text+converter+free+online; 2026-11-29] No search volume, SERP strength or user statement was gathered, so the size of the need is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] A crop-specific query was not recorded in the opportunity; the crop mode rests on the owner's approval, not on query evidence. [E: unknown; low; search:no crop query in OPP-068 evidence; 2026-11-29]

## 3. Business justification

Objective: add a related tool to the same site and engine, in line with the owner's breadth strategy. PDF tools lead multi-tool traffic: iLovePDF is about 285M visits in three months against 32M for iLoveIMG (Similarweb estimates, not measured by us). [E: inference; low; https://www.similarweb.com/website/ilovepdf.com/; 2026-11-29] The incumbent uploads files and deletes them within 2 hours, so "never leaves your device" is a real contrast with it, though other browser-side tool sites exist. [E: fact; high; https://www.ilovepdf.com/help/security; 2026-11-29] [E: fact; low; search:free browser-based tools site client-side no upload; 2026-11-29] Owner approved on 2026-11-29 (user: "Approve my picks", reply to the decision sheet). The opportunity is Low confidence, tier Needs evidence, and was independently reviewed in round 8 with scope cuts applied; approval does not upgrade the evidence. Originating opportunity: OPP-068 (score 64, effort M). Expected value is unknown; Search Console data after launch is the test. One distinct workbench; no per-keyword pages (scaled-content and doorway gate). [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29]

## 4. Target users and personas

- **Form applicant or student with a PDF** — has a PDF (for example a scanned or exported document) and needs its text copied out, or a page trimmed to part of the sheet. Wants no upload and no account. Frustration: incumbents upload the file. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Office or admin user** — needs to reuse text from a text-based PDF, or remove margins and headers before sharing.

## 5. User stories

- As a user with a text-based PDF, I want to get its text as a copyable or downloadable plain-text file so that I can reuse it without retyping.
- As a user with a PDF page that has extra margins or content, I want to crop its pages to the area I choose so that I get a smaller, cleaner PDF.
- As a privacy-conscious user, I want the work done in my browser so that my document is never uploaded.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | A PDF-to-text mode extracts the text of a user-selected PDF using pdfjs-dist (Apache-2.0) and offers the result as on-screen text with copy and a `.txt` download. | [Approved] |
| FR-2 | A PDF-crop mode crops the pages of a user-selected PDF to a user-defined area using pdf-lib (MIT) and offers the cropped PDF as a download. | [Approved] |
| FR-3 | All processing runs in the browser; no file content is uploaded or sent to any server. | [Approved] |
| FR-4 | Both modes live on one distinct workbench page (tabs or a mode switch), not one page per mode, per keyword or per variant. | [Approved] |
| FR-5 | Watermark and markdown or HTML to PDF are not built. | [Approved] |
| FR-6 | The chosen libraries are permissively licensed and self-hosted; no AGPL or GPL code is in the bundle, and their licence texts are recorded in the PR. | [Approved] |
| FR-7 | The page has its own guide and FAQ text and passes the near-duplicate, privacy and CSP gates. | [Approved] |
| FR-8 | If a PDF has no extractable text (for example a scanned image), the text mode says so and does not show an empty result as success. | [Suggestion] |
| FR-9 | Password-protected or unreadable PDFs are refused with a clear message in both modes. | [Suggestion] |
| FR-10 | Crop area is chosen by margin values (top, bottom, left, right) with a page preview, with an option to apply to all pages or a chosen page range. | [Suggestion] |
| FR-11 | Input size and page count are capped with a clear message, with caps set after a real-device test. | [Suggestion] |
| FR-12 | Libraries load only on this page (lazy), and the pdf.js worker is self-hosted. | [Suggestion] |
| FR-13 | Text extraction keeps page order and shows a page break marker between pages. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages; PDF code loads only on the new page. | `pnpm run verify:html` size budget unchanged for existing routes. |
| NFR-2 | No third-party origins at runtime; no file content leaves the device. | `pnpm run verify:privacy` passes; Playwright network log shows no request carrying file bytes. |
| NFR-3 | Strict CSP on the tool route holds, including for the PDF worker. | `verify:privacy` P2 and `verify:html` CSP checks pass with `worker-src` still `'self'` or `'none'`, and no `unsafe-eval`. |
| NFR-4 | Near-duplicate gate passes. | `verify:html` reports no near-duplicate pair above Jaccard 0.35 for the new route. |
| NFR-5 | Accessible, keyboard-operable UI matching existing tool pages. | Axe specs pass on the new page on desktop and mobile; every control reachable by keyboard. |
| NFR-6 | A multi-page PDF does not freeze the page. | Extraction and crop run off the main thread or yield, with a visible progress state; a test PDF at the page cap keeps the UI responsive (target set after the device test, FR-11). |

## 8. User journeys and expected UX

Pattern: one island on one Astro page, like the date workbench (`src/pages/date-calculators.astro` mounting `DateTools.tsx`), with a Hero, the island, a `noscript` notice, and prose guide plus FAQ below, then `RelatedTools`. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] File picking reuses the existing Dropzone and shared UI classes (`src/components/tool/ui`). [E: fact; high; repo:src/components/DateTools.tsx; 2026-11-29]

Happy path, text: choose the PDF tab "PDF to text" → pick a PDF → progress shows page n of N → text appears in a read-only box with Copy and Download .txt buttons.

Happy path, crop: choose "Crop PDF" → pick a PDF → a preview of a page and margin controls → set the crop → choose all pages or a range → Download cropped PDF, with a line showing the new page size.

States: empty (no file, instructions shown), loading (progress), success (result and actions), error (message, page stays usable), no-text (FR-8 message pointing to the existing image-to-text tool if built, otherwise plain wording). A "Choose another file" action resets the state.

## 9. Technical considerations

**Constraints from the existing system:** Astro static pages with Preact islands; pages are built from `src/pages/*.astro`. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] The image engine runs in a Web Worker with its own contract, so a PDF path needs its own. [E: fact; high; repo:docs/engine/ENGINE.md; 2026-11-17] No PDF library is installed today (`package.json` has no pdf dependency). [E: fact; high; repo:package.json; 2026-11-29] Tool routes need a strict CSP: `worker-src` must be exactly `'self'` or `'none'`, no `blob:` or `data:` there, no `unsafe-*`, no third-party origin. [E: fact; high; repo:scripts/verify-lib.mjs; 2026-11-29] `verify-html` fails any pair of same-type pages above Jaccard 0.35 and enforces word floors and a FAQ heading. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] A one-page guard test exists for the date workbench (one page mounts the island); a similar guard fits this feature. [E: fact; high; repo:tests/date-page.test.ts; 2026-11-29] Registry data for navigation and related tools is in `src/data/tools.ts`. [E: fact; high; repo:src/data/tools.ts; 2026-11-29]

Library facts: pdfjs-dist is Apache-2.0 and pdf.js is active. [E: fact; high; https://registry.npmjs.org/pdfjs-dist/latest; 2026-11-29] pdf-lib is MIT but its last release is 1.17.1, so it is a maintenance risk. [E: fact; high; https://registry.npmjs.org/pdf-lib/latest; 2026-11-29] Licences are from package metadata, not a legal review, and transitive licences were not checked (A-005). [E: assumption; low; ref:A-005 in .product/attention.md; 2026-11-29] A maintained MIT fork, `@cantoo/pdf-lib`, was named in earlier specs as an option. [E: fact; medium; https://github.com/cantoo-scribe/pdf-lib; 2026-11-17]

Overlap: FEATURE-033 FR-2 already approves a rectangle crop of a page region for all pages (label cropper). The crop mode here must share code and the PDF decision with it, not duplicate it. [E: fact; high; repo:.product/features/FEATURE-033.md; 2026-11-29]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Lazy-load pdfjs-dist and its worker only on this page, with the worker file served from the site (same origin). For text, call `getTextContent` per page and join items with spaces and line breaks by vertical position; release each page after use. For crop, use pdf-lib to load the file, set each page's crop box (and media box if needed) to the chosen rectangle, and save; show the preview by rendering one page with pdfjs to a canvas. Either keep the pdf-lib dependency pinned and note the maintenance risk, or use the maintained fork if the legal read accepts it. Do not add OCR.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a fixture PDF with known text on two pages **When** the user selects it in the text mode **Then** the output contains that text in page order and the Copy and Download .txt actions are enabled. |
| AC-2 | FR-1 | **Given** extracted text **When** the user presses Download .txt **Then** a UTF-8 `.txt` file with the same text is saved. |
| AC-3 | FR-2 | **Given** a fixture PDF page of known size **When** the user sets margins and presses Download **Then** the saved PDF opens, has the same page count, and each cropped page's visible box equals the chosen rectangle within 1 point. |
| AC-4 | FR-2, FR-10 | **Given** a multi-page PDF **When** the user limits the crop to a page range **Then** only pages in the range are changed and the others keep their original size. |
| AC-5 | FR-3, NFR-2 | **Given** a session that processes a PDF in either mode **When** network requests are logged **Then** none carries file bytes or text and no request goes to a third-party origin. |
| AC-6 | FR-4 | **Given** the built site **When** pages are listed **Then** exactly one page mounts the PDF extras workbench holding both modes, and no page is created per mode or keyword. |
| AC-7 | FR-5 | **Given** the finished page **When** its UI and copy are reviewed **Then** no watermark or markdown or HTML to PDF feature is offered. |
| AC-8 | FR-6 | **Given** the chosen libraries **When** the build is inspected **Then** every added package is MIT or Apache-2.0, no AGPL or GPL code is bundled, and the licence text is recorded in the PR. |
| AC-9 | FR-7, NFR-4 | **Given** the build **When** `verify:html` runs **Then** the new route has its own guide and FAQ text and no near-duplicate pair above 0.35 is reported. |
| AC-10 | FR-8 | **Given** an image-only PDF with no text layer **When** it is processed in the text mode **Then** the UI states that no text was found and does not present an empty file as success. |
| AC-11 | FR-9 | **Given** a password-protected PDF **When** it is selected in either mode **Then** a clear refusal message appears and no output is offered. |
| AC-12 | FR-9 | **Given** a corrupt or non-PDF file **When** it is selected **Then** an error message names the problem and the page stays usable. |
| AC-13 | FR-11 | **Given** a file above the size or page cap **When** it is selected **Then** a clear message appears and processing does not start. |
| AC-14 | FR-12, NFR-1 | **Given** any existing page **When** it is loaded **Then** no PDF library or worker file is requested; **and Given** the new page loaded without a file **Then** the libraries are not requested until a file is chosen. |
| AC-15 | NFR-3 | **Given** the build **When** `verify:privacy` and `verify:html` run **Then** both pass and the PDF page's CSP keeps the exact tool-route values. |
| AC-16 | NFR-5 | **Given** the new page **When** axe runs on desktop and mobile and the page is used by keyboard only **Then** no violations are reported and both modes complete. |
| AC-17 | NFR-6, FR-13 | **Given** a fixture PDF at the page cap **When** extraction runs **Then** progress is shown and the page stays responsive, and pages are separated by a marker in order. |

## 11. Edge cases

- PDF with text in a right-to-left or non-Latin script → extract what pdf.js returns; no claim of layout fidelity; note that order may differ from visual order. [E: assumption; low; search:none run; 2026-11-29]
- PDF with multiple columns or tables → text reads in the order stored in the file; the guide says layout is not preserved.
- Crop rectangle larger than the page or zero-size → clamp or refuse with a message; never output an empty page.
- Pages of different sizes → margins apply per page; the preview shows the first selected page and says so.
- Rotated pages → the crop is applied in the page's visible orientation; test with a 90-degree page.
- Very large file or many pages → capped (FR-11).
- File that is not a PDF but has a `.pdf` name → AC-12.
- PDF with an existing crop box → the new crop is relative to the visible page, not stacked silently.

## 12. Error and failure scenarios

- Library or worker fails to load → message "This tool could not start; reload the page" with the page left usable; no silent empty result.
- Encrypted PDF → refusal (AC-11).
- Out-of-memory or worker crash on a large file → message suggesting a smaller file; state reset.
- Text extraction returns nothing → AC-10 message, not an empty download.
- pdf-lib cannot parse a file that pdf.js can read (or the reverse) → error naming the failing step; the other mode remains usable.
- Download blocked by the browser → the result stays on screen so the user can retry.

## 13. Security and privacy considerations

Data: the user's PDF, which may be an ID, medical or financial document; processed locally only, held in memory for the session, no retention, no storage. Authorisation: none; no account. Abuse cases: malformed or hostile PDFs aimed at the parser (run extraction off the main thread, cap size and pages, do not execute embedded scripts or load external resources); decompression-bomb style files (cap). Supply chain: pdfjs-dist and pdf-lib are new dependencies, to be pinned and self-hosted; pdf-lib is unmaintained since 1.17.1. Licence: package metadata only; legal read open (A-005). The no-upload claim must be backed by the network-log test in AC-5, not stated on trust. [E: fact; high; https://www.ilovepdf.com/help/security; 2026-11-29] The incumbent comparison on the page must not overclaim; use only what was verified.

## 14. Out of scope

- Watermark (overlaps OPP-055) and markdown or HTML to PDF (no verified client engine); both dropped after review.
- OCR of scanned PDFs (image to text is a separate opportunity, OPP-024).
- Merge, split, rotate, page numbers, extract pages (OPP-019), PDF to JPG (FEATURE-014), compression (FEATURE-003), security and signing (OPP-055).
- Editing text inside a PDF; layout-preserving conversion to Word, Excel or HTML.
- Server-side processing, accounts, paid tiers.
- Per-keyword, per-mode or per-variant pages.

## 15. Dependencies

- OPP-003 / FEATURE-003: Phase 0 demand gate and the permissive-library decision (A-003). Phase 0 pages are delivered; the Search Console readout is still pending. [E: fact; high; repo:.product/features/FEATURE-003.md; 2026-11-29]
- OPP-019 (PDF page tools): the opportunity says to add these to that toolset. OPP-019 is still Discovered, so it does not exist. [E: fact; high; repo:.product/opportunities.md; 2026-11-29]
- Legal read of library licences (A-005), including transitive dependencies.
- FEATURE-033 (rectangle crop) for shared crop code and the single PDF-library decision.
- FEATURE-014, FEATURE-021 (pdf.js, pdf-lib usage elsewhere) for shared worker and loader code.
- OPP-005 platform note applies once another tool page is committed; check it before adding navigation or shared layout.
- New npm packages: pdfjs-dist, pdf-lib (or its maintained fork).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Share of test PDFs extracted or cropped correctly | unknown | all fixture PDFs pass AC-1 to AC-4 | unit and e2e fixtures |
| Requests carrying file content | not applicable | zero | Playwright network log (AC-5) |

No traffic or revenue target is set: no baseline exists. [E: unknown; low; search:no Search Console data for this tool; 2026-11-29]

## 17. Research references

- Originating opportunity: OPP-068
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pdf+to+text+converter+free+online; 2026-11-29] A PDF-to-text query exists (not its volume).
- [E: inference; low; https://www.similarweb.com/website/ilovepdf.com/; 2026-11-29] PDF tools lead multi-tool traffic (estimate).
- [E: fact; high; https://www.ilovepdf.com/help/security; 2026-11-29] Incumbent uploads files and deletes them within 2 hours.
- [E: fact; high; https://registry.npmjs.org/pdfjs-dist/latest; 2026-11-29] pdfjs-dist is Apache-2.0.
- [E: fact; high; https://registry.npmjs.org/pdf-lib/latest; 2026-11-29] pdf-lib is MIT, last release 1.17.1.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content policy basis for the one-workbench gate.
- Attention items A-003 (PDF sequencing) and A-005 (library licence review), `.product/attention.md`.

## 18. Unresolved decisions

- **[BLOCKING] Library licence review (A-005).** Legal read of pdfjs-dist and pdf-lib, including transitive licences, before any PDF library ships. Package metadata only has been checked; the owner asked for a legal read before any decoder or PDF library ships.
- **[BLOCKING] PDF sequencing (A-003 and FEATURE-003 Phase 0).** The owner must say whether PDF engine work may start now or must wait for the Phase 0 Search Console readout of the two PDF size guides. The Phase 0 pages are live but the readout is not recorded, and the PDF library decision belongs to FEATURE-003 (permissive library proof, FR-4 and FR-5 there); this feature should reuse that decision.
- **[BLOCKING] OPP-019 not delivered.** The approved text adds these tools to the OPP-019 toolset, which does not exist (Discovered). The owner must say whether OPP-068 ships as its own workbench page now (with a later move or link into OPP-019), or waits for OPP-019. Without this the page route and navigation cannot be fixed.
- Whether crop here and FEATURE-033's rectangle crop share one implementation (not blocking; recommend one shared module).
- Which pdf-lib build to use: original (unmaintained) or the maintained fork (not blocking; depends on the legal read).
- Input size and page caps (not blocking; implementer proposes after a real-device test).
- Whether to measure usage of each mode (not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `docs/engine/ENGINE.md`, `src/pages/date-calculators.astro`, `src/components/DateTools.tsx`, `src/components/tool/`, `src/data/tools.ts`, `scripts/verify-html.mjs`, `scripts/verify-lib.mjs`, `scripts/verify-privacy.mjs`, `tests/date-page.test.ts`, `.product/features/FEATURE-003.md`, `.product/features/FEATURE-014.md`, `.product/features/FEATURE-033.md`, and attention items A-003 and A-005.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented. Do not start until the three BLOCKING decisions are answered and the spec is set to `ready`.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-4, AC-10 to AC-13 and AC-17 via unit tests on small fixture PDFs (generated by script) and Playwright e2e; AC-5 and AC-14 via the Playwright network log; AC-6 via a one-page guard test like `tests/date-page.test.ts`; AC-7 by manual copy review; AC-8 by a package licence listing recorded in the PR; AC-9 and AC-15 via `pnpm run verify:html` and `pnpm run verify:privacy`; AC-16 via the axe spec (add the route to the PAGES list in `e2e/ui/axe.spec.ts`).
