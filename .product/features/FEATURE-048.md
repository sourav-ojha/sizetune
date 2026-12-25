---
type: feature-spec
id: FEATURE-048
opportunity: OPP-066
status: implemented
delivery: complete
product_revision: 3
created: 2026-11-29
---
# Image inspection workbench: EXIF viewer and before/after compare slider

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions".

## 1. Feature overview

One new page, one workbench, with two ways to look at pictures in the browser: read a photo's EXIF metadata (camera, date, GPS location and so on), and compare two images with a before/after slider. Nothing is uploaded. It is the read-side companion of the future EXIF remover (OPP-021).

## 2. Problem statement

People search for an online EXIF viewer and for an image compare tool. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=exif+viewer+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+compare+online; 2026-11-29] The query set is small and no volume or user statement was gathered. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] The site already holds a before/after slider inside its tools and reads an EXIF GPS flag from file headers, but offers no way to see metadata or compare two arbitrary images. [E: inference; low; repo:src/components/tool/Compare.tsx; 2026-11-29]

## 3. Business justification

Same audience and engine as existing tools, and the compare slider already exists, so the work is mostly packaging (effort S). [E: inference; low; repo:src/components; 2026-11-29] Expected value is unknown; Search Console data after launch is the test. Originating opportunity: OPP-066 (score 62, Needs evidence, Low confidence). Owner approved on 2026-11-29 (user: "Approve my picks"). Competitive context was not assessed.

## 4. Target users and personas

- **Privacy-minded sharer** — about to post or send a photo; wants to know whether it carries a GPS location, and wants confidence that checking does not upload it.
- **Form applicant or editor** — wants to compare an original with a resized copy to check quality.

## 5. User stories

- As a user, I want to drop in a photo and see its EXIF data, including where it was taken, so that I know what it reveals.
- As a user, I want to be told clearly that nothing is uploaded so that I can open a private photo.
- As a user, I want to slide between two images so that I can see what changed.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page with one workbench offering an EXIF viewer mode and a before/after compare mode; no separate pages per mode or variant. | [Approved] |
| FR-2 | The EXIF viewer shall read metadata in the browser using exifr (MIT) and show it for a dropped or chosen image. | [Approved] |
| FR-3 | GPS data, when present, shall be shown to the user (coordinates as text), and when absent the page shall say so. | [Approved] |
| FR-4 | The page shall say plainly, near the tool, that nothing is uploaded. | [Approved] |
| FR-5 | The compare mode shall reuse the existing before/after component for two user-supplied images. | [Approved] |
| FR-6 | The page shall carry its own guide and FAQ text, distinct from other pages, and pass the near-duplicate gate and `STRICT=1` verifier. | [Approved] |
| FR-7 | Metadata shall be grouped (camera, capture settings, date, location, other) with raw tag names kept visible; a copy button for the text. | [Suggestion] |
| FR-8 | No maps, tiles, geocoding or "open in maps" link is used for GPS; coordinates are text only. | [Suggestion] |
| FR-9 | The page is registered in `src/data/tools.ts` and linked from related tools. | [Suggestion] |
| FR-10 | The exifr code loads only on this page, and only after an image is added. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages. | `verify:html` size budget unchanged; new code loads only on the new page. |
| NFR-2 | No third-party origins; no file content or metadata leaves the device. | `pnpm run verify:privacy` passes; network log shows no request carrying file data. |
| NFR-3 | Accessible and keyboard operable. | Axe specs pass on desktop and mobile; compare slider usable by keyboard (existing component behaviour). |
| NFR-4 | Large files do not freeze the page. | A 25 MP JPEG shows metadata without reading the whole pixel data; the page stays responsive (no main-thread task over 200 ms is a target to check, not a verified fact). |

## 8. User journeys and expected UX

Happy path (viewer): visitor opens the page, sees a mode switch (Metadata, Compare) and the privacy line, drops a JPEG, and sees grouped tags with a prominent Location row ("GPS location found: lat, lon" or "No GPS location in this file"). Happy path (compare): visitor adds a left and a right image and drags the slider or uses keys or buttons. States: empty (dropzone with the "nothing is uploaded" line), reading (short progress), result, no-metadata ("this file has no EXIF data"; common for PNG, screenshots and re-saved files), error (unsupported or unreadable file). Follow the Dropzone and Compare patterns, and the `Hero`, `ToolGuide`, `proseClass` page pattern.

## 9. Technical considerations

**Constraints from the existing system:** Tool pages are Astro static pages with a Preact island, a shared Dropzone and the Compare component taking two object URLs. [E: fact; high; repo:src/components/tool/Compare.tsx; 2026-11-29] The engine already inspects headers for an EXIF GPS flag without decoding. [E: fact; high; repo:src/components/tool/session.ts; 2026-11-29] EXIF handling elsewhere is a hand-written bounds-checked parser for resolution only. [E: fact; high; repo:src/components/check/dpi.ts; 2026-11-29] exifr is not yet a dependency; it is MIT. [E: fact; high; https://registry.npmjs.org/exifr/latest; 2026-11-29] CSP is `default-src 'self'` with `connect-src 'self'`, no inline styles; the compare component sets a CSS variable from JS for that reason. [E: fact; high; repo:scripts/verify-lib.mjs; 2026-11-29] Pages must pass title (60), description (70 to 160), near-duplicate (0.35) and unique-word checks. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] Adding a second-tool page runs through the OPP-005 platform note for navigation. [E: fact; medium; repo:.product/opportunities.md; 2026-11-29]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Use a minimal exifr build (JPEG, HEIC/TIFF as supported, no thumbnail or ICC unless asked), imported dynamically in the island so it ships only on this page. Render values as text (no `innerHTML`) since tag values are untrusted. Strip control characters and cap each displayed value at a fixed length. Reuse `Compare` with blob URLs and revoke them on replace and unmount. Offer a "Hide location when sharing" pointer only as text copy; do not link to a remover that does not exist yet. A suggested slug is `/exif-viewer/` with a title leading with "EXIF viewer" (the owner may choose the name; see decisions).

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the built site **When** its routes are listed **Then** exactly one new page exists for this feature and it offers both a metadata mode and a compare mode. |
| AC-2 | FR-2 | **Given** a JPEG fixture with known EXIF (make, model, date) **When** it is dropped **Then** those values appear in the result. |
| AC-3 | FR-3 | **Given** a fixture with GPS tags **When** it is read **Then** latitude and longitude appear as text with a clear "location found" row; **Given** a fixture without GPS **Then** the page says no GPS location was found. |
| AC-4 | FR-4 | **Given** the page on first load and after a file is added **When** the text is read **Then** a sentence stating nothing is uploaded is visible next to the tool. |
| AC-5 | FR-5 | **Given** two images added in compare mode **When** the slider is moved by pointer and by keyboard **Then** the split changes and each image is labelled. |
| AC-6 | FR-6 | **Given** the build **When** `verify:html` and `verify:html:strict` run **Then** both pass with the new page, including near-duplicate and unique-word checks. |
| AC-7 | FR-8, NFR-2 | **Given** a session with a GPS photo **When** network requests are logged and `verify:privacy` runs **Then** no request carries file data or coordinates and the gate passes. |
| AC-8 | FR-10, NFR-1 | **Given** the home page and other tool pages **When** loaded **Then** no exifr code is requested; on the new page it is requested only after an image is added. |
| AC-9 | FR-7 | **Given** a file with many tags **When** shown **Then** tags are grouped and a copy button copies the visible text. |
| AC-10 | FR-2 | **Given** a PNG, a screenshot or a file without EXIF **When** dropped **Then** the page says no EXIF data was found and shows basic file facts (type, size, dimensions). |
| AC-11 | NFR-3 | **Given** desktop and mobile viewports **When** axe e2e runs on the page **Then** there are no violations. |

## 11. Edge cases

- File with no EXIF (PNG, WebP, screenshot) → "no EXIF data found", plus basic file facts.
- GPS tag present but empty or zero → treat as not found, do not show "0, 0".
- Very large or truncated file → read only the header bytes needed; show an error if unreadable.
- Corrupt or malicious tag values (huge strings, control characters, HTML) → shown as escaped text, capped in length.
- Two images of different sizes or aspect in compare mode → the existing component's behaviour (object-contain overlay); say so in one line.
- Non-image file → rejected with a message naming accepted types.
- HEIC unsupported by the browser for the compare preview → viewer may still read tags; compare says it cannot show the file.

## 12. Error and failure scenarios

- exifr throws or chunk fails to load → message "Could not read this file's metadata", no crash, compare still works.
- Image fails to decode in compare → message naming which side failed; keep the other.
- Out of memory on a large file → caught; message to try a smaller file.

## 13. Security and privacy considerations

Data handled: the user's image and its metadata, which can include precise GPS location, device serial numbers and dates; processed locally in the browser only, never sent anywhere, no retention (object URLs revoked on replace and unmount). The page must say nothing is uploaded and that GPS is shown. No maps or third-party requests, so coordinates are never disclosed to another host. Abuse: tag values are untrusted input and must be rendered as text, never as markup; a library parsing hostile files must be bounded by file size and run guarded.

## 14. Out of scope

- Removing or editing EXIF (OPP-021, still Discovered).
- Maps, reverse geocoding or any external lookup.
- Per-variant, per-camera or per-tag landing pages.
- Video or RAW metadata; editing tags.
- Changing the existing Compare behaviour in other tools.

## 15. Dependencies

- exifr (MIT), a new dependency; the owner's approval of OPP-066 names it.
- Existing Compare, Dropzone and ToolGuide components.
- OPP-021 (Discovered): not a build dependency; copy must not claim a remover exists.
- OPP-005 platform note for navigation changes.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Gates | n/a | `verify:html`, strict, privacy pass | CI |

## 17. Research references

- Originating opportunity: OPP-066
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=exif+viewer+online; 2026-11-29] Query seen.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+compare+online; 2026-11-29] Query seen.
- [E: fact; high; https://registry.npmjs.org/exifr/latest; 2026-11-29] exifr is MIT.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] One workbench, no per-variant pages.

## 18. Unresolved decisions

- Page name, slug and title wording (not blocking; implementer proposes, owner reviews at release).
- Whether to also add the page to the home page tool grid and other tools' related lists (not blocking; default is `tools.ts` only).
- Whether to show raw MakerNote or only common groups (not blocking; default common groups plus "all tags" list).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `src/components/tool/Compare.tsx`, `src/components/tool/Dropzone.tsx`, `src/components/tool/session.ts`, `src/components/check/dpi.ts`, `src/components/ToolGuide.astro`, `src/data/tools.ts`, `src/pages/qr-code-generator.astro`, `scripts/verify-html.mjs`, `scripts/verify-privacy.mjs`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2, AC-3, AC-9, AC-10 by unit tests on fixtures (see `scripts/gen-fixtures.mjs`); AC-1, AC-6 by build and `verify:html(:strict)`; AC-4, AC-5, AC-8, AC-11 by Playwright e2e and axe; AC-7 by network log and `verify:privacy`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-26 | feat/feature-048-image-inspection-workbench-exif-viewer-a (commits fa60494..6555e01) | AC-1 to AC-11 | none | owner review of name, slug and copy; a check with real iPhone and Android photos; Search Console data after launch | Page `/exif-viewer/`, tabs Metadata and Compare. **Override of this spec:** it calls the metadata remover a future tool, but `/remove-exif-data/` exists, so the two pages link to each other and no second remover was built. **Decisions:** (1) exifr 7.1.3 (MIT) is pinned, and only its EXIF decoder is imported, not its file and URL readers; it runs in a worker that starts when a file is added, with a 15 second limit; (2) the site finds the EXIF block itself (JPEG, PNG, WebP, HEIC, AVIF) and checks every entry before exifr sees it; (3) values are cut at 300 characters and 400 entries; camera maker data is listed by size only; (4) XMP, IPTC, PNG text notes and the preview picture are not read, and the page says so; (5) "0, 0", empty or impossible coordinates are shown as unusable, a location section without coordinates as no location; (6) the shared compare slider got an optional plain backing, used only here, so that a transparent second image does not show the first; (7) listed in `tools.ts` and in three related lists; the home page picks tools by its own rule. **Security:** two findings from an automated review (overlapping EXIF sections; a HEIC location table that kept the reader busy for 17 seconds) were confirmed with failing tests and fixed. An independent reviewer found nothing critical or high; its 4 medium and 7 low findings were fixed, and the fixes were tested but not reviewed again. HEIC is tested with an AVIF renamed to HEIC, not a real iPhone file. That some phones remove the location before a browser gets the photo is general knowledge, not tested here. The response time target in NFR-4 was not measured; a test proves that only the start of a large file is read. Checked in Chrome only. |
