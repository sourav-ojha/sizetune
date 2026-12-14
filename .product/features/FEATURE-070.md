---
type: feature-spec
id: FEATURE-070
opportunity: OPP-067
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Meme maker (canvas text on an image)

## 1. Feature overview

Add one client-side meme maker page: the user loads an image, types top and bottom text, sees it drawn on a canvas and downloads the result as an image. [Approved] Photo to sketch and image to ASCII art were dropped from this opportunity after review and are not part of it. [Approved]

## 2. Problem statement

People search for meme generators; autocomplete shows "meme generator free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=meme+generator+free; 2026-11-29] No search volume, SERP strength or user statement was gathered. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: breadth of free client-side tools. iLoveIMG, Kapwing and others list meme makers (4 of 19 studied sites). [E: fact; medium; https://www.kapwing.com/tools; 2026-11-29] Competitors include Imgflip and Kapwing. Expected value is unknown; entertainment queries monetise poorly and the tie to the core upload-prep audience is weak, so Search Console data after launch is the test. Originating opportunity: OPP-067. It depends on OPP-022 (canvas image-edit mini-tools, spec FEATURE-061), and the canvas text work in the caption tool can be reused. [E: fact; high; repo:src/components/CaptionTool.tsx; 2026-12-13]

## 4. Target users and personas

- **Casual meme maker** — has a picture and a joke; wants captioned top and bottom text in seconds, without an account or a watermark.
- **Teacher or social poster** — wants a captioned image for a slide or post and does not want to upload photos to a third party.

## 5. User stories

- As a casual meme maker, I want to add top and bottom text to my picture so that I can share a meme.
- As a poster, I want the picture to stay on my device so that I do not upload private photos.
- As a user, I want to download a JPG or PNG so that I can post it anywhere.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide one page (no per-template or per-style pages) where a user loads one image, types top and bottom text and sees a live canvas preview. | [Approved] |
| FR-2 | Draw the text on the canvas in the classic meme style: bold uppercase sans-serif, white fill with black outline, centred, wrapped to the image width. | [Suggestion] |
| FR-3 | Provide controls for text size and text colour, and optionally the outline colour. | [Suggestion] |
| FR-4 | Download the result as JPG or PNG at the source image size (down-scaled only when the canvas limit would be exceeded). | [Suggestion] |
| FR-5 | Nothing is uploaded; the image and text stay in the browser. | [Approved] |
| FR-6 | Add one entry to `TOOLS` in `src/data/tools.ts` and give the page its own title, description, H1, canonical, `webApplicationLd` JSON-LD, guide text and FAQ passing the near-duplicate gates. | [Approved] |
| FR-7 | Photo to sketch and image to ASCII art are not included. | [Approved] |
| FR-8 | Offer a link to the image resizer for users who must meet a KB limit after making the meme. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No upload, no storage, no cookies. | Network tab shows no request after load; `verify-privacy` passes |
| NFR-2 | Preview updates within 200 ms of a text change for a 12 MP photo on a mid-range laptop. | Manual timing |
| NFR-3 | Accessible: labelled text fields, 44 px targets, the canvas has a text alternative describing the caption. | Existing a11y checks green |
| NFR-4 | Works on 360 px wide screens; the preview scales to fit. | Manual check |
| NFR-5 | Canvas size stays under the existing pixel cap. | Test on `MAX_CANVAS_PIXELS` behaviour |

## 8. User journeys and expected UX

Visitor opens `/meme-maker/` (slug is a [Suggestion]), drops or chooses an image, types text in two labelled fields, adjusts size and colour, sees the preview, and presses Download. States: empty (dropzone and hint), working, error (unsupported file or too large) and done (download button, and a note that nothing was uploaded). Follow the layout of the caption tool page `/add-name-date-to-photo/`.

## 9. Technical considerations

**Constraints from the existing system:**
- `CaptionTool.tsx` already loads an image, draws on a canvas, guards a pixel cap and reports "This browser cannot draw images on a canvas." [E: fact; high; repo:src/components/CaptionTool.tsx; 2026-12-13]
- Layout maths for canvas tools is kept in pure `src/lib/*.ts` modules with unit tests, for example `src/lib/caption.ts` and `tests/caption.test.ts`. [E: fact; high; repo:src/lib/caption.ts; 2026-12-13]
- Intake, Dropzone and output helpers exist under `src/components/tool/` (`useIntake.ts`, `Dropzone.tsx`, `engine.ts`). [E: fact; high; repo:src/components/tool/useIntake.ts; 2026-12-13]
- No inline styles (CSP), shared classes in `src/components/tool/ui.ts`. [E: fact; high; repo:src/components/tool/ui.ts; 2026-12-13]
- `public/_headers` sets frame, referrer and permissions headers; the privacy scan flags web storage and external URLs in built JS. [E: fact; high; repo:public/_headers; 2026-12-13] [E: fact; high; repo:tests/verify-privacy.test.ts; 2026-12-13]
- Fonts are self-hosted via `@fontsource/*` (no font CDN), so any meme font must be a system font or a self-hosted package. [E: fact; high; repo:package.json; 2026-12-13]
- The hub `TOOLS` array drives the hub, related tools and tests. [E: fact; high; repo:src/data/tools.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** `MemeTool.tsx` plus pure `src/lib/meme.ts` (line wrapping, font-size fit, outline). Reuse the intake and the download path of `CaptionTool.tsx`; draw the outline with `strokeText` before `fillText`. If OPP-022's image-edit page (FEATURE-061) is already built, reuse its canvas helpers and keep the meme maker a separate workbench.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a JPG is loaded **When** "TOP" and "BOTTOM" are typed **Then** the canvas shows both texts at the top and bottom edges. |
| AC-2 | FR-2 | **Given** a long line **When** it is wider than the image **Then** it wraps onto several lines inside the image width (unit test on the wrap helper). |
| AC-3 | FR-3 | **Given** the size slider is raised **When** the preview redraws **Then** the text height grows and stays within the image; a colour change changes the fill. |
| AC-4 | FR-4 | **Given** a 1000x800 image **When** Download as PNG is pressed **Then** the file is 1000x800 and is a valid PNG. |
| AC-5 | FR-5 | **Given** the page is open **When** an image is loaded and downloaded **Then** no network request is made and `pnpm run verify` passes. |
| AC-6 | FR-6, FR-7 | **Given** the built site **When** checked **Then** the page has one `TOOLS` entry, a unique title, H1, description and canonical, and no sketch or ASCII mode exists. |
| AC-7 | FR-1 | **Given** a non-image file **When** chosen **Then** the message "That file is not an image." shows and nothing is drawn. |
| AC-8 | FR-8 | **Given** the finished page **When** read **Then** it links to `/`. |

## 11. Edge cases

- No text typed → the image downloads unchanged.
- Text that cannot fit even at the minimum size → shrinks to a floor, then clips with a hint to shorten it.
- Animated GIF → the first frame is used and the page says so.
- Emoji or non-Latin text → drawn with the browser's fallback font; no guarantee of outline quality.
- Very large image over the pixel cap → scaled down with a notice.

## 12. Error and failure scenarios

- Canvas not supported → "This browser cannot draw images on a canvas."
- Image fails to decode → "Could not open that image. Try a JPG or PNG."
- `toBlob` returns null (memory) → "Could not make the file. Try a smaller picture."

## 13. Security and privacy considerations

No new data or trust boundary: images and text stay in memory in the browser, with nothing stored or sent. Abuse: users may caption offensive images; the tool hosts no content and shares nothing, so there is no moderation surface. Typed text is not logged.

## 14. Out of scope

- Photo to sketch, image to ASCII art, cartoon or any AI filter.
- Meme templates, template galleries, per-template pages, sharing and saved memes.
- Stickers, drawing, GIF and video memes.
- Server storage, accounts, watermarks.

## 15. Dependencies

- OPP-022 (canvas image-edit mini-tools, FEATURE-061) for shared canvas patterns; the existing `CaptionTool.tsx` may be reused if FEATURE-061 is not yet built.
- OPP-005 hub; no third-party service.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and clicks for the page after 28 days | 0 (page does not exist) | Unknown; set after first data | Search Console, per URL |
| Downloads per visit | unknown | Unknown | No analytics exist; not measured unless analytics is approved |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-067
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=meme+generator+free; 2026-11-29] query exists.
- [E: fact; medium; https://www.kapwing.com/tools; 2026-11-29] competitors list meme makers.
- [E: fact; high; repo:src/components/CaptionTool.tsx; 2026-12-13] reusable canvas pattern.

## 18. Unresolved decisions

- URL slug: [Suggestion] `/meme-maker/`.
- Meme font: [Suggestion] a bold system sans-serif stack (no new font package); the user may prefer a self-hosted Impact-style font.
- Whether to ship before OPP-022's FEATURE-061 or after; either works because the existing caption tool is reusable.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/CaptionTool.tsx`, `src/lib/caption.ts`, `src/pages/add-name-date-to-photo.astro`, `src/components/tool/useIntake.ts`, `src/components/tool/ui.ts`, `src/data/tools.ts`, `tests/caption.test.ts`, `tests/tools-data.test.ts`, `tests/verify-privacy.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2 unit test on `src/lib/meme.ts`; AC-1, AC-3, AC-4, AC-7 by component or e2e test; AC-5 via `CI=1 pnpm run verify`; AC-6 and AC-8 by a build or page test.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-14 | feat/feature-070-meme-maker-canvas-text-on-an-image | AC-1 to AC-8 | none | `pi transition OPP-067 Implemented` (pi not run); Search Console impressions after 28 days; NFR-2 (12 MP timing) and NFR-4 (360 px) not measured manually | Tier T2, single agent, no independent reviewer. Slug `/meme-maker/`, family `convert`. Logic in `src/lib/meme.ts`, island `src/components/MemeTool.tsx`. System font stack (Arial Black, Impact), no new dependency, no verify-lib change. GIF read as first frame. Over-cap pictures are scaled down with a notice. |
