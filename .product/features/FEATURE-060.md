---
type: feature-spec
id: FEATURE-060
opportunity: OPP-021
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Image metadata (EXIF) remover

## 1. Feature overview

One in-browser page, `/remove-exif-data/`, that strips EXIF and other metadata (location, device, timestamps) from a photo and offers the clean file for download, with a link to the KB resizer. [Approved] Nothing is uploaded. [Approved]

## 2. Problem statement

People want location and device data removed from photos before sharing; autocomplete shows "remove exif data from photo online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=remove+exif+data+from+photo+online; 2026-11-17] The engine already detects an EXIF GPS block and warns that re-encoding removes it, but there is no tool whose purpose is removal. [E: fact; high; repo:src/lib/engine/inspect.ts; 2026-12-13]

## 3. Business justification

Cheap and aligned with the site's no-upload message; effort S. [E: fact; high; repo:.product/opportunities.md; 2026-12-13] Competition is mixed with no clear giant (ezgif, cloudinary, compresto next to small tools). [E: inference; low; search:remove exif data from photo online; 2026-11-17] Expected value is unknown and likely low; thin-page risk applies. Originating opportunity: OPP-021. Cluster rule: one workbench, no per-keyword pages. [E: fact; high; repo:.product/opportunities.md; 2026-12-13]

## 4. Target users and personas

- **Privacy-minded sharer** — about to post or send a phone photo and does not want location or device details to go with it.
- **Seller or listing writer** — posts photos of items from home and wants the GPS tag removed.

## 5. User stories

- As a privacy-minded sharer, I want to remove location data from a photo in my browser so that the photo never leaves my device.
- As a sharer, I want to see which metadata was found and removed so that I can trust the result.
- As a form applicant, I want a link to the KB resizer after cleaning so that I can also shrink the photo.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The tool shall accept an image (JPEG, PNG, WebP) and produce a copy with EXIF and other metadata removed. | [Approved] |
| FR-2 | Processing shall run entirely in the browser with no upload. | [Approved] |
| FR-3 | After cleaning, the page shall link to the KB resizer. | [Approved] |
| FR-4 | The page shall be a single workbench; no per-keyword or per-variant pages. | [Approved] |
| FR-5 | The page shall have at least 300 words of unique copy, its own title, description, H1, canonical and `webApplicationLd` JSON-LD, and shall be listed in `src/data/tools.ts` (hub, related tools, sitemap). | [Approved] |
| FR-6 | For JPEG, the tool shall remove metadata segments (APP1 EXIF/XMP, APP13, comments) without re-encoding the pixels, and for PNG and WebP shall remove the metadata chunks; where a format cannot be stripped losslessly it shall re-encode. | [Suggestion] |
| FR-7 | The tool shall show before and after: file size, whether GPS was found, and which metadata groups were removed. | [Suggestion] |
| FR-8 | Orientation shall be preserved visually: if the EXIF orientation tag is not 1, the output shall be rotated upright in the pixels before the tag is dropped. | [Suggestion] |
| FR-9 | The tool shall verify the output by re-scanning it for EXIF and report if any remains. | [Suggestion] |
| FR-10 | Files shall be accepted up to the engine limit (25 MiB, 100 MP). | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file content leaves the device. | No network request with file bytes; `scripts/verify-privacy.mjs` passes |
| NFR-2 | A typical 5 MB JPEG is cleaned without visible lag. | Under 2 seconds on a mid-range laptop (manual) |
| NFR-3 | Controls are labelled, keyboard operable and announce results. | Axe checks pass |
| NFR-4 | Lossless strip leaves pixel data byte-identical for JPEG. | Test compares the entropy-coded scan bytes before and after |

## 8. User journeys and expected UX

Visitor opens the page, drops a photo, sees a summary of what metadata was found (for example "Location (GPS): found", "Camera: found"), presses Remove metadata, sees a result card with the new size and "No metadata found in the output", and downloads. A link below says "Need it under a size limit? Open the resizer." States: empty (dropzone), loading, error, done. If nothing was found, the page says so and still offers the file. Reuse `Dropzone`, `inspectSize` and the result panel patterns in `src/components/tool/`.

## 9. Technical considerations

**Constraints from the existing system:**
- `inspectFile` already walks JPEG APP1 "Exif", PNG `eXIf` and WebP `EXIF` chunks to detect a GPS IFD within the first 256 KB, and exposes `hasGps` and `orientation`. [E: fact; high; repo:src/lib/engine/inspect.ts; 2026-12-13]
- `readHeader` parses JPEG markers and the orientation tag. [E: fact; high; repo:src/lib/engine/header.ts; 2026-12-13]
- `assertComplete` checks JPEG EOI, PNG IEND and WebP RIFF size. [E: fact; high; repo:src/lib/engine/complete.ts; 2026-12-13]
- Re-encoding through the engine already removes metadata but loses quality. [E: fact; high; repo:src/lib/engine/inspect.ts; 2026-12-13]
- The UI reaches the engine only through `src/components/tool/engine.ts`. [E: fact; high; repo:src/components/tool/engine.ts; 2026-12-13]
- Pages mount a Preact island with `Base`, `Hero`, `Prose`, `RelatedTools`, `webApplicationLd`; the hub list is `TOOLS` in `src/data/tools.ts`, checked by `tests/tools-data.test.ts`. [E: fact; high; repo:src/pages/join-images.astro; 2026-12-13] [E: fact; high; repo:tests/tools-data.test.ts; 2026-12-13]
- No new dependency is needed for segment stripping. [E: inference; medium; repo:package.json; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Add `src/lib/strip-metadata.ts` with pure functions on `Uint8Array`: `stripJpeg` (walk segments up to SOS, drop APP1, APP2 non-ICC options, APP13, COM; keep APP0, DQT, DHT, SOF, SOS and, by default, ICC colour profiles), `stripPng` (drop `eXIf`, `tEXt`, `iTXt`, `zTXt`, `tIME`; keep `iCCP`, `gAMA`, `cHRM`, `sRGB`), `stripWebp` (rebuild RIFF without `EXIF` and `XMP ` chunks and clear the VP8X flags). Unit test with fixtures like those in `tests/fixtures`. Add a `listMetadata` helper that reports found groups for FR-7 and FR-9. The orientation case (FR-8) can fall back to a canvas re-encode through the engine at quality 0.95 with a note. Place the tool in the `convert` family.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a JPEG with EXIF GPS, camera make and a timestamp **When** it is cleaned **Then** the output contains no APP1 Exif segment and `inspectFile(output).hasGps` is false. |
| AC-2 | FR-1 | **Given** a PNG with an `eXIf` chunk and a WebP with an `EXIF` chunk **When** each is cleaned **Then** the output has no such chunk and still decodes at the same dimensions. |
| AC-3 | FR-2 | **Given** the page with the network panel open **When** a photo is cleaned **Then** no request carries file bytes and `verify-privacy` passes. |
| AC-4 | FR-3 | **Given** the done state **When** the page is read **Then** a link to the KB resizer is present. |
| AC-5 | FR-4 | **Given** the built site **When** routes are listed **Then** only `/remove-exif-data/` exists for this feature, with no per-keyword variant. |
| AC-6 | FR-5 | **Given** the page and `TOOLS` **When** build verifiers and `tests/tools-data.test.ts` run **Then** the page has 300 or more unique words, unique title, H1, description and canonical, appears once in the sitemap and hub, and has at least two related tools. |
| AC-7 | FR-6, NFR-4 | **Given** a JPEG **When** it is stripped **Then** the bytes from SOS to EOI equal those of the input. |
| AC-8 | FR-7 | **Given** a file with GPS **When** it is picked **Then** the page lists "Location (GPS)" as found before cleaning and shows the before and after sizes after. |
| AC-9 | FR-8 | **Given** a JPEG with orientation 6 **When** it is cleaned **Then** the output displays upright with the same width and height as the picture displayed in the browser, and its orientation tag is absent or 1. |
| AC-10 | FR-9 | **Given** a cleaned output **When** re-scanned **Then** the result card says no metadata found; if the scan finds any, the card says what remains and does not claim success. |
| AC-11 | FR-10 | **Given** a file over 25 MiB or a truncated file **When** added **Then** the existing engine error message appears and no output is offered. |
| AC-12 | FR-6 | **Given** a truncated or malformed JPEG with a segment length past the end **When** stripped **Then** the function returns an error and does not throw an unhandled exception. |

## 11. Edge cases

- File has no metadata → page says so; offers the file anyway or states nothing changed.
- Metadata larger than the first 256 KB scan window → detection may miss it; stripping walks the whole file, and the output scan covers it.
- Animated WebP or APNG → metadata chunks removed and frames kept; if not possible, refuse with a message.
- HEIC/AVIF → not accepted here; point to the existing conversion page `/avif-jfif-to-jpg/`.
- Embedded thumbnail inside EXIF → removed with the segment.
- ICC profile → kept by default (see section 18); noted on the page.
- File name may contain personal data → output name defaults to `clean-` plus a neutral stem is not required; the original name is kept and the page notes this.

## 12. Error and failure scenarios

- Unsupported format → "This tool handles JPEG, PNG and WebP."
- Corrupt or truncated file → existing `incomplete` engine error, no output.
- Strip function error → "Could not clean this file. Try the resizer, which also drops metadata when it re-saves." with a link.
- Output still contains metadata after re-scan → warning, no "clean" claim.

## 13. Security and privacy considerations

The file is read locally and never uploaded (CSP `connect-src 'none'`). The tool's purpose is privacy, so copy must not overclaim: it removes embedded metadata but not what is visible in the picture (faces, signs) or the file name, and the page says so. Output Blob URLs are revoked after use. Parsing is bounds-checked, as in `tiffHasGps`; malformed input must not hang the tab (loop and length limits). No account or storage of content.

## 14. Out of scope

- Editing or viewing metadata fields, or writing new metadata.
- Batch or ZIP output.
- Blurring visible content (the existing blur page covers it).
- HEIC and AVIF input.
- Per-keyword pages such as "remove GPS from photo".

## 15. Dependencies

- OPP-005 platform work: `src/data/tools.ts`, shared tool components (already present).
- The inspection and header modules in `src/lib/engine`.
- The KB resizer page (`/`) for the follow-on link.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions for the page after 28 days | 0 (page does not exist) | Unknown; set after first read | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |
| Page indexed with unique copy | not applicable | Indexed, no thin-content flag | Search Console indexing report |

## 17. Research references

- Originating opportunity: OPP-021
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=remove+exif+data+from+photo+online; 2026-11-17] autocomplete phrase.
- [E: inference; low; search:remove exif data from photo online; 2026-11-17] mixed SERP.
- [E: fact; high; repo:src/lib/engine/inspect.ts; 2026-12-13] existing metadata detection.
- Related: OPP-005 platform, FEATURE-053 compressor.

## 18. Unresolved decisions

- Lossless segment strip versus canvas re-encode. [Suggestion] segment strip, with re-encode only for orientation or where strip fails; the opportunity names both as options.
- Whether to keep ICC colour profiles. [Suggestion] keep, since removing them can shift colours and they hold no personal data.
- Whether to rename the output to hide the original file name. [Suggestion] keep the name and warn.
- Family placement in the hub. [Suggestion] `convert`.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/lib/engine/inspect.ts`, `src/lib/engine/header.ts`, `src/lib/engine/complete.ts`, `src/components/tool/engine.ts`, `src/components/tool/Dropzone.tsx`, `src/components/tool/ResultPanel.tsx`, `src/pages/rotate-image.astro`, `src/pages/_seo.ts`, `src/data/tools.ts`, `tests/tools-data.test.ts`, `tests/engine/complete-inspect.test.ts`, `tests/fixtures`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1, AC-2, AC-7, AC-9, AC-10, AC-12 as unit tests on `src/lib/strip-metadata.ts` using fixtures (build EXIF fixtures in code); AC-3, AC-5, AC-6 via `CI=1 pnpm run verify` and `tests/tools-data.test.ts`; AC-4, AC-8, AC-11 by a Playwright check on the built page.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-060-image-metadata-exif-remover | AC-1 to AC-12 | none | Owner review of copy; manual check of NFR-2 (5 MB JPEG under 2 s) on a mid-range laptop; Search Console impressions for /remove-exif-data/; `pi transition OPP-021 Implemented` (pending, pi not run) | Tier T1, no new dependency. Section 18 decisions taken per the spec Suggestions: lossless segment strip, re-encode (canvas via the engine, JPEG quality 95) only for a JPEG whose orientation tag is not 1; ICC colour profiles kept; original file name kept with a warning on the page; family `convert`. New: src/lib/strip-metadata.ts (JPEG, PNG, WebP stripping and `listMetadata` for the before and after scan), src/components/ExifTool.tsx, src/pages/remove-exif-data.astro, `inspectSize` now also returns `orientation`. Orientation handling covers JPEG only, the only format where the engine reads the tag. JPEG output drops bytes after EOI (for example a motion-photo video trailer). Tests: tests/strip-metadata.test.ts (AC-1, 2, 7, 10, 12), tests/remove-exif-route.test.ts (AC-5, 6), e2e/remove-exif.spec.ts (AC-2, 3, 4, 8, 9, 10, 11) plus the page in the axe list. Implementation was written before its unit tests (not strict test-first); the tests were then checked against real fixtures. No independent reviewer (single agent). Verification: `pnpm test` exit 0 (1339), `CI=1 pnpm run test:e2e` exit 0 (608), `astro check` 0 errors, `verify:html`, `verify:html:strict`, `verify:privacy` exit 0. Ads e2e not run. |
| 2026-12-13 | feat/feature-060-image-metadata-exif-remover (hardening) | Security hardening of AC-1, AC-2, AC-10 | none | none | Automated review found two privacy gaps. (1) Stripping used a denylist, so unknown metadata (private PNG chunks, unknown WebP chunks, unknown JPEG APPn, JFXX and JFIF thumbnails) survived. `src/lib/strip-metadata.ts` now copies ONLY allowlisted pixel and colour structures: JPEG SOI, SOF*, DHT, DQT, DRI, DNL, DAC, SOS and scan data, RSTn, EOI, ICC APP2, a plain 16-byte JFIF APP0 (rebuilt without its thumbnail when one is declared) and the standard 12-byte Adobe APP14; PNG IHDR, PLTE, IDAT, IEND, iCCP, sRGB, gAMA, cHRM, pHYs, tRNS, bKGD, sBIT, acTL, fcTL, fdAT; WebP VP8, VP8L, VP8X (EXIF and XMP flags cleared), ALPH, ANIM, ANMF (only its picture sub-chunks, length rebuilt), ICCP. Unknown items report as the `other` group, so the UI contract is unchanged. (2) The output check reused the stripper's own rules. New `src/lib/verify-clean.ts` is an independent allowlist scanner that shares no code with the stripper; the page runs it on every output (plus the re-encoded rotation path now also goes through the stripper), and the tests use it for every format. Tests were written first (failing on the missing scanner), then the code: new fixtures for an Exif thumbnail, JFXX and JFIF thumbnails, XMP, IPTC, unknown APPn, MPF, a private `prVt` PNG chunk, unknown WebP chunks and a hidden sub-chunk inside an ANMF frame. Verification: `pnpm test` exit 0 (1350), `CI=1 pnpm run test:e2e` exit 0 (608), `astro check` 0 errors, `verify:html:strict`, `verify:privacy` exit 0. |
