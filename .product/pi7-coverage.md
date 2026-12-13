# image.pi7.org coverage matrix (2026-12-13)

Source: homepage tool list, https://image.pi7.org/ (read 2026-12-13). Rows group related pi7 tools. LIVE = page on SizeTune now; SPEC = opportunity approved or ready, not built; DEFER = deferred with reason; GAP = not planned or missing; SKIP = deliberately left out. Judged from the repo's src/pages and the registry, not an automated crawl; an independent reviewer fetched pi7 and corrected three rows.

Totals: 71 rows. SPEC 40, LIVE 26, DEFER 3, GAP 1, SKIP 1.


## Compress and exact sizes

| pi7 tool | Status | Where |
|---|---|---|
| Compress image / reduce size in KB | LIVE | / |
| Reduce size in MB, MB to KB, KB to MB | LIVE | /kb-mb-size-converter/ and / |
| JPG to KB page wording | SPEC | OPP-082 (compression page) |
| Exact sizes 20, 50, 100 KB | LIVE | /resize-image-to-20kb/ 50kb 100kb |
| Exact sizes 5, 10, 15, 25, 30, 40, 60-90, 150, 200, 300, 500 KB, 1 MB, 2 MB, 20-50 KB range | SPEC | OPP-080 FEATURE-053 (10-40 KB and 1-2 MB first; rest gated) |
| Increase image size in KB | GAP | OPP-009 (Discovered) needs an owner decision on padding policy |
| Bulk image resizer | SPEC | OPP-006 |

## Resize and dimensions

| pi7 tool | Status | Where |
|---|---|---|
| Resize image pixel, cm, mm, inch | LIVE | / (units from OPP-018) |
| Resize 600x600, A4, signature 6x2 cm and 50x20 mm | SPEC | OPP-081 FEATURE-054 |
| Resize 2x2, 3x4, 4x6 inch, 35x45 mm, 3.5x4.5 cm | SPEC | OPP-008 passport maker (Approved) |
| PAN, SSC, UPSC, PSC photo sizes | DEFER | OPP-011, OPP-078 (need sourced specs) |
| Resize signature to a KB limit | LIVE | /resize-signature/ /resize-signature-to-10kb/ |
| Resize signature to 50x20 mm | SPEC | OPP-081 FEATURE-054 |
| Convert DPI, check DPI | SPEC | OPP-086 (DPI is read in /check-image-size/ and set via the resizer's print units; no standalone page) |
| Change aspect ratio | LIVE | /crop-shapes/ |
| Zoom out image (whole picture fits, border added) | LIVE | /crop-shapes/ aspect ratio with border |

## Passport and ID

| pi7 tool | Status | Where |
|---|---|---|
| Passport size photo maker, red and white background | SPEC | OPP-008 (Approved, FEATURE-017 area) |
| Add white background to photo | SPEC | OPP-031 background remover |

## Crop and shape

| pi7 tool | Status | Where |
|---|---|---|
| Crop image | LIVE | /crop-shapes/ |
| Circle, freehand, square crop, round corners | LIVE | /crop-shapes/ |
| Crop PNG | LIVE | /crop-shapes/ (PNG supported) |
| Image splitter, Instagram grid maker | SPEC | OPP-023 FEATURE-062 |
| Join images, collage | LIVE | /join-images/ |
| Merge photo and signature | LIVE | /merge-photo-and-signature/ |

## Edit and effects

| pi7 tool | Status | Where |
|---|---|---|
| Rotate, flip | LIVE | /rotate-image/ |
| Blur image, blur face, pixelate, censor | LIVE | /blur-pixelate-censor/ |
| Grayscale, black and white, pixel art, border, white border, add logo | LIVE | /photo-effects/ |
| Add name and date on photo | LIVE | /add-name-date-to-photo/ |
| Add text to image, watermark | SPEC | OPP-022 FEATURE-061 |
| Image contrast, motion blur, deep fry | SPEC | OPP-084 FEATURE-057 |
| Blur background | SPEC | OPP-031 (background tools) |
| Remove background | SPEC | OPP-031 FEATURE-019 |
| Remove text, logo, object | SPEC | OPP-050 FEATURE-035 |
| Beautify, blemish remover, retouch | SPEC | OPP-057 |
| Unblur, unblur face, super resolution, upscale, increase quality | SPEC | OPP-051 |
| AI face generator, SmallJPG and other external links | SKIP | no product link |
| AI photo enhancer (name) | SPEC | OPP-051 |
| Pi7 Collage sub-site | LIVE | /join-images/ |
| Meme maker (extra) | SPEC | OPP-067 FEATURE-070 |

## Convert formats

| pi7 tool | Status | Where |
|---|---|---|
| WebP to JPG, PNG to JPG | LIVE | /webp-to-jpg/ /png-to-jpg/ |
| AVIF to JPG, JFIF to JPG | LIVE | /avif-jfif-to-jpg/ |
| JPG to PNG, PNG to JPEG, WebP to PNG, JPEG to JPG, image to JPG or JPEG, image converter | SPEC | OPP-082 FEATURE-055 |
| HEIC to JPG | DEFER | OPP-002 (licence concern) |
| PNG to ICO, favicon generator | LIVE | /favicon-generator/ |
| SVG, TIFF, BMP conversions (extra) | SPEC | OPP-065 |
| Image to Word, Word to JPG | SPEC | OPP-049 FEATURE-034 |

## Image to PDF

| pi7 tool | Status | Where |
|---|---|---|
| Image to PDF, JPG to PDF | SPEC | OPP-013 FEATURE-058 |
| JPG to PDF under 50 KB to 2 MB | SPEC | OPP-036 |

## OCR

| pi7 tool | Status | Where |
|---|---|---|
| Image to text, JPG to text, PNG to text | SPEC | OPP-024 |

## Metadata and colour

| pi7 tool | Status | Where |
|---|---|---|
| Edit metadata, view metadata | SPEC | OPP-066 (viewer); editing not planned |
| Remove metadata | SPEC | OPP-021 FEATURE-060 |
| Colour code from image | LIVE | /colour-picker-from-image/ |

## Generators

| pi7 tool | Status | Where |
|---|---|---|
| Text to handwriting | LIVE | /text-to-handwriting/ |
| Signature maker | LIVE | /signature-maker/ |
| LaTeX to image | SPEC | OPP-083 FEATURE-056 |
| QR code (extra) | LIVE | /qr-code-generator/ |

## Social

| pi7 tool | Status | Where |
|---|---|---|
| Instagram sizes, YouTube thumbnail | LIVE | /instagram-image-resizer/ /youtube-thumbnail-resizer/ |
| YouTube banner, Instagram no-crop | LIVE | /youtube-thumbnail-resizer/ /instagram-image-resizer/ (presets yt-banner, ig-feed-nocrop) |
| WhatsApp DP | SPEC | OPP-087 (owner withheld it earlier: no official size; needs an owner decision) |

## Video and GIF

| pi7 tool | Status | Where |
|---|---|---|
| Photos to video, JPG to MP4, MP4 to JPG, slideshow | SPEC | OPP-052 |
| GIF maker, GIF compressor, text on GIF, video to GIF | SPEC | OPP-054 |
| Audio tool | SPEC | OPP-054 (audio trim OPP-033 not approved) |
| Invoice generator | SPEC | OPP-054 |

## PDF tools (pdf.pi7.org)

| pi7 tool | Status | Where |
|---|---|---|
| Compress PDF to 50, 100, 200, 500 KB, compress PDF | SPEC | OPP-003 plus guides /guides/ reduce-pdf-to-100kb 200kb |
| Increase PDF size | SPEC | OPP-037 |
| PDF to JPG | SPEC | OPP-020 |
| Merge PDF, split PDF | SPEC | OPP-019 FEATURE-059 |
| Multiple pages per sheet, Flipkart label cropper | SPEC | OPP-048 |
| PDF to Word, Word to PDF | SPEC | OPP-049 |
| PDF editor, sign, protect, unlock | SPEC | OPP-055 |

## Other

| pi7 tool | Status | Where |
|---|---|---|
| Language versions (id, es, ru) | DEFER | OPP-010 (OPP-076 Indonesian pack approved) |
