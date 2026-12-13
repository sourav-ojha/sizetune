---
type: feature-spec
id: FEATURE-059
opportunity: OPP-019
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# PDF page tools: merge, split, extract pages, rotate, page numbers

## 1. Feature overview

A small set of in-browser PDF page tools built on pdf-lib: merge several PDFs, split a PDF, extract chosen pages, rotate pages, and add page numbers. [Approved] Each distinct job gets its own page and workbench; split and extract share one "choose pages" workbench because they are the same operation on a page selection. [Suggestion] No file is uploaded. [Approved]

## 2. Problem statement

Users need small PDF edits for form submissions; this is an assumption and no user statement was gathered. [E: assumption; low; search:no user statement found on PDF page-edit needs; 2026-11-17] Autocomplete shows "merge pdf online", "split pdf", "extract pages from pdf" and "add page numbers to pdf from specific page". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+page+numbers+to+pdf+from+specific+page; 2026-11-17]

## 3. Business justification

Owner direction is to broaden the domain with client-side tools. [E: fact; high; repo:.product/PRODUCT.md; 2026-12-13] Head terms are held by iLovePDF and Smallpdf, but a page-one read for the page-numbers phrase listed Adobe, Smallpdf and pdf4me next to many small tools. [E: inference; low; search:add page numbers to pdf from specific page; 2026-11-17] Expected value is unknown, differentiation is 1 of 5. Originating opportunity: OPP-019. The independent review said to consider it only as a cluster with OPP-003 after its Phase 0; the owner approved it, which supersedes that note. [E: fact; high; repo:.product/opportunities.md; 2026-12-13]

## 4. Target users and personas

- **Form applicant** — has a scan and a certificate as separate PDFs and a portal that accepts one file or specific pages.
- **Student or office worker** — needs to drop a cover page, rotate a sideways scan or number pages for submission.

## 5. User stories

- As a form applicant, I want to merge my PDFs in the order I choose so that I can upload one file.
- As a user, I want to extract pages 2 to 4 so that I send only the relevant pages.
- As a user, I want to split a PDF into single pages or ranges so that I can send parts separately.
- As a user, I want to rotate chosen pages so that scans read upright.
- As a user, I want page numbers added from a chosen page so that a long document is easy to refer to.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The system shall provide a merge tool: add two or more PDFs, reorder or remove them, and download one merged PDF. | [Approved] |
| FR-2 | The system shall provide a split and extract tool: choose pages by range text (for example `1-3, 5`), then download either one PDF with those pages or one PDF per range (as a ZIP). | [Approved] |
| FR-3 | The system shall provide a rotate tool: rotate all or selected pages by 90, 180 or 270 degrees. | [Approved] |
| FR-4 | The system shall provide a page-numbers tool: number pages with a chosen start page, position and starting number. | [Approved] |
| FR-5 | All processing shall run in the browser; no file is uploaded. | [Approved] |
| FR-6 | One workbench per distinct job; no per-keyword or per-variant pages. Pages: `/merge-pdf/`, `/split-pdf/` (also covers extract), `/rotate-pdf/`, `/add-page-numbers-to-pdf/`. | [Approved] |
| FR-7 | Each page shall have at least 300 words of unique copy, its own title, description, H1, canonical and `webApplicationLd` JSON-LD, and cross-links to the other PDF tools. | [Approved] |
| FR-8 | Each page shall be listed in `src/data/tools.ts` (hub, related tools, sitemap). | [Approved] |
| FR-9 | An encrypted or unreadable PDF shall be refused with a clear message; no password handling. | [Suggestion] |
| FR-10 | Input shall be capped (for example 25 MiB per file, 100 MB total, 500 pages) and the cap stated on the page. | [Suggestion] |
| FR-11 | Page numbers shall be drawn with a built-in standard font, not a downloaded one. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file content leaves the device. | No network request with file bytes; `scripts/verify-privacy.mjs` passes |
| NFR-2 | PDF library code loads only on PDF pages. | Existing image pages' first-load size unchanged (`scripts/verify-html.mjs`) |
| NFR-3 | Controls are labelled and keyboard operable; errors are announced. | Axe checks pass; manual keyboard run |
| NFR-4 | The result is a valid PDF that other readers open. | Output parses with the library and page count matches the expectation |
| NFR-5 | Original files are never modified. | Output is a new Blob; input File is unchanged |

## 8. User journeys and expected UX

Merge: drop PDFs, see a list with name, page count and size, reorder with Earlier/Later, remove, press Merge, download. Split/extract: drop one PDF, see page count, type a range, choose "one PDF" or "one file per range", download. Rotate: drop one PDF, pick angle and pages (all, odd, even or a range), download. Page numbers: drop one PDF, set start page, first number, position (bottom centre by default) and size, download. States: empty, loading with progress, error with next step, done with page count and size. Reuse `Dropzone`, `ui.ts` styles and the Earlier/Later list from `src/components/JoinTool.tsx`.

## 9. Technical considerations

**Constraints from the existing system:**
- Tools are Preact islands mounted by Astro pages using `Base`, `Hero`, `Prose`, `RelatedTools`, `webApplicationLd`. [E: fact; high; repo:src/pages/join-images.astro; 2026-12-13]
- No PDF library is a dependency yet. [E: fact; high; repo:package.json; 2026-12-13]
- Scripts are served under `script-src 'self'; connect-src 'none'`; the library must be bundled. [E: fact; high; repo:public/_headers; 2026-12-13]
- Verifiers forbid dynamic `import()` and third-party origins on tool routes; use a static import. [E: fact; high; repo:src/components/tool/engine.ts; 2026-12-13] [E: fact; high; repo:scripts/verify-html.mjs; 2026-12-13]
- A ZIP writer already exists (`makeZip`, `uniqueNames`) and can bundle split output. [E: fact; high; repo:src/lib/zip.ts; 2026-12-13]
- `src/data/tools.ts` is the only tool registry and `tests/tools-data.test.ts` enforces page file, blurb, family and two related tools per entry. [E: fact; high; repo:src/data/tools.ts; 2026-12-13]
- The engine layer and verifiers assume images (OPP-005 dependency). [E: inference; medium; repo:scripts/verify-privacy.mjs; 2026-12-13]
- pdf-lib is MIT, last pushed 2024-07-17; `@cantoo/pdf-lib` is MIT, pushed 2026-09-11. [E: fact; high; https://api.github.com/repos/Hopding/pdf-lib; 2026-11-17] [E: fact; high; https://api.github.com/repos/cantoo-scribe/pdf-lib; 2026-11-17]
- PDF licensing precedent: libraries must be permissive; AGPL excluded. [E: fact; high; repo:.product/features/FEATURE-003.md; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Put pure logic in `src/lib/pdf-pages.ts` (range parser `parseRanges(text, pageCount)`, rotation maths, page-number placement) so it is unit tested without a browser; keep PDF byte work in thin wrappers around `PDFDocument.load`, `copyPages`, `setRotation` and `drawText`. Share one `PdfDrop` component across the four islands. Add a `pdf` family in `FAMILIES` (shared with FEATURE-058). Rotate adds to the page's existing `/Rotate` value rather than replacing it.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** PDF A (2 pages) and B (3 pages) **When** the user orders B then A and merges **Then** the result has 5 pages with B's pages first. |
| AC-2 | FR-2 | **Given** a 6-page PDF **When** the user enters `2-4, 6` and chooses one PDF **Then** the result has 4 pages that are original pages 2, 3, 4 and 6 in that order. |
| AC-3 | FR-2 | **Given** the same PDF and "one file per range" **When** the user enters `1-2, 5` **Then** a ZIP with two PDFs of 2 and 1 pages is downloaded. |
| AC-4 | FR-2 | **Given** `7` for a 6-page PDF **When** the user submits **Then** an inline error says the page is out of range and no file is made. |
| AC-5 | FR-3 | **Given** a PDF whose page 2 already has a 90 degree rotation **When** the user rotates page 2 by 90 **Then** page 2 reports 180 degrees and other pages are unchanged. |
| AC-6 | FR-4 | **Given** a 5-page PDF, start page 2 and first number 1 **When** numbers are added **Then** page 1 has no number and pages 2 to 5 show 1 to 4 at the chosen position. |
| AC-7 | FR-5 | **Given** any PDF tool **When** a file is processed with the network panel open **Then** no request carries file bytes and `verify-privacy` passes. |
| AC-8 | FR-6 | **Given** the built site **When** the pages are listed **Then** exactly the four routes exist and no per-keyword variant route (for example `/extract-pages-from-pdf/`) exists. |
| AC-9 | FR-7 | **Given** each page **When** the build verifiers run **Then** it has 300 or more unique words, unique title, H1, description and canonical, and links to the other PDF tools. |
| AC-10 | FR-8 | **Given** `TOOLS` and the sitemap **When** read **Then** each of the four routes appears once and `tests/tools-data.test.ts` passes. |
| AC-11 | FR-9 | **Given** an encrypted PDF **When** it is dropped **Then** the tool shows a refusal naming the file and produces no output. |
| AC-12 | FR-10 | **Given** a file over the cap **When** it is added **Then** it is rejected with the stated limit. |
| AC-13 | FR-2 | **Given** `parseRanges` unit tests **When** run with `1-3,5`, ` 2 - 4 `, `3-1`, `0`, `a`, empty and duplicates **Then** valid input returns sorted or ordered page indexes and invalid input returns a typed error. |
| AC-14 | NFR-5 | **Given** a processed file **When** the tool finishes **Then** the original File object is unchanged and a new Blob is offered. |

## 11. Edge cases

- Reversed range (`4-2`) → rejected with a message; not silently reversed.
- Overlapping or repeated ranges (`1-3, 2`) → allowed for extract (pages repeat); stated in the help text.
- Single-page PDF → split offers one file; merge still works.
- Landscape or already-rotated pages → page numbers placed relative to the visible page.
- Mixed page sizes in a merge → each page keeps its size.
- PDF with form fields or bookmarks → bookmarks may be lost; stated in the page notes.
- Same file added twice to merge → allowed.

## 12. Error and failure scenarios

- Encrypted PDF → "This PDF is password protected. Remove the password first; this tool does not open protected files."
- Corrupt or not a PDF (header check fails) → named-file error; others continue.
- Over the cap → rejected with the stated cap.
- Out-of-memory or library throw → "Could not process this PDF on this device. Try a smaller file."
- Invalid range syntax → inline message; button disabled.

## 13. Security and privacy considerations

Files are read locally and never transmitted (CSP `connect-src 'none'`). Output Blob URLs are revoked after download. No storage of content. PDF parsing of untrusted files by a JavaScript library is limited to the user's own tab; the caps bound memory use. Merged or split PDFs keep the source's metadata unless the library drops it; the page does not claim anonymisation. A new third-party dependency requires a pinned version and licence check.

## 14. Out of scope

- PDF compression (OPP-003), image-to-PDF (FEATURE-058), PDF to image.
- Password removal, encryption, signing, form filling, OCR, redaction, reordering pages by drag preview.
- Page thumbnails (rendering needs a different library; not approved).
- Per-keyword pages such as "extract pages from pdf" as separate routes.

## 15. Dependencies

- A permissively licensed PDF library (new dependency); FEATURE-058 chooses the same one.
- `src/lib/zip.ts`, `src/components/tool/Dropzone.tsx`, `src/data/tools.ts`.
- OPP-005 platform work; verifier changes for non-image tools.
- Sequencing with OPP-003 Phase 0 is an owner decision (section 18).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions per PDF page after 28 days | 0 (pages do not exist) | Unknown; set after first read | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |
| Pages clearing the AdSense content bar | unknown | All four pages indexed with unique copy | Search Console indexing report |

## 17. Research references

- Originating opportunity: OPP-019
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+page+numbers+to+pdf+from+specific+page; 2026-11-17] autocomplete phrases.
- [E: fact; high; https://api.github.com/repos/Hopding/pdf-lib; 2026-11-17] pdf-lib licence and last push.
- [E: fact; high; https://api.github.com/repos/cantoo-scribe/pdf-lib; 2026-11-17] fork licence and last push.
- [E: fact; high; repo:src/lib/zip.ts; 2026-12-13] existing ZIP writer.

## 18. Unresolved decisions

- Whether to ship all four pages together or one batch at a time. [Suggestion] merge and split first, then rotate and page numbers after impressions are read.
- Sequencing against OPP-003 Phase 0 (owner decision, not blocking).
- Library choice: `pdf-lib` or `@cantoo/pdf-lib`. [Suggestion] the fork if its bundle size is comparable.
- Input caps (per file, total, pages) are starting values to be confirmed on real phones.
- Whether rotate and page numbers should be one page. [Suggestion] no; they are distinct jobs.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/JoinTool.tsx`, `src/components/tool/Dropzone.tsx`, `src/lib/zip.ts`, `src/lib/join-layout.ts`, `src/pages/join-images.astro`, `src/pages/_seo.ts`, `src/data/tools.ts`, `tests/tools-data.test.ts`, `public/_headers`, `scripts/verify-privacy.mjs`, `scripts/verify-html.mjs`, `.product/features/FEATURE-058.md`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-13 and the range and rotation maths as unit tests in `tests/pdf-pages.test.ts`; AC-1 to AC-6 and AC-14 by generating fixture PDFs with the library in vitest and reading them back; AC-7 to AC-10 via `CI=1 pnpm run verify` and `tests/tools-data.test.ts`; AC-11, AC-12 by a Playwright check on the built pages.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-059-pdf-page-tools-merge-split-extract-pages (commits d2b795f..6001161) | AC-1 to AC-14 | none | `pi transition OPP-019 Implemented` pending (pi not run); confirm input caps on real phones; owner decision on sequencing vs OPP-003 Phase 0; Search Console read after 28 days | Tier T2. Library pdf-lib 1.17.1 (MIT, already added by FEATURE-058; no new dependency; fork not used as it is larger). All four pages shipped together (spec suggested two batches; FR-6 and AC-8 name all four). Rotate and page numbers kept as separate pages. Blob URLs revoked on replace or page close. Independent review by a reviewer sub-agent; Medium crop-box finding and Low findings fixed. Privacy allow-list entry moved to the shared es chunk. Local: pnpm test 1325 pass; CI=1 pnpm run test:e2e 601 pass; check 0 errors; verify:html, strict, privacy exit 0. Ads e2e not run. |
