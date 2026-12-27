---
type: feature-spec
id: FEATURE-082
title: Dummy (placeholder) image generator
status: implemented
origin: intake
risk: low
depends_on:
delivery: complete
source_sha: none
---

# Dummy (placeholder) image generator

## 1. Context and problem statement

Designers, developers and testers need a stand-in picture of a known size before the real one exists, or a file of a known weight to test an upload form. SizeTune has no tool that makes a picture from nothing: every image tool starts from the visitor's own file. The owner asked for this tool on 2026-12-27, with Website Planet's dummy image generator as the reference. That tool makes one image at a time and does not mention a file size.

## 2. Objective and expected behavior

A visitor opens `/dummy-image-generator/`, chooses a width, height, colours and text, and downloads a JPG or PNG made in the browser. They can add more sizes and save the whole set as one ZIP, and can ask for an exact file size.

## 3. Existing implementation analysis

- Closest tool: `src/components/GridSplitTool.tsx` (canvas to blob, several files in one ZIP, one image at a time to bound memory). Page pattern: `src/pages/meme-maker.astro` with `src/layouts/Base.astro`, `Hero.astro`, `Prose.astro` and `RelatedTools.astro`.
- Reuse: `makeZip` and `uniqueNames` in `src/lib/zip.ts` (files are stored, not compressed, so an exact file stays exact), `crc32` in the same file, `fitText` in `src/lib/meme.ts`, `formatSize` and `formatDims` in `src/components/tool/format.ts` (1 KB = 1,024 bytes), and the styles in `src/components/tool/ui.ts`.
- Limits: `MAX_OUTPUT_PIXELS` (16,000,000) and `maxSide` (16,384) in `src/lib/engine/limits.ts` are the largest canvas that works in every supported browser.
- Registration: add the page to `src/data/tools.ts` (family `generators`; its blurb now speaks only of codes), an entry in `src/data/og.json` with its picture from `scripts/gen-og.mjs`, and the page to `e2e/ui/axe.spec.ts`. The hub and the sitemap read `tools.ts`.
- `README.md` has the project rule "No metadata padding to reach minimum sizes", and the compression engine refuses `allowPadding` (`src/lib/engine/options.ts`, `docs/engine/ENGINE.md`). Both stay in force for the visitor's own photos.

## 4. Scope and non-goals

In scope: one new page and its component, a small library for the filler and the size rules, registration in the tool list, tests, and one sentence in `README.md` that records the exception for generated dummy images.

Non-goals: stock photos (the project loads nothing from other sites); an image address or API to hotlink; WebP, SVG, BMP or GIF output; choice of font, font size, gradients, borders or patterns; saved settings or accounts; different colours or text per image in a set; any change to the compression engine or to the photo and signature tools.

## 5. Functional and technical requirements

| ID | Requirement |
|----|-------------|
| FR-1 | The page makes an image of the chosen width and height in whole pixels, filled with the chosen background colour, and shows a live preview. |
| FR-2 | The image shows text centred on it. By default the text is its own size, for example "300 × 250". The visitor can type other text (up to 100 characters) or turn the text off, and can choose the text colour. |
| FR-3 | The visitor can pick a common size from a list instead of typing one. |
| FR-4 | The image downloads as JPG or PNG, named after its size, for example `dummy-300x250.png`. |
| FR-5 | The visitor can add up to 19 more sizes, remove them, and download all images (20 at most) in one ZIP named `dummy-images.zip`. Colours, text, format and file size apply to every image. |
| FR-6 | The visitor can turn on an exact file size in bytes, KB or MB (1 KB = 1,024 bytes, 1 MB = 1,048,576 bytes). The downloaded file has exactly that many bytes, and the page shows the byte count. |
| FR-7 | When the exact size cannot be made, nothing is downloaded, and the page says why and what would work. |
| FR-8 | The page says in plain words that an exact size is reached by adding filler data that does not change the picture, and that this is for test files, not for photos sent to a real form. |
| FR-9 | Sizes outside the limits are refused beside the field: a side from 1 to 16,384 px, at most 16,000,000 pixels in all, an exact file size of at most 50 MB per image, and at most 100 MB for the images of one ZIP. |
| TR-1 | Everything runs in the browser: the page makes no network request to create or save an image. |
| TR-2 | Filler uses only places the formats allow for extra data: comment segments in a JPG, and a private ancillary chunk with a correct checksum in a PNG. The picture data is untouched. |
| TR-3 | The page is reachable by keyboard, passes the site's accessibility scan, and appears in the tool hub, tool search and sitemap. |
| TR-4 | The compression engine still refuses padding, and `README.md` limits the exception to generated dummy images. |

## 6. Acceptance criteria

| ID | Requirement | Criterion |
|----|-------------|-----------|
| AC-1 | FR-1, FR-4 | **Given** width 300, height 250, background #336699 and PNG **When** the visitor downloads **Then** `dummy-300x250.png` is a valid PNG of 300 by 250 px whose corner pixels are #336699 |
| AC-2 | FR-2 | **Given** the default text setting **When** the size changes from 300 by 250 to 728 by 90 **Then** the preview text changes from "300 × 250" to "728 × 90" |
| AC-3 | FR-2 | **Given** the text "Hero banner" and text colour #ffffff on a dark background **When** the image is made **Then** the text is drawn in that colour, inside the image on all four sides |
| AC-4 | FR-2 | **Given** text is turned off **When** a PNG is downloaded **Then** every pixel has the background colour |
| AC-5 | FR-3 | **Given** the list of common sizes **When** the visitor picks 1200 × 630 **Then** the width and height fields show 1200 and 630 and the preview has that shape |
| AC-6 | FR-4 | **Given** JPG is chosen **When** the visitor downloads a 1200 by 630 image **Then** `dummy-1200x630.jpg` is a valid JPG of that size |
| AC-7 | FR-5 | **Given** 300 by 250 with 728 by 90 and 1080 by 1080 added **When** the visitor downloads the set **Then** `dummy-images.zip` holds exactly three images with those sizes and names |
| AC-8 | FR-5 | **Given** a set of 20 sizes **When** the visitor tries to add another **Then** it is not added and the page says 20 is the most |
| AC-9 | FR-6, TR-2 | **Given** a 1200 by 630 JPG and an exact size of 5 MB **When** the visitor downloads **Then** the file is exactly 5,242,880 bytes, opens as a 1200 by 630 picture in Chrome, Firefox and WebKit, and its pixels equal those of the same image without filler |
| AC-10 | FR-6, TR-2 | **Given** a 1200 by 630 PNG and an exact size of 200,001 bytes **When** the visitor downloads **Then** the file is exactly 200,001 bytes, every chunk checksum is correct, and its pixels equal those of the same image without filler |
| AC-11 | FR-5, FR-6 | **Given** a set of three sizes and an exact size of 1 MB **When** the ZIP is downloaded and unpacked **Then** each of the three files is exactly 1,048,576 bytes |
| AC-12 | FR-7 | **Given** an exact size smaller than the image without filler **When** the visitor downloads **Then** no file is saved and the page names the smallest size that works for that image |
| AC-13 | FR-8 | **Given** the exact file size option is on **When** the visitor looks at it **Then** the note about filler data and test files is visible without opening anything |
| AC-14 | FR-9 | **Given** a width of 0, 16,385 or 12.5, or a size of 5000 by 5000 **When** it is entered **Then** the page shows the limit beside the fields and the download button is disabled |
| AC-15 | FR-9 | **Given** an exact size of 51 MB, or three images of 40 MB each **When** it is entered **Then** the page shows the limit and the matching download is disabled |
| AC-16 | TR-1 | **Given** the page has loaded and the browser is offline **When** the visitor downloads one image and a set **Then** both downloads work and no network request is made |
| AC-17 | TR-3 | **Given** the built site **When** the accessibility scan, the page checks and the hub are run **Then** the page has no violations, passes the HTML and privacy checks, and is listed in the hub, tool search and sitemap |
| AC-18 | TR-3 | **Given** only a keyboard **When** the visitor sets a size, adds a second size, removes it and downloads **Then** every step works with visible focus and each change is announced |
| AC-19 | TR-4 | **Given** the compression engine **When** it is asked to pad a file **Then** it still refuses, and `README.md` names generated dummy images as the only exception |

## 7. Edge cases

- EC-1: image too small for readable text, such as 1 by 1 or 20 by 10 px -> the image is made without text and the page says the text did not fit
- EC-2: long text or one very long word -> it wraps and shrinks to stay inside the image
- EC-3: text of only spaces -> treated as empty, so the size is shown
- EC-4: a size already in the set -> it is not added again and the page says so
- EC-5: background and text have the same colour -> allowed, with a note that the text will not be visible
- EC-6: exact size equal to the size without filler -> the file is saved with no filler
- EC-7: exact size only a few bytes above the size without filler, less than the smallest filler block -> refused with the nearest size that works
- EC-8: exact size with a decimal, such as 1.5 MB -> rounded to whole bytes, and the byte count is shown
- EC-9: a transparent background -> not offered; both formats are filled with a solid colour

## 8. Error and failure scenarios

- ER-1: the browser cannot make the picture (canvas refused or out of memory) -> a message suggests a smaller size, nothing is saved and the page stays usable
- ER-2: one image of a set cannot be made or cannot reach the exact size -> no partial ZIP is saved and the message names that image
- ER-3: a setting changes while a set is being made -> the finished ZIP uses the settings from when the button was pressed, and the buttons are disabled until it ends

## UI contract

- `/dummy-image-generator/`

## 9. Technical considerations

No API, database, accounts or new dependency. Put size rules, file names and filler in a library without DOM access so they are unit tested; the component only draws and saves. A large filler should be built from one repeated block (for a PNG, equal chunks share one checksum) so a 50 MB file does not need a second full copy in memory. JPG filler goes after the opening header segments; PNG filler goes just before the end chunk.

## 10. Security and performance

Nothing the visitor types leaves the browser. Text is drawn on a canvas and shown as text, never as HTML. File names are built from numbers only. The pixel, byte and count limits in FR-9 bound memory; images of a set are drawn one at a time and object URLs are released. The component loads only on this page.

## 11. Testing and verification

- `pnpm test`: size rules, limits, names, filler length and structure for JPG and PNG at small, segment-boundary and large sizes, and the engine's refusal (AC-1, AC-6, AC-8, AC-9, AC-10, AC-12, AC-14, AC-15, AC-19).
- `PW_PORT=8898 pnpm test:e2e`: the page in the browser, downloads, decoded pixels, ZIP contents, offline use, keyboard and accessibility scan (AC-1 to AC-18).
- `pnpm check`, `pnpm build`, `pnpm verify:html`, `pnpm verify:html:strict` and `pnpm verify:privacy`: types, build and page rules (AC-17).

## 12. Assumptions and unresolved decisions

- Assumed: no stock photos, because the project's tool pages load nothing from other sites.
- Assumed: JPG and PNG only, because every supported browser can make both and both have a safe place for filler. WebP and SVG can follow.
- Assumed: the address is `/dummy-image-generator/`, the owner's own wording; the page text also uses "placeholder image".
- Assumed: the text size is chosen automatically to fit, with no font or size setting, to keep the page simple.
- Assumed: 1 KB is 1,024 bytes, as elsewhere on the site; entering bytes covers forms that count 1,000.
- Assumed: limits of 20 images, 50 MB per image and 100 MB per ZIP, to stay safe on phones. They live in one place and can be changed.
- Assumed: common sizes are 300 × 250, 728 × 90, 160 × 600, 300 × 600, 320 × 50, 1200 × 630, 1080 × 1080, 1080 × 1920, 1280 × 720, 1920 × 1080 and 400 × 400, described by shape or use and not as any platform's official size.
- Assumed: one colour, text, format and file size setting for the whole set, because the sizes are what differ.

### Key decisions

| ID | Decision | Options considered | Choice | Decided by |
|----|----------|--------------------|--------|------------|
| D-1 | How many images one run makes | One image at a time: simplest page, but the same as most free tools. One image, plus an optional list of sizes saved together as one ZIP: covers designers and testers who need a set, adds a list and a ZIP download. | One image, plus an optional list of sizes saved together as one ZIP | sourav |
| D-2 | Whether an image can be made to a chosen file size (for example 5 MB, to test an upload limit) | Exact size with hidden filler data: exact to the byte and the picture stays clean, but needs an exception for this page to the project rule against padding files to a minimum size (README). Close to the size with visible grain: keeps the rule, but the picture looks noisy and the size is approximate. Leave it out: smaller first version, but little sets the tool apart. | Exact size with hidden filler data, on this page only | sourav |

## 13. Approval history

| Date | Action | By | Note | Content hash |
|------|--------|----|------|--------------|
| 2026-12-27 | approve | sourav | Approve FEATURE-082 | sha256:13b229fc480a9b44113ffc83c82aa7f0084696f40384e64dee4fe7a067c87b21 |

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-27 | feat/feature-082-dummy-placeholder-image-generator (4 code commits after af70090) | AC-1 to AC-19 | none | owner to read the page wording and try a large set on a real phone; Search Console data after launch | Page `/dummy-image-generator/`. **Decisions:** (1) the size fields are always the first image of the set, and more sizes are added below; if the main size is changed to one already added, it is saved once; (2) limits, names, text fitting and filler live in `src/lib/dummy-image.ts` (`DUMMY_LIMITS`); (3) PNG filler is a private `fiLl` chunk of up to 1 MB just before the end chunk, JPG filler is comment segments after the opening header segments; (4) text below 8 px is left out, and the page and the download message say so; (5) colours can be picked or typed as hex; (6) the ZIP writer in `src/lib/zip.ts` can now return parts, so a set with repeated filler is not copied in memory; ZIPs of other tools are byte for byte the same; (7) after drawing, one pixel is read back, so a blank canvas is reported and not saved. Reviewed twice by a separate reviewer: no Critical or High finding, all findings fixed; the last two small fixes were tested but not reviewed again. The new browser tests passed five times each in Chrome, Firefox and WebKit on a Mac, and a ZIP of two 50 MB images was made and unpacked in all three. Memory on a phone was not measured. |
