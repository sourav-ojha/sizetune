---
type: feature-spec
id: FEATURE-044
opportunity: OPP-065
status: ready
product_revision: 3
created: 2026-11-29
---
# Vector and legacy image converters (SVG to PNG, JPG and PDF; PNG to ICO; TIFF and BMP to JPG; image to SVG trace)

## 1. Feature overview

Extend the client-side converter family (FEATURE-006 WebP and PNG to JPG, FEATURE-031 AVIF and JFIF to JPG) with converters for formats the engine currently rejects: SVG to PNG, JPG and PDF; PNG to ICO; TIFF and BMP to JPG; and a raster-to-SVG trace using the Unlicense library imagetracerjs. Everything runs in the visitor's browser with no upload, and the number of new pages stays small (not one page per format pair).

## 2. Problem statement

Search suggestions exist for "svg to png converter", "png to ico", "image to svg", "bmp to jpg" and "tiff to pdf converter", so people look for these conversions. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=svg+to+png+converter; 2026-11-29] The engine reads only JPEG, PNG and WebP; SVG, BMP and TIFF are rejected as `unsupported_type`. [E: fact; high; repo:docs/engine/ENGINE.md; 2026-11-29] No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: add related tools that reuse the same image engine, in line with the owner's breadth strategy (ad revenue, many tools on sizetune.com). [E: fact; high; user:chat answer 2026-11-17; 2026-11-17] Convert pages are high-volume in the category: Convertio lists PNG/JPG to SVG among its popular pages. [E: fact; medium; https://www.convertio.co/; 2026-11-29] Competitors CloudConvert and Convertio take uploads, and Vectorizer.AI uploads and gates downloads, so a no-upload converter is a differentiator the existing pages already claim. [E: fact; high; https://vectorizer.ai/; 2026-11-29] Originating opportunity: OPP-065 (score 66, Needs evidence, Low confidence, effort M). Owner approved on 2026-11-29 ("Approve my picks"). Approval does not upgrade the evidence; Search Console data after launch is the test of demand.

## 4. Target users and personas

- **Designer or site owner with an SVG logo** — needs a PNG, JPG or PDF of it for a form, document or social post that rejects SVG.
- **Web publisher** — needs a favicon.ico from a PNG, or a vector version of a simple raster logo.
- **Person with an old scan or screenshot (BMP, TIFF)** — a form or app refuses the format; wants a JPG.
- **Privacy-conscious user** — does not want to upload a logo or scan to a converter site.

## 5. User stories

- As a user with an SVG, I want a PNG, JPG or PDF of it so that I can upload it where SVG is refused.
- As a site owner, I want a PNG converted to ICO so that I have a favicon file.
- As a user with a BMP or TIFF file, I want a JPG so that a form accepts it.
- As a user with a simple raster logo, I want an SVG trace, with an honest preview of how close it is, so that I can decide whether it is good enough.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Convert an SVG file to PNG, to JPG and to PDF, in the browser. | [Approved] |
| FR-2 | Convert a PNG to an ICO file. | [Approved] |
| FR-3 | Convert TIFF and BMP files to JPG. | [Approved] |
| FR-4 | Trace a raster image to SVG using imagetracerjs (Unlicense). The potrace packages (GPL-2.0) are not used. | [Approved] |
| FR-5 | SVG input is sanitised: no script in the SVG executes, and the SVG is rendered only through an image element and canvas, never inserted into the page DOM. | [Approved] |
| FR-6 | Tracing quality is described honestly: the page and tool state that results suit simple graphics and logos and that photos trace poorly, and the user sees the trace beside the source before downloading. | [Approved] |
| FR-7 | No file is uploaded; all conversion runs client-side. | [Approved] |
| FR-8 | The new pages are few and each is one distinct workbench with its own guide and FAQ text; no page per format pair. | [Approved] |
| FR-9 | New pages and code pass the existing verification gates (`verify:html`, `verify:html:strict`, `verify:privacy`, tests, near-duplicate gates). | [Approved] |
| FR-10 | Pages follow the existing converter pattern: tool, `noscript` fallback, link to the KB resizer, related tools, guide and FAQ. | [Suggestion] |
| FR-11 | Page split: one SVG page (SVG to PNG, JPG, PDF, plus the image-to-SVG trace as a mode) and one legacy-format page (BMP and TIFF to JPG, PNG to ICO), reusing the file-type detection in `src/lib/engine/sniff.ts` and the ICO writer in `src/components/icons/ico.ts`. | [Suggestion] |
| FR-12 | The type of every input is decided from its leading bytes or content, not its extension or MIME type, matching the engine's rule; a file that is not the expected type gets a clear message. | [Suggestion] |
| FR-13 | Output size is capped at the engine's 16 MP output limit and input at its source-pixel limit; oversize requests are refused with a message. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages; new code (tracer, TIFF decoder, PDF writer) loads only on the new pages and on demand. | `verify:html` size budgets unchanged for existing routes. |
| NFR-2 | No third-party origins and no network call carrying file content. | `pnpm run verify:privacy` passes, including the JS network-primitive check (P5); any new library is self-hosted. |
| NFR-3 | Accessible UI matching existing converters. | Axe specs report 0 violations on each new page; every control is keyboard operable. |
| NFR-4 | The page stays responsive during tracing and large conversions. | Tracing and TIFF decoding run off the main thread or in chunks; a progress or busy state shows within 200 ms of starting, and the page remains interactive. [Suggestion for the mechanism; threshold is the requirement] |
| NFR-5 | Licences are permissive and verified. | Each added dependency has its licence recorded from the package registry; GPL, LGPL and AGPL packages are not added. |

## 8. User journeys and expected UX

**Happy path (SVG page):** the user adds an SVG; the page shows it rendered; the user chooses PNG, JPG or PDF, optionally an output width and (for JPG) a background colour; the converted file is shown with its size; the user downloads it. **Trace mode:** the user adds a PNG or JPG, chooses a colour count and detail level, sees source and trace side by side with the SVG size, and downloads the SVG. **Legacy page:** the user adds a BMP or TIFF and gets a JPG; or adds a PNG and picks ICO sizes and downloads an .ico.

States: empty (drop zone and accepted formats listed), loading (busy indicator), error (message naming the cause, file untouched), success (preview, size, download). Reuse the drop zone, preview and background-colour controls from `ImageTool` and `AvifTool`. [E: fact; high; repo:src/components/AvifTool.tsx; 2026-11-29] The page copy follows `src/pages/avif-jfif-to-jpg.astro`: what the format is, what changes, steps, FAQ, link to the KB resizer.

## 9. Technical considerations

**Constraints from the existing system:**
- Astro static site, Preact islands, converters built as `ImageTool` (WebP, PNG) and `AvifTool` (AVIF, JFIF) pages. [E: fact; high; repo:src/pages/webp-to-jpg.astro; 2026-11-29] [E: fact; high; repo:src/pages/avif-jfif-to-jpg.astro; 2026-11-29]
- The engine's header step sorts SVG, GIF, HEIC, AVIF, BMP and TIFF to `unsupported_type`; `sniffType` already recognises SVG, BMP and TIFF by content. [E: fact; high; repo:src/lib/engine/sniff.ts; 2026-11-29]
- Output cap 16 MP, source cap 100 MP. [E: fact; high; repo:src/lib/engine/limits.ts; 2026-11-29]
- A favicon generator already writes ICO (FEATURE-010) and says SVG input is not supported. [E: fact; high; repo:src/components/icons/ico.ts; 2026-11-29] [E: fact; high; repo:src/pages/favicon-generator.astro; 2026-11-29] A PNG-to-ICO page overlaps it (see Unresolved decisions).
- `verify:html` allows `blob:` URLs only on `img` `src`/`srcset`; verifiers forbid third-party origins and network primitives beyond an allow-list. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] [E: fact; high; repo:scripts/verify-privacy.mjs; 2026-11-29]
- imagetracerjs is Unlicense; the potrace packages are GPL-2.0 and excluded. [E: fact; high; https://registry.npmjs.org/imagetracerjs/latest; 2026-11-29]
- PDF work is gated by the owner's sequencing choice on PDF and permissive-only licences (attention A-003, A-005). [E: fact; high; repo:.product/attention.md; 2026-11-29]
- OPP-005 (multi-tool platform note) applies once a new page is committed; check it before adding navigation or shared layout.
- Whether browsers decode TIFF natively, imagetracerjs size and speed, and a permissive TIFF decoder are unchecked. [E: unknown; low; search:none run; 2026-11-29]

**Suggested approach [Suggestion — implementer may choose otherwise]:**
- SVG: read the file as text, size-check it, create a Blob URL, load it in an `Image`, draw to a canvas at the chosen size, export with `toBlob`. Images loaded this way run no script and fetch no external resources in current browsers (implementer to confirm per browser in tests). Add a defence in depth: reject or warn on `<script`, `on*=` attributes and `foreignObject`, and never use `innerHTML` or inline the SVG. JPG output fills the background with the user's colour.
- SVG sizing: read width, height and viewBox; if none, ask for an output width; a missing intrinsic size must not produce a 0 px or tiny canvas.
- PDF: embed the rasterised JPEG in a minimal single-page PDF written by a small in-repo writer (no library) to keep licence and size risk low; whether this is vector-preserving is out of scope, and the page must say the PDF holds a picture of the SVG.
- BMP: decode through the browser (`createImageBitmap`) and re-encode; TIFF: add a permissive decoder (licence to be verified) loaded only on the legacy page, with a refusal message for unsupported TIFF variants (multi-page: first page only, stated).
- ICO: reuse `ico.ts`; sizes 16, 32, 48, 64 and 256 as options.
- Trace: run imagetracerjs in a Web Worker, downscale input to a cap before tracing (cap to be chosen by measurement), expose colour count and a preset (logo, detailed), and show a node or path count and the SVG size.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a valid SVG with width, height and viewBox **When** the user chooses PNG **Then** a PNG downloads whose pixel size equals the chosen output size and whose magic bytes are PNG. |
| AC-2 | FR-1 | **Given** an SVG with a transparent background **When** the user chooses JPG and a background colour **Then** the JPG downloads with that colour in the formerly transparent areas and JPEG magic bytes. |
| AC-3 | FR-1 | **Given** an SVG **When** the user chooses PDF **Then** a file beginning with `%PDF-` downloads that opens with one page showing the image, and the page says the PDF contains a picture of the SVG. |
| AC-4 | FR-2 | **Given** a PNG **When** the user chooses ICO with sizes 16 and 32 **Then** an .ico downloads whose directory lists exactly those two images. |
| AC-5 | FR-3 | **Given** a BMP file **When** it is added **Then** a JPG downloads with JPEG magic bytes and the same pixel dimensions. |
| AC-6 | FR-3 | **Given** a TIFF file **When** it is added **Then** a JPG downloads with JPEG magic bytes and the same pixel dimensions, or, for an unsupported TIFF variant, a message names the reason and no file is produced. |
| AC-7 | FR-4 | **Given** a simple PNG logo **When** the user runs the trace **Then** an SVG downloads that starts with `<svg`, contains path elements and no `<script`. |
| AC-8 | FR-4 | **Given** the repository dependencies after the change **When** the lockfile is inspected **Then** imagetracerjs is present and no potrace package is. |
| AC-9 | FR-5 | **Given** an SVG that contains `<script>` code and an `onload` attribute that would set a marker **When** it is converted to PNG **Then** the marker is never set, the PNG is produced (or the file is refused with a message) and the SVG is never present in the page DOM. |
| AC-10 | FR-5 | **Given** an SVG that references an external image or stylesheet URL **When** it is converted **Then** no network request to that URL is made (network log). |
| AC-11 | FR-6 | **Given** a trace result **When** it is displayed **Then** the source and trace appear side by side with the output SVG size, and the page and tool state that results suit simple graphics and that photos trace poorly. |
| AC-12 | FR-7 | **Given** any conversion **When** the network log is recorded **Then** no request carries file content and no request goes to another origin. |
| AC-13 | FR-8, FR-11 | **Given** the build **When** the new routes are listed **Then** at most two new tool routes exist (SVG page, legacy page) and none is named for a format pair beyond them, and each has distinct guide and FAQ text. |
| AC-14 | FR-9, NFR-2 | **Given** the build **When** `verify:html`, `verify:html:strict` and `verify:privacy` run **Then** all pass. |
| AC-15 | FR-10 | **Given** each new page **When** it is rendered with JavaScript off **Then** a `noscript` message appears, and the page links to the KB resizer and lists related tools. |
| AC-16 | FR-12 | **Given** a JPEG renamed `logo.svg` **When** it is added to the SVG converter **Then** the page reports that the file is not an SVG and produces no output. |
| AC-17 | FR-13 | **Given** an SVG or request that would exceed the 16 MP output cap **When** the user converts **Then** the tool refuses with a message naming the limit and produces no file. |
| AC-18 | NFR-1 | **Given** the build **When** `verify:html` runs **Then** size budgets of existing routes are unchanged. |
| AC-19 | NFR-3 | **Given** each new page **When** axe specs run **Then** 0 violations, and every control is reachable and operable by keyboard. |
| AC-20 | NFR-4 | **Given** a large source for tracing or TIFF decoding **When** work starts **Then** a busy state shows within 200 ms and the page remains interactive. |
| AC-21 | NFR-5 | **Given** each added dependency **When** its licence is read from the registry **Then** it is Unlicense, MIT, BSD, Apache-2.0 or ISC and is recorded in the pull request. |

## 11. Edge cases

- SVG with no width, height or viewBox → ask for an output width; never produce a zero-size file.
- SVG with a very large intrinsic size → refuse above the output cap, or scale down to the cap with a note.
- SVG using `foreignObject`, external fonts or external images → rendered without the external parts; warn that they may be missing; if canvas export throws a security error, show an error rather than a blank file.
- SVG with a transparent background to JPG → fill with the chosen colour (default white), stated on the page.
- Animated SVG → static first frame, stated.
- Multi-page TIFF → first page only, stated.
- 16-bit, CMYK or compressed TIFF variants the decoder cannot read → refuse with a message naming the variant.
- BMP with alpha or odd bit depth → convert as the browser decodes it; if undecodable, message.
- Photo traced to SVG → huge, slow, poor result; warn before and after, and cap input size.
- PNG with a non-square size to ICO → fit onto a square canvas with transparent padding, or crop; the rule is stated in the UI (rule is a decision for the implementer to state, not hidden).
- File renamed to a different extension → detected by content (FR-12).
- Zero-byte or truncated file → treated as corrupt with a message.

## 12. Error and failure scenarios

- Unreadable or non-matching file → message naming the expected types; no output.
- Canvas export blocked or out of memory → message "this file could not be converted in this browser"; offer a smaller output size.
- Decoder or tracer fails to load (offline chunk missing) → message and retry; the page does not crash or fall back to a network fetch.
- Worker unavailable → run on the main thread with a size cap, or refuse above it with a message.
- Trace result larger than a size threshold → warn that the SVG may be larger than the source.

## 13. Security and privacy considerations

- Data handled: the user's file bytes, in memory in the browser only; no upload, storage or retention; no new trust boundary. [E: fact; high; repo:src/lib/engine/client.ts; 2026-11-29]
- SVG is the one new attack surface: user-supplied markup may contain script, event handlers, external references or `foreignObject`. It must be rendered only through an `Image` and canvas and never parsed into the page DOM or inserted as markup (FR-5); the site's CSP and `verify:privacy` P1 to P5 remain the backstop. Blob URLs are revoked after use.
- A traced or converted SVG that the tool writes must contain no script; the tracer generates paths only.
- Abuse: a decompression-bomb TIFF or giant SVG could exhaust memory; header-first size checks and the pixel caps apply (FR-13).

## 14. Out of scope

- A page per format pair (SVG to PNG, SVG to JPG, and so on) or per size.
- Vector-preserving SVG to PDF, SVG editing, SVG optimisation.
- TIFF to PDF (a query exists, but it is not in this opportunity), multi-page TIFF output, image-to-PDF (OPP-013).
- HEIC, GIF, animated output, ICNS.
- Using potrace or any GPL, LGPL or AGPL package.
- Server-side or upload conversion.
- Changing existing converter pages (FEATURE-006, FEATURE-031) or the favicon generator beyond a link.

## 15. Dependencies

- FEATURE-006 and FEATURE-031 (converter patterns, shared components); OPP-012 is the stated dependency.
- FEATURE-010 (ICO writer and overlap with the favicon generator).
- `src/lib/engine` (sniff, limits) and `src/components/tool`.
- imagetracerjs (Unlicense), a permissive TIFF decoder (to be chosen), the in-repo PDF writer or a permissive library (attention A-003, A-005).
- OPP-005 platform note before navigation or layout changes.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| New pages indexed and receiving impressions | none (new pages) | none set until a baseline exists | Search Console |
| Search clicks per new page after 60 days | unknown | none set (no volume data exists) | Search Console |
| Conversion completed per page view | unknown | none set | not measurable without analytics; revisit if analytics are added |

## 17. Research references

- Originating opportunity: OPP-065
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=png+to+ico; 2026-11-29] Query exists for PNG to ICO.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+svg; 2026-11-29] Query exists for image to SVG.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=bmp+to+jpg; 2026-11-29] Query exists for BMP to JPG.
- [E: fact; medium; https://www.convertio.co/; 2026-11-29] Convertio lists PNG/JPG to SVG among popular pages.
- [E: fact; high; https://vectorizer.ai/; 2026-11-29] Vectorizer.AI uploads and gates downloads.
- [E: fact; high; https://registry.npmjs.org/imagetracerjs/latest; 2026-11-29] imagetracerjs is Unlicense; potrace packages are GPL-2.0.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content policy; basis for the one-workbench gate.

## 18. Unresolved decisions

None are blocking.
- Page split: the proposed solution names an SVG page and a legacy-format page; where PNG to ICO and the trace live is a suggestion (FR-11). Owner to confirm, or the implementer uses FR-11. Not blocking.
- PNG to ICO overlaps the existing favicon generator (FEATURE-010) and may cannibalise it: keep it as a mode on the legacy page, or link to the generator and skip it. Not blocking; default is FR-11.
- SVG to PDF sequencing against attention A-003 and A-005 (PDF work gated, permissive-only): ship it with this feature using the in-repo writer, or hold the PDF output until the PDF decision. Not blocking; if undecided, ship all other outputs and hold PDF.
- TIFF decoder choice and licence (implementer proposes; licence must be verified; if none is acceptable, ship BMP only and record the TIFF gap). Not blocking.
- Trace input cap and default colour count (implementer chooses by measurement). Not blocking.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `docs/engine/ENGINE.md`, `src/lib/engine/sniff.ts`, `src/lib/engine/limits.ts`, `src/components/AvifTool.tsx`, `src/components/ImageTool.tsx`, `src/components/icons/ico.ts`, `src/pages/avif-jfif-to-jpg.astro`, `src/pages/webp-to-jpg.astro`, `scripts/verify-html.mjs`, `scripts/verify-privacy.mjs`, `.product/features/FEATURE-006.md`, `.product/features/FEATURE-031.md`, `.product/attention.md` (A-003, A-005)
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-7, AC-16, AC-17 by unit tests on pure conversion helpers and Playwright e2e with fixture files; AC-9 and AC-10 by an e2e test with a hostile SVG fixture, a marker flag and a network log; AC-8 and AC-21 by lockfile and registry licence check; AC-12 by the network log; AC-13 to AC-15, AC-18 by `pnpm run verify:html`, `verify:html:strict` and `verify:privacy`; AC-19 by axe specs; AC-20 by an e2e timing check on a large fixture.
