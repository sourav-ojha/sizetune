---
type: feature-spec
id: FEATURE-061
opportunity: OPP-022
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Canvas image-edit mini-tools (watermark, add text, blur or pixelate, circle crop, grayscale, side-by-side)

## 1. Feature overview

Add one canvas workbench page where a visitor puts a text watermark, free text or a logo on a photo and downloads the result, all in the browser. [Approved] Scope is trimmed to these three: blur or pixelate, circle crop, grayscale and side-by-side already ship. [Approved]

## 2. Problem statement

People search for "add watermark to photo online free" and "add text to image online free no watermark"; the evidence is autocomplete only and SERPs were not checked. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+watermark+to+photo+online+free; 2026-11-17] The other items of the original list are already in the repo. [E: fact; high; repo:src/data/tools.ts; 2026-12-13]

## 3. Business justification

One shared engine with several entry points serves the owner's breadth goal; expected value is unknown and competition is heavy (Canva, Adobe Express, Kapwing). [E: fact; low; repo:.product/opportunities.md; 2026-12-13] Risk: near-identical pages count as doorway or scaled content, so this is one workbench, not one page per variant (review acceptance gate). Originating opportunity: OPP-022.

## 4. Target users and personas

- **Photographer or seller** — has a photo to publish and wants a name or mark on it without an account or an upload.
- **Form or social user** — needs a short caption or label on a picture quickly, on a phone.

## 5. User stories

- As a photographer, I want to tile a text watermark over my photo so that copies carry my name.
- As a social user, I want to add a line of text at a chosen spot so that the picture carries a caption.
- As a seller, I want to place my logo on a photo so that it is branded, with the file staying on my device.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide one canvas workbench page, with one shared engine, offering three tools: text watermark, add text, add logo. | [Approved] |
| FR-2 | Each tool has its own guidance copy and output options (format and quality); no per-keyword or per-variant pages. | [Approved] |
| FR-3 | Text watermark: user types text and sets opacity, size, colour and a placement of single or repeated diagonal tiles. | [Suggestion] |
| FR-4 | Add text: user types text and sets position, size, colour and an outline or shadow for legibility. | [Suggestion] |
| FR-5 | Add logo: user adds a second image, picks one of five positions, a size of 5 to 60 percent and an opacity. | [Suggestion] |
| FR-6 | Output: download as JPG or PNG, or hand the result to the on-page KB resizer, as `CaptionTool` does. | [Suggestion] |
| FR-7 | The page is listed in `src/data/tools.ts` (family `convert`), appears in the hub and sitemap and links to related tools. | [Approved] |
| FR-8 | Everything runs in the browser; no file is uploaded. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No upload and no third-party request. | `tests/verify-privacy.test.ts` and `scripts/verify-privacy.mjs` pass; Network tab shows no request carrying the file |
| NFR-2 | Accessible: every control has a label, keyboard operable, touch targets at least 44 px (`min-h-11`). | axe reports 0 violations in the existing UI tests |
| NFR-3 | Large input handled safely. | A photo above `MAX_CANVAS_PIXELS` shows an error and is not drawn |
| NFR-4 | Page loads no extra third-party origins. | CSP built by `astro.config.mjs` unchanged |

## 8. User journeys and expected UX

Visitor opens the page, picks a tool from a tab group, drops a photo, sets options with a live canvas preview, then downloads or sends the result to the resizer. States follow `CaptionTool`: empty, photo ready (status line), error (inline message), result. Add-logo asks for a second file with its own dropzone, as `EffectsTool` does.

## 9. Technical considerations

**Constraints from the existing system:**
- `CaptionTool` already loads a photo through `Dropzone`, `sniffImage`, `inspectSize`, `MAX_CANVAS_PIXELS`, `createImageBitmap` with EXIF orientation, and hands the result to `ImageTool`. [E: fact; high; repo:src/components/CaptionTool.tsx; 2026-12-13]
- `src/lib/caption.ts` has `fitFont`, `layoutCaption` and placement logic for text. [E: fact; high; repo:src/lib/caption.ts; 2026-12-13]
- `EffectsTool` already places a logo (`logoBox`, `LOGO_SIZE_RANGE_PCT` 5 to 60, five positions) and grayscale. [E: fact; high; repo:src/lib/effects.ts; 2026-12-13] `/photo-effects/` is listed as "Photo effects, border and logo". [E: fact; high; repo:src/data/tools.ts; 2026-12-13]
- Blur or pixelate, crop shapes and join already have pages. [E: fact; high; repo:src/pages/blur-pixelate-censor.astro; 2026-12-13]
- Tool pages follow `Base` + `Hero` + island + `Prose` + `webApplicationLd`; tests require every tool to be in `TOOLS` with a real page and at least two related tools. [E: fact; high; repo:tests/tools-data.test.ts; 2026-12-13]
- Tool routes carry no ads. [E: fact; medium; repo:astro.config.mjs; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** New `src/components/WatermarkTool.tsx` and `src/lib/watermark.ts` (pure layout functions with unit tests), reusing `logoBox` and `caption.ts` helpers rather than copying them. Slug `/add-watermark-to-photo/`, family `convert`, `related` to `/photo-effects/`, `/add-name-date-to-photo/`, `/blur-pixelate-censor/`. At least 300 words of unique guidance in `Prose`, with a section per tool.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-2 | **Given** the new page **When** it loads **Then** it offers exactly three tools (text watermark, add text, add logo), each with its own guidance section, and no other variant page for them exists. |
| AC-2 | FR-3 | **Given** a loaded photo and watermark text "Studio" **When** the user sets repeated tiles and 40 percent opacity **Then** the preview and the downloaded file show the text repeated and the output size equals the input size. |
| AC-3 | FR-4 | **Given** a loaded photo **When** the user types text and picks bottom centre **Then** the text is drawn inside the picture bounds at that position (layout function unit test). |
| AC-4 | FR-5 | **Given** a photo and a logo **When** the user picks top left at 20 percent **Then** the logo box equals `logoBox` output for that input. |
| AC-5 | FR-6 | **Given** a finished edit **When** the user chooses JPG or PNG **Then** a file of that type downloads; and **When** the user sends it to the resizer **Then** `ImageTool` receives it. |
| AC-6 | FR-7 | **Given** `src/data/tools.ts` **When** `tests/tools-data.test.ts` runs **Then** it passes with the new entry and the sitemap lists the page once. |
| AC-7 | FR-8, NFR-1 | **Given** the built site **When** `verify-privacy` runs **Then** it passes and the new chunks contain no fetch, XHR or external URL. |
| AC-8 | NFR-3 | **Given** a photo over `MAX_CANVAS_PIXELS` **When** it is chosen **Then** an inline error is shown and nothing is drawn. |

## 11. Edge cases

- Empty text: the preview shows the photo unchanged and the download button is disabled with a hint.
- Very long text: it is scaled down with `fitFont` so it stays inside the picture.
- Logo with transparency (PNG): transparency is kept in PNG output; JPG fills it with white.
- Logo larger than the photo: scaled by percent of the photo, never above 60 percent.
- Right-to-left or emoji text: drawn by the browser font stack; no special handling promised.

## 12. Error and failure scenarios

- File is not JPEG, PNG or WebP → "This is not a JPEG, PNG or WebP image. Choose one of those formats." (existing copy pattern).
- File over the cap → existing size-cap message.
- Canvas export fails (device memory) → inline message to try a smaller photo; the page stays usable.
- Second file for the logo is invalid → error on the logo slot only; the photo stays.

## 13. Security and privacy considerations

No new data or trust boundary: files and typed text stay in the browser, nothing is stored. Abuse: a watermark tool can be used to mark other people's pictures; the site gives no hosting, so there is no moderation surface.

## 14. Out of scope

- Blur or pixelate, circle crop, grayscale and side-by-side (already shipped).
- Per-keyword, per-variant or per-font pages.
- Removing watermarks; custom font upload; saving presets; accounts.

## 15. Dependencies

- OPP-005 platform (done), shared `Dropzone`, `caption.ts`, `effects.ts`, `ImageTool`.
- OPP-034 tool hub (for FR-7).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions for the page after 28 days | 0 (page does not exist) | Unknown; set after launch | Search Console, per URL |
| Total site clicks | 10 clicks in 90 days (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-022
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+watermark+to+photo+online+free; 2026-11-17] demand is autocomplete only.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17] near-identical pages risk the doorway policy.
- [E: fact; high; repo:src/components/EffectsTool.tsx; 2026-12-13] logo placement already exists.

## 18. Unresolved decisions

- Logo overlap: `/photo-effects/` already places a logo. [Suggestion] keep it there and share the code; the new page links to it. Owner to confirm that two entry points do not break the cluster rule.
- Page slug and title. [Suggestion] `/add-watermark-to-photo/`.
- Whether tiled diagonal watermark is in the first release or single placement only. [Suggestion] include tiling.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/CaptionTool.tsx`, `src/components/EffectsTool.tsx`, `src/lib/caption.ts`, `src/lib/effects.ts`, `src/data/tools.ts`, `src/pages/add-name-date-to-photo.astro`, `tests/caption.test.ts`, `tests/effects.test.ts`, `tests/tools-data.test.ts`, `tests/seo-build.test.ts`, `tests/content-spacing.test.ts`, `tests/verify-privacy.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2 to AC-4 unit tests on `src/lib/watermark.ts`; AC-1, AC-5, AC-8 UI tests; AC-6, AC-7 build tests; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-13 | feat/feature-061-canvas-image-edit-mini-tools-watermark-a | AC-1 to AC-8 | none | Owner review of copy and of the logo overlap with `/photo-effects/`; Search Console impressions for /add-watermark-to-photo/; `pi transition OPP-022 Implemented` (pending, pi not run) | Tier T1, no new dependency. Section 18 decisions taken per the spec Suggestions: logo placement stays on `/photo-effects/` and is shared through `logoBox` (the new page links to it); slug `/add-watermark-to-photo/`; diagonal tiling included in the first release (plus a single centred mark). New: src/lib/watermark.ts (text box, tile centres, font size and opacity helpers), src/components/WatermarkTool.tsx, src/pages/add-watermark-to-photo.astro, entry in src/data/tools.ts (family `convert`), page added to the axe list. Reused: `Dropzone`, `fitFont`, `logoBox`, `ImageTool`. Output is JPG or PNG at the input size; the resizer always receives a JPG (as `CaptionTool` does). A JPG is drawn on white, a PNG keeps transparency. Nothing strips or hides data, so no allowlist logic applies. Tests: tests/watermark.test.ts (AC-1, 2, 3, 6; unit tests were written first and failed on the missing module), e2e/watermark-tool.spec.ts (AC-1, 2, 3, 4, 5, 7, 8). No independent reviewer (single agent, self-review only). Verification: `pnpm test` exit 0 (1367), `astro check` 0 errors, `verify:html`, `verify:html:strict`, `verify:privacy` exit 0, full `CI=1 pnpm run test:e2e` exit 0 (619, after the last code change; an earlier run had two unrelated timeouts on /rotate-image/ and the larger-than-original axe test under load, and they passed on rerun). Ads e2e not run. |
