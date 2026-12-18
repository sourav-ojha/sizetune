---
type: feature-spec
id: FEATURE-073
opportunity: OPP-086
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# DPI checker and converter page (read DPI, set 200, 300 or 600 DPI in the saved file)

## 1. Feature overview

A standalone page that reads the DPI stored in a JPG or PNG and saves a copy at 200, 300 or 600 DPI (or a typed value) by writing the density field, without resampling. [Approved]

## 2. Problem statement

Forms and print shops ask for 200, 300 or 600 DPI. SizeTune reads DPI in the checker and writes it through the resizer's print units, but has no page for the job itself. pi7 lists Check DPI and Convert DPI as separate tools. [E: fact; medium; https://image.pi7.org/; 2026-12-13] [E: fact; high; repo:src/components/tool/dpi.ts, src/components/check/dpi.ts, tests/dpi.test.ts; 2026-12-13]

## 3. Business justification

Cheap SEO entry from existing code (OPP-018, OPP-015). Demand unmeasured; low confidence. Risk: users may believe DPI adds detail, so the page must say it is a label. Originating opportunity: OPP-086.

## 4. Target users and personas

- **Applicant or printer** — has a photo, needs it tagged at a given DPI for a form or print shop.

## 5. User stories

- As an applicant, I want to see my image's DPI so that I know if it meets the form.
- As an applicant, I want to set the DPI without changing the pixels so that the file stays sharp.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Show the DPI stored in an uploaded JPG or PNG, or "not stored". | [Approved] |
| FR-2 | Offer 200, 300, 600 and a custom DPI (1 to 65535) and download a copy with the density field written, pixels unchanged. | [Approved] |
| FR-3 | State on the page that DPI is a label and does not add detail, and show width and height in pixels and the print size in cm and inch at that DPI. | [Approved] |
| FR-4 | WebP and other unsupported types: say DPI cannot be written for them and offer conversion to JPG or PNG. | [Suggestion] |
| FR-5 | Page copy of at least 300 unique words, own title, H1, canonical, JSON-LD; entry added to `src/data/tools.ts`. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Client-side only. | No upload in network tab |
| NFR-2 | Pixel data unchanged after DPI write. | Decoded pixels equal input |
| NFR-3 | Accessible labels and result announcement. | Existing a11y tests pass |

## 8. User journeys and expected UX

User drops a file, sees "300 DPI, 2480 x 3508 px, 21.0 x 29.7 cm", picks 300 or types a value, downloads. States: empty, reading, result, unsupported type, error.

## 9. Technical considerations

**Constraints from the existing system:** `stampDpi(bytes, mime, dpi)` writes JPEG JFIF and PNG pHYs and returns null for unsupported types; `readDpi` reads them; the checker has its own header reader in `src/components/check/dpi.ts`. [E: fact; high; repo:src/components/tool/dpi.ts; 2026-12-13] `tests/dpi.test.ts` covers the writer. [E: fact; medium; repo:tests/dpi.test.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** New page and small component using `readDpi` and `stampDpi`; no engine change.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a JPG stamped at 300 DPI **When** loaded **Then** the page shows 300 DPI. |
| AC-2 | FR-1 | **Given** an image with no density field **When** loaded **Then** it shows "not stored". |
| AC-3 | FR-2 | **Given** a PNG **When** 600 is chosen and downloaded **Then** the file's pHYs reads 600 DPI and decoded pixels are identical. |
| AC-4 | FR-2 | **Given** a custom value 0 or 70000 **When** entered **Then** it is rejected with a message. |
| AC-5 | FR-3 | **Given** the result **When** shown **Then** the "label, not detail" note and the print size appear. |
| AC-6 | FR-4 | **Given** a WebP **When** loaded **Then** a message says DPI cannot be written and offers conversion. |

## 11. Edge cases

- JFIF absent in a JPEG (EXIF-only density): written as JFIF, read first from either.
- Non-square DPI: show both values.
- Huge file: reads only the header.

## 12. Error and failure scenarios

- Corrupt or unsupported file → clear message, no download.

## 13. Security and privacy considerations

No new data or trust boundary; files stay in the browser.

## 14. Out of scope

- Resampling or upscaling.
- WebP, HEIC DPI writing.
- Batch mode.

## 15. Dependencies

- OPP-018 and OPP-015 (done). Overlap with the checker is accepted.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions on the page after 28 days | 0 | Unknown | Search Console |

## 17. Research references

- Originating opportunity: OPP-086
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] pi7 DPI tools.

## 18. Unresolved decisions

None.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/tool/dpi.ts`, `src/components/check/dpi.ts`, `tests/dpi.test.ts`, `src/data/tools.ts`, `src/pages/check-image-size.astro`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-4 and AC-6 unit tests; AC-5 e2e; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-15 | feat/feature-073-dpi-checker-and-converter-page-read-dpi- (commits 4f8eb3c, then the review-fix commit) | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6 (FR-1 to FR-5, NFR-1 to NFR-3) | none | PR and merge; owner review of copy; Search Console impressions after 28 days | Route /image-dpi-checker-converter/. Reuses stampDpi and the checker readDpi. stampDpi now also syncs EXIF resolution and refuses JFIF insertion for RGB/CMYK JPEGs. No ledger used (small change). |
