---
type: opportunity-registry
last_research: 2026-12-24
review_mode: independent
decision_count: 110
decision_head: 6385bbb1b541
---
# Opportunities

> Registry of every opportunity ever considered, so rejected or deferred ideas are not rediscovered.
> Status changes: use `pi.mjs transition` (agent steps) and `pi.mjs decide` (user decisions). Do not hand-edit Status of decided rows.

## Market Landscape

Last researched: 2026-12-23 (see "Refresh, 2026-12-23" below); the base tables date from 2026-11-17. Search scope and queries: four parallel web-research agents (direct/indirect competitors, open source, emerging/adjacent/monetisation, user pain points); roughly 40 web searches and 60 page or API fetches. Live SERP rankings, search volumes and third-party traffic estimates were not obtainable, so demand is largely unquantified. Reddit, Quora, VisaJourney and Stack Exchange could not be read. Product context: client-side only, ad revenue goal, no traffic yet (see PRODUCT.md).

### Direct competitors

| Name | Positioning | Audience | Pricing | Key strengths | Key weaknesses | Evidence |
|---|---|---|---|---|---|---|
| ResizePixel | Free "reduce image in KB" tool with presets 10-500 KB and custom sizes | Form applicants with KB limits | Free, ad-supported | Dedicated KB landing page with presets 10-500 KB | Page says to upload to its website, so likely server-side (vendor page, not tested); no signature crop seen | [E: fact; low; https://resizepixel.com/reduce-image-in-kb; 2026-11-17] |
| imresizer | Browser-based resizer with a 20 KB page, also passport/visa and social sizes | Form, ID, scholarship and visa applicants | Free, no account, no watermark, ads shown, 12-image batch | Accepts HEIC, batch of 12, separate increase-size tool | Claims client-side processing (vendor claim, not tested); one fixed-target page per KB value; no min-max range or signature cleanup seen | [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17] |
| imageonline.io Resize Signature | Signature resizer to exact pixels plus KB range | Exam, bank and government form applicants | No pricing or ads mentioned on page | Min-max KB, paper cleanup and trim, closest feature overlap with SizeTune; claims no upload (vendor claim) | Signature-only; pixel size fixed; pads to reach minimum KB | [E: fact; medium; https://imageonline.io/resize-signature/; 2026-11-17] |
| PassportPhotoSnap signature tool | Crop, resize to 140x60 and compress a signature to 10-20 KB with SSC/IBPS/PAN presets | Exam applicants and passport-photo users | Free, no account, donation link, app promoted | Canvas-based quality search per its page, exam presets, crop; claims client-side (vendor claim) | JPEG/PNG input only, narrow scope | [E: fact; medium; https://www.passportphotosnap.com/tools/signature-resize-20kb; 2026-11-17] |
| Zamzar resize-image-20kb | Large converter brand with per-KB landing pages (10, 20, 100 KB) | General users | Pricing not stated on page; links to signup | Strong brand and per-KB landing pages | Page implies upload to Zamzar; retention not stated; no signature features | [E: fact; medium; https://www.zamzar.com/tools/resize-image-20kb/; 2026-11-17] |

Additional client-side exact-KB tools exist and were not profiled, for example a WASM MozJPEG exact-KB tool described in a 2025 post [E: fact; low; https://dev.to/dhaval_sisodiya_ba4f090f4/compress-images-to-an-exact-kb-size-offline-with-react-wasm-mozjpeg-live-demo-4jba; 2026-11-17], so a client-side, no-upload claim is common rather than unique.

SERP note: result lists mixed big brands (Zamzar, Cloudinary, Fotor, signNow), mid-size single-purpose tools, exam-form resizers and many clone sites on free hosting (pages.dev, vercel.app, netlify.app). Ranking order was not verified. [E: inference; low; search:resize image to 20kb online; 2026-11-17] Not profiled: compressjpeg, picresize (certificate error), reduceimages, imageresizer.com.

### Indirect competitors

| Name | Positioning | Audience | Pricing | Key strengths | Key weaknesses | Evidence |
|---|---|---|---|---|---|---|
| iLoveIMG and TinyPNG | General image compressors, not KB-target focused | General users | iLoveIMG free with ads, premium 500 INR/month (TinyPNG limits not verified) | Brand, batch, trusted | Server-side (iLoveIMG); TinyPNG retention and limits unverified; exact-KB target not confirmed | [E: fact; medium; https://www.iloveimg.com/pricing; 2026-11-17] |
| Windows Photos, Paint, Mac Preview | Built-in OS resizers, manual loop | Desktop users | Free | No install, no upload | No quality slider; users describe repeated resize-and-check cycles | [E: fact; medium; https://techcommunity.microsoft.com/discussions/windows10space/how-can-i-compress-photo-file-size-to-50kb-in-windows-10/4528769/replies/4528773; 2026-11-17] |
| Android photo-to-KB apps (STCodesApp, Greh) | Mobile apps for photo and signature KB targets | Phone users applying to exams | Ads plus in-app purchase | Native, gallery access | Ads; install counts of 105.6K+ and about 1.2K are from app-listing aggregators | [E: fact; low; https://appgoblin.info/apps/com.stcodesapp.image_compressor; 2026-11-17] |
| Cloudinary and Fotor tool pages | Editors and API vendors with KB landing pages | Designers, developers | Not profiled | Brand, many features | Heavier than a single-purpose tool | [E: fact; low; https://cloudinary.com/tools/reduce-image-size-in-kb; 2026-11-17] |
| WhatsApp, screenshot tricks, form-site built-in tools | Same job by other means | Form applicants | Free | Convenient | No independent sources found | [E: unknown; low; search:how to reduce photo size to 50kb without software Paint WhatsApp screenshot trick mobile app; 2026-11-17] |

### Open-source alternatives

| Project | License | Last release / commit | Maintained? | Usable commercially? | Relevance | Evidence |
|---|---|---|---|---|---|---|
| Squoosh | Apache-2.0 | Push 2026-10-22, no GitHub releases | Yes | Apache-2.0 for the app; bundled codec licenses not checked | Competitor (client-side WASM codecs) and encoder reference | [E: fact; high; https://github.com/GoogleChromeLabs/squoosh; 2026-11-17] |
| compressorjs | MIT | v1.4.0 on 2026-10-01 | Yes | Yes | Enabler; canvas-based like SizeTune | [E: fact; high; https://github.com/fengyuanchen/compressorjs; 2026-11-17] |
| jSquash | Apache-2.0 (jpeg package) | Push 2026-01-05, last npm publish of the jpeg package 2025-05 | Moderate | Unverified: upstream codec licenses (MozJPEG, libwebp) not checked, needs legal review | Enabler; Squoosh codecs as npm modules with finer size control | [E: fact; high; https://github.com/jamsinclair/jSquash; 2026-11-17] |
| mupdf.js | AGPL-3.0, or commercial licence from Artifex per its README | npm mupdf 1.28.6, modified 2026-11-09 | Yes, actively released | Flag AGPL unless a paid commercial licence is bought; cost unknown; needs legal review | Enabler for PDF render and compress | [E: fact; high; https://github.com/ArtifexSoftware/mupdf.js; 2026-11-17] |
| BentoPDF | AGPL-3.0, dual with paid commercial license | Not dated | Unknown | Flag AGPL; docs reportedly offer a one-time commercial license; needs legal review | Competitor toolbox: client-side PDF tools, including a compress-PDF-to-200KB page that says files never leave the device; its licensing page lists a $79 one-time commercial licence | [E: inference; medium; https://bentopdf.com/docs/licensing.html; 2026-11-17] |

Enablers outside the five-row cap: pdf.js (Apache-2.0, active), mediabunny (MPL-2.0, active, WebCodecs), ffmpeg.wasm (wrapper MIT, core license and size unverified), heic2any (MIT, last npm publish 2023-03, last push 2024-04, bundled decoder licence unverified), heic-to (reportedly LGPL-3.0 and maintained; not verified by me), libheif-js (LGPL), tesseract.js (Apache-2.0), wasm-vips (MIT), pdf-lib (MIT, no recent release), @imgly/background-removal (AGPL). Self-hosted server projects (Stirling-PDF open-core, ConvertX AGPL) conflict with the no-backend constraint. The licences and activity in this paragraph come from the open-source research agent and a reviewer's registry check; they are low confidence and every one needs legal review before use. [E: inference; low; https://github.com/mozilla/pdf.js; 2026-11-17]

### Emerging products

| Name | Positioning | Audience | Pricing | Key strengths | Key weaknesses | Evidence |
|---|---|---|---|---|---|---|
| FastFileTool | Browser suite for PDF, video, image and audio convert/compress via FFmpeg WASM | General | Free, no watermark or sign-up | Broad suite, local processing claim | Tiny traction (7 Product Hunt points) | [E: fact; medium; https://www.producthunt.com/products/fastfiletool; 2026-11-17] |
| Indie "100+ client-side tools" suites | Many small in-browser tools built on WASM | General | Mostly free | Cheap to build at scale | Self-reported, near-identical, dates unverified | [E: fact; low; https://www.indiehackers.com/post/i-got-tired-of-uploading-my-files-to-random-free-online-tools-so-i-built-129-of-them-that-never-leave-your-browser-27e58dffcb; 2026-11-17] |
| On-device AI background removers | Transformers.js with WebGPU or WASM running RMBG, MODNet or BiRefNet locally | General | Free | Open models, no upload | Speed varies (about 2 to 12 s, self-reported); no dated 2026 launch found | [E: fact; low; search:browser background remover on-device WebGPU transformers.js free no upload launch 2026; 2026-11-17] |
| Exam-form KB resizer sites | Preset 20/50 KB photo and signature resizers, some client-side | Exam applicants | Free | Exam presets, SEO-targeted | Presets conflict between sites; no launch dates | [E: fact; low; search:resize image to 20kb 50kb online free exam form photo signature new tool launched 2026; 2026-11-17] |

The client-side privacy-first suite is a crowded indie pattern, and its privacy claims are mostly unverifiable. [E: inference; medium; search:new browser-based file tools privacy files never leave your device WebAssembly launch 2026; 2026-11-17]

### Adjacent products and markets

| Name | Positioning | Audience | Pricing | Key strengths | Key weaknesses | Evidence |
|---|---|---|---|---|---|---|
| Compress or split PDF to N KB (ilovepdf, smallpdf, Adobe online) | PDF suites with "compress PDF to 100KB" guide pages | Job, government and university portal applicants | Freemium; ilovepdf says an account unlocks larger files, batch and Premium (prices not verified) | Big brands; vendor claims 860M+ yearly visitors for ilovepdf | Server-side upload; deletion windows vendor-stated | [E: fact; medium; https://www.ilovepdf.com/blog/ilovepdf-15-years-anniversary-milestones; 2026-11-17] |
| HEIC to JPG converters | Single-purpose sites such as heictojpg.com | iPhone users | Not verified | Single-intent organic demand; stale Semrush snippet reports about 1.88M visits in May 2025 | Exposed to AI Overviews and OS-native conversion | [E: inference; low; search:HEIC to JPG converter traffic Similarweb heictojpg OR heic.online OR cloudconvert monthly visits; 2026-11-17] |
| Image format converters and PDF merge/split/image-to-PDF (freeconvert, cloudconvert, pdf2go, TinyWow) | Converter suites with long-tail pages | General | TinyWow ad-funded; others freemium, not verified | Mature, many pages | Mostly server-side | [E: fact; low; search:ilovepdf OR smallpdf OR freeconvert OR photoaid business model ads premium files uploaded servers deleted; 2026-11-17] |
| Compress PDF head term | Demand anchor | General | n/a | Volume unverified: an earlier cited figure came from a page that redirects to a third-party look-alike domain (ahrefstop.com) and has been withdrawn | Dominated by incumbents; client-side PDF compress-to-KB pages already exist (BentoPDF and several small sites) | [E: fact; medium; https://www.bentopdf.com/compress-pdf-to-200kb; 2026-11-17] |
| Background remover, passport/visa photo maker, video compress | On-device clones exist; PhotoAid and Canva are incumbents | General | Not verified | Feasible client-side with WebGPU and WASM | Model download size; competition | [E: hypothesis; low; search:browser background remover on-device WebGPU transformers.js free no upload launch 2026; 2026-11-17] |

### User pain points (recent, independent)

Coverage is thin. The Trustpilot 1-star samples (first 20 reviews per site) are negatively biased.
- Hosted KB tools that report success but return an unchanged or unsmaller file: 2 of 5 App Store reviews of one app (2024-2025) and about 3 to 4 of the first 20 iLoveIMG 1-star reviews (counts differ slightly between two readings; small sample). [E: fact; low; https://ca.trustpilot.com/review/www.iloveimg.com?stars=1; 2026-11-17]
- Free-tool limits and paywalls: about 5 to 6 of the first 20 iLoveIMG 1-star reviews cite daily limits, a batch limit of 3 or premium gating (small sample). [E: fact; low; https://ca.trustpilot.com/review/www.iloveimg.com?stars=1; 2026-11-17]
- "Free" PDF tools that bill unexpectedly: 15 of 20 Smallpdf and 13 of 20 iLovePDF 1-star reviews (2026). Not KB-specific. [E: fact; medium; https://www.trustpilot.com/review/smallpdf.com?stars=1; 2026-11-17]
- HEIC photos rejected by an unrelated upload site (iNaturalist) that says it accepts them: one thread, 8 replies, 2025-2026; not about size limits. [E: fact; low; https://forum.inaturalist.org/t/heic-files-not-being-permitted/68333; 2026-11-17]
- Privacy motive for local tools: stated by builders of client-side tools in Show HN posts (2025), not by end users. [E: fact; low; https://news.ycombinator.com/item?id=45157159; 2026-11-17]
- Blur at tiny KB targets: one App Store review plus the vendor reply. [E: fact; low; https://apps.apple.com/us/app/image-compressor-mb-to-kb/id6477852307; 2026-11-17]
- Not found in user speech: signature turning black at 20 KB in JPG tools, watermarks, minimum-KB requirements, PDF size limits for forms. Absence here is a research gap, not evidence of no need. [E: unknown; low; search:reddit image size reduce to 20 KB signature photo upload form rejected; 2026-11-17]

### Monetisation facts

- AdSense can limit serving on screens with no publisher content or low-value content. [E: fact; high; https://support.google.com/publisherpolicies/answer/11112688; 2026-11-17]
- Ads must not sit near buttons or download links that cause accidental clicks, so keep clear of upload and download controls. [E: fact; high; https://support.google.com/adsense/answer/1346295; 2026-11-17]
- A Google-certified CMP is required to serve personalised ads in the EEA, UK (from 2024-01-16) and Switzerland (from 2024-07-31). [E: fact; high; https://support.google.com/adsense/answer/13554020; 2026-11-17]
- A developer reports a 65-tool site rejected as low-value content with no feedback; a single anecdote that attributes it to site age and traffic. [E: inference; low; https://toolpod.dev/blog/adsense-rejection-low-value-content; 2026-11-17]
- Ahrefs estimates the top result's CTR fell about 58% when an AI Overview appears, on informational keywords, not tool queries. [E: fact; medium; https://ahrefs.com/blog/ai-overviews-reduce-clicks-update/; 2026-11-17]
- No public source found for utility-site RPM; treat as unknown, and geography drives it strongly. [E: unknown; low; search:AdSense RPM by niche utility tools sites average RPM published data; 2026-11-17]

### Changes since previous research

Widened pass (2026-11-17, `full auto widen override`): four more parallel research agents on new angles (new competitors by HTML inspection, new community and issue-tracker sources, ad-network, SEO-policy and tool-category facts, open-source licences and autocomplete demand proxies). Reddit, Quora, Stack Overflow, Play Store review text and Bing/Google Trends could not be read, so demand is still unmeasured.

**New competitors (all direct, India exam-focused clones are the closest).** None of the processing claims were network-tested; "client-side" below means the page says so. Ad-network names come from one agent's HTML inspection; the independent reviewer's page fetches strip scripts and could not confirm them (photoresizer.in showed only an ad-space placeholder), so treat every ad claim here as low confidence. examdetail.in (per-KB page, says no upload, about 1,400 words) is a further example of the per-KB pattern. [E: fact; medium; https://www.examdetail.in/tools/image-resizer/20kb; 2026-11-17]

| Name | What it is | Notable facts | Evidence |
|---|---|---|---|
| photoresizer.in | Exam photo and signature resizer | Says no upload; loads AdSense; about 3,270 words with FAQ and exam checklist; KB, dimension and percentage modes; batch; compliance check; Hindi; background removal | [E: fact; medium; https://photoresizer.in/; 2026-11-17] |
| docset.in | Per-exam resize pages inside a PDF and Aadhaar tool suite | One URL per exam; bilingual; says photos never uploaded; AdSense and DoubleClick | [E: fact; medium; https://docset.in/resize/ssc-cgl; 2026-11-17] |
| onlineresult.in | Exam photo resizer with SSC preset and signature background cleaner | Says processing stays in the browser; AdSense; preset URL parameter | [E: fact; medium; https://www.onlineresult.in/tools/exam-photo-resizer?preset=ssc; 2026-11-17] |
| mb2kb.com and examdetail.in | One landing page per KB value | Say no upload; AdSense; about 1,200 to 1,400 words with FAQ | [E: fact; medium; https://mb2kb.com/compress-image-to-20kb; 2026-11-17] |
| resizer.exammint.in | Signature resizer to 140x60 px | WebAssembly in-browser claim | [E: fact; medium; https://resizer.exammint.in/signature-resizer; 2026-11-17] |
| picresize.com | Older generic resizer | Server-side (form posts to its server); ad script from adapex.io | [E: fact; medium; https://picresize.com/; 2026-11-17] |
| compressjpeg.com | Generic quality-slider compressor | In-browser per its page; no KB target; batch of 20 | [E: fact; medium; https://compressjpeg.com/; 2026-11-17] |

Not profiled: reduceimages.com and pixelssize.com did not load; mergeimages.net returned 403. [E: unknown; high; https://reduceimages.com/; 2026-11-17]

**What this changes.** The "no upload" claim and per-KB or per-exam pages are common among small sites, not unique to SizeTune. [E: fact; high; https://photoresizer.in/; 2026-11-17] Exam presets, a compliance check, Hindi and batch exist on the strongest clone, which SizeTune lacks. Per-KB pages on competitors are longer (about 1,200 to 3,300 words) than the 300-word tripwire in OPP-001. [E: inference; medium; https://mb2kb.com/compress-image-to-20kb; 2026-11-17]

**Autocomplete demand proxies (weak, no volumes).** Google suggest orders image KB targets 20, 100, 50, 200, 30, 15, 40 KB and PDF targets 200, 100, 500, 50 KB; signature, SSC, UPSC, NEET, RRB, IBPS, PAN and GDS queries recur. [E: inference; low; search:suggestqueries.google.com resize image to ; 2026-11-17] Passport and visa queries are mostly dimensions (cm, pixels), not KB. [E: inference; low; search:suggestqueries.google.com visa photo size; 2026-11-17]

**Pain points (new sources, small samples).** One applicant's 24 KB JPG signature was rejected as invalid although the size was right, cause unknown. [E: fact; low; https://www.careers360.com/question-why-is-my-jee-form-saying-that-signature-jpg-is-not-valid-despite-correct-size-24kb-its-the-same-with-my-category-certificate-pdf-too-uploaded-size-286kb-but-my-photo-was-uploaded-successfully-kindly-answer-this-asap; 2026-11-17] browser-image-compression has an open issue about PNG output ignoring its size target (library issue, not an end-user complaint). [E: fact; medium; https://github.com/Donaldcwl/browser-image-compression/issues/176; 2026-11-17] A second open issue reports white borders when size and dimension caps combine. [E: fact; medium; https://www.github.com/Donaldcwl/browser-image-compression/issues/178; 2026-11-17] No first-hand complaint about a minimum-KB rejection or a PDF size limit was found. [E: unknown; low; search:photo size should be between kb file too small upload application form; 2026-11-17]

**Monetisation and SEO facts that answer earlier unknowns.**
- Ezoic asks for about 250,000 monthly users for sites added after 2026-02-19 (earlier publishers are grandfathered). [E: fact; high; https://support.ezoic.com/kb/article/getting-started-ezoics-requirements; 2026-11-17]
- Raptive's minimum is reported as 25,000 monthly pageviews, with a traffic-geography rule (at least 50% from US, CA, UK, AU or NZ at 25 to 99K pageviews); the reviewer could not load Raptive's pages, so this is low confidence. If it holds, geography matters for premium ad networks, though not for AdSense eligibility (inference). [E: fact; low; https://help.raptive.com/hc/en-us/articles/360032840891-Who-is-eligible-for-Raptive; 2026-11-17]
- AdSense's eligibility page, as fetched (truncated), shows no traffic minimum. [E: inference; medium; https://support.google.com/adsense/answer/9724; 2026-11-17]
- Google says it treats subdomains and subdirectories about the same but prefers keeping related content together (a 2018 hangout statement); its documentation lists trade-offs, not a ranking claim. [E: fact; medium; https://www.searchenginejournal.com/google-treats-subdomains-subdirectories-john-mueller-says/254687/; 2026-11-17]
- Google's spam policy names scaled content abuse and doorway pages; substantially similar pages are a doorway example. [E: fact; high; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17]
- RMBG-1.4 (background removal) is non-commercial licensed. [E: fact; high; https://huggingface.co/briaai/RMBG-1.4; 2026-11-17]
- Semrush estimates (low confidence, India-skewed): iLoveIMG about 40M monthly visits; iLovePDF about 303M. [E: inference; low; https://www.semrush.com/website/iloveimg.com/overview/; 2026-11-17]

**Licences checked (each from its own source; all need legal review before use).**
- heic-to is LGPL-3.0-or-later. [E: fact; high; https://github.com/hoppergee/heic-to/blob/main/LICENSE; 2026-11-17]
- libheif is LGPL; its sample apps and wrappers are MIT. [E: fact; high; https://github.com/strukturag/libheif/blob/master/COPYING; 2026-11-17]
- No permissive HEIC decoder turned up in npm and GitHub licence checks; this is an absence in one pass, not proof none exists. [E: inference; low; search:npm and GitHub licence checks of heic decoder packages; 2026-11-17]
- pdf-lib is MIT; its last release date (2021) is unconfirmed by the reviewer, who saw no release dates on GitHub. [E: inference; medium; https://github.com/Hopding/pdf-lib; 2026-11-17]
- pdf.js is Apache-2.0 and active (read and render only, it does not write PDFs). [E: fact; medium; https://github.com/mozilla/pdf.js; 2026-11-17]
- qpdf WASM wrappers are ISC or Apache-2.0 and restructure streams; corrected 2026-12-23: qpdf can also recompress images, including existing JPEGs when `--jpeg-quality` is used with `--optimize-images`. [E: fact; high; https://github.com/qpdf/qpdf/blob/main/manual/cli.rst; 2026-12-23]
- Ghostscript WASM builds are AGPL-3.0. [E: fact; high; https://github.com/alam00000/bentopdf-gs-wasm; 2026-11-17]
- (Superseded 2026-12-23: qpdf is a permissive candidate and PDFium is a candidate pending a licence check, see the refresh below.) No single permissive library recompresses images inside a PDF; a build from pdf-lib, qpdf-wasm and the existing canvas worker is plausible but unproven. [E: inference; medium; https://github.com/Hopding/pdf-lib; 2026-11-17]

**Widened pass tally.** About 13 candidates examined; 3 registered (OPP-011, OPP-012, OPP-013, all Low confidence after review); 1 merged (PDF to JPG into OPP-013); 5 dropped (background removal: no evidence of an audience need, extreme competition, and RMBG-1.4 is non-commercial (other models not checked); video compress: no evidence tying it to the audience; OCR and QR/text utilities: no evidence or product link; standalone HEIC page: already Deferred as OPP-002, licence finding is not new demand evidence); 4 existing items updated with evidence (OPP-005, OPP-010, plus flags on OPP-001 and OPP-004, which are approved and left unchanged).

### Feature research: seven owner-proposed tools (2026-11-17, `feature` command)

The owner asked about Bulk Image Compressor, Bulk Image Converter, Image Rotator, Passport Photo Maker, Image Format Checker, social thumbnail resizers and Favicon/App Icon generators. A request is not approval. Four parallel research agents covered them; Reddit, Trustpilot, Play Store and Product Hunt user voice could not be loaded, and no search volumes exist (Google/DuckDuckGo autocomplete gives ordering only). Mapping to the registry: Bulk Compressor merges into OPP-006, Bulk Converter into OPP-012, Passport Photo into OPP-008; Rotator, Format Checker, social resizers and Favicon/App Icon are new (OPP-014 to OPP-017).

- **Bulk compression.** Squoosh's multi-file request (#301) has 115 reactions and was closed in 2020, pointing users to the Squoosh CLI as the batch route. [E: fact; medium; https://github.com/GoogleChromeLabs/squoosh/issues/301; 2026-11-17] A later request (#1406) is open since 2024 with about 58 reactions and users built forks. [E: fact; medium; https://github.com/GoogleChromeLabs/squoosh/issues/1406; 2026-11-17] TinyPNG limits free use to 20 images of 5 MB each and keeps uploads up to 48 hours. [E: fact; medium; https://tinypng.com; 2026-11-17] BIRME claims in-browser bulk processing with ZIP. [E: fact; low; https://www.birme.net; 2026-11-17] Autocomplete suggests "bulk image compressor to 50kb/100kb/20kb". [E: inference; low; search:suggestqueries.google.com bulk image compressor; 2026-11-17] fflate (MIT) and JSZip (dual MIT/GPL) are usable client-side ZIP libraries. [E: fact; high; https://api.github.com/repos/101arrowz/fflate; 2026-11-17] Phone memory use for many large photos is an untested risk. [E: hypothesis; low; n/a; 2026-11-17]
- **Bulk conversion.** heic.online is server-side and accepts up to 100 files. [E: fact; medium; https://heic.online; 2026-11-17] CloudConvert's free plan is 10 credits a day. [E: fact; high; https://cloudconvert.com/pricing; 2026-11-17] Privacy as a differentiator comes from vendor pages only. [E: inference; low; https://heic.online; 2026-11-17] heic2any has an open crash report on a large HEIC. [E: fact; medium; https://github.com/alexcorvi/heic2any/issues/64; 2026-11-17] libheif is LGPL (HEIC stays Deferred as OPP-002). [E: inference; low; https://api.github.com/repos/strukturag/libheif; 2026-11-17]
- **Passport photo.** Competitors range from free server-side croppers (idphoto4you) to paid services with acceptance guarantees (Visafoto, which already offers a KB-size option). [E: fact; low; https://www.visafoto.com; 2026-11-17] One user reported a photo passing one government tool but failing another's upload. [E: fact; low; https://www.uniquephoto.com/community/qa/why-can-a-passport-style-photo-pass-the-state-department-photo-tool-but-still-be-rejected-by-uscis-upload; 2026-11-17] The real pain is acceptance, which a free tool cannot guarantee (inference). MediaPipe is Apache-2.0. [E: fact; medium; https://api.github.com/repos/google-ai-edge/mediapipe; 2026-11-17] @imgly/background-removal is AGPL-3.0 per the GitHub API (not fetched by the reviewer). [E: fact; medium; https://api.github.com/repos/imgly/background-removal-js; 2026-11-17] RMBG-1.4 is non-commercial licensed. [E: fact; high; https://huggingface.co/briaai/RMBG-1.4; 2026-11-17]
- **Rotator.** The head term is dominated by iLoveIMG, Img2go, Canva and Adobe Express (all free). [E: fact; medium; https://www.img2go.com/rotate-image; 2026-11-17] Browsers apply EXIF orientation by default. [E: fact; high; https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap; 2026-11-17] SizeTune's engine decodes with orientation applied. [E: fact; high; repo:src/lib/engine/env.ts; 2026-11-17] Canvas rotation is trivial but re-encodes JPEG; lossless rotation needs a WASM jpegtran build of unverified upkeep. [E: fact; low; https://socket.dev/npm/package/jpegtran-js; 2026-11-17] No applicant-specific complaint was found. [E: unknown; low; search:sideways photo upload form applicant; 2026-11-17]
- **Format checker.** Competitors are EXIF viewers (Metadata2go processes files on servers) and a few real-file-type checkers. [E: fact; medium; https://www.metadata2go.com; 2026-11-17] photoresizer.in links a "Photo Compliance Checker" beside its exam presets, though its page does not say it returns an explicit pass or fail. [E: fact; medium; https://photoresizer.in/; 2026-11-17] Renamed or mismatched files (WebP named .jpg) are rejected by upload systems in several support threads seen as search snippets only. [E: fact; low; search:photo upload rejected invalid file format jpg actually png webp heic; 2026-11-17] "is my image a real jpeg" shows thin autocomplete demand. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=is%20my%20image%20a%20real%20jpeg; 2026-11-17] exifr is MIT. [E: fact; high; https://github.com/MikeKovarik/exifr; 2026-11-17]
- **Social resizers.** Specs move: YouTube's help page lists a 50 MB thumbnail cap on desktop and 2 MB on mobile, while many blogs still say 2 MB. [E: fact; medium; https://support.google.com/youtube/answer/72431; 2026-11-17] Reel cover and LinkedIn banner sizes conflict across third-party guides, with no official page read. [E: unknown; low; search:Instagram reel cover size help center; 2026-11-17] Canva, Kapwing and Adobe Express offer free resizers, so price is no differentiator. [E: fact; low; https://www.kapwing.com/resize-image; 2026-11-17] The audience (creators) differs from SizeTune's form applicants. [E: inference; low; ref:competitor tags above; 2026-11-17] Google's spam policy lists doorway pages as abuse, so near-identical size pages are a risk. [E: fact; high; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17]
- **Favicon and app icons.** realfavicongenerator.net is the leader (Semrush estimate of 556,300 visits in September 2026, a competitor estimate, low confidence). [E: inference; low; https://de.semrush.com/website/realfavicongenerator.net/overview/; 2026-11-17] Apple's guidelines specify a 1024 px layout size for iOS, iPadOS and macOS and say the system scales to smaller sizes (tvOS and watchOS differ); that per-size sets are now legacy output is my inference. [E: inference; medium; https://developer.apple.com/design/human-interface-guidelines/app-icons.md; 2026-11-17] The page's change log shows two dated entries in 2026, including one on 2026-10-28. [E: fact; medium; https://developer.apple.com/design/human-interface-guidelines/app-icons.md; 2026-11-17] Free CLIs (Capacitor assets, pwa-asset-generator) serve developers. [E: fact; medium; https://github.com/ionic-team/capacitor-assets; 2026-11-17] Vendor sources claim developers block ads heavily; no developer RPM figure was found. [E: fact; low; https://carbonads.net/blog/developer-advertising-guide-2026; 2026-11-17]


### Portfolio pass: breadth of tools for aggregate traffic (2026-11-17, `full auto widen override`)

New owner direction in the command: do not judge ideas only by competition; the plan is to offer as many tools as possible, so that some rank in a cluttered market and total traffic grows. Four parallel research agents covered portfolio strategy, image and document tools, non-image tools, and client-side libraries with licences. All SERP reads were made with a US-only search tool and are inference at low confidence; autocomplete proves only that a query exists. No volume, Trends, Semrush or Similarweb figure was obtained for these candidates.

- **What the case studies say.** The 200-tool author reports that broad queries such as "image compressor" rank nowhere and that organic traffic was still early-stage after 8 months. [E: fact; low; https://dev.to/ezytoolz/i-built-200-free-online-tools-heres-everything-i-learned-in-8-months-4c4h; 2026-11-17] One 100-plus-tool site had zero Google clicks for 3 months until a canonical error, thin pages and weak trust signals were fixed. [E: fact; low; https://dev.to/tzhkai/i-spent-3-months-getting-zero-organic-traffic-then-one-fix-brought-40-users-in-24-hours-5a2; 2026-11-17] A claim that 2 or 3 tools take about 80% of traffic is repeated in blog posts but its Indie Hackers source could not be loaded. [E: hypothesis; low; search:indie hackers tool site traffic concentration; 2026-11-17] Breadth alone is therefore not a plan.
- **Where a new site gets impressions.** The same author says niche calculators were starting to get impressions. [E: fact; low; https://dev.to/ezytoolz/i-built-200-free-online-tools-heres-everything-i-learned-in-8-months-4c4h; 2026-11-17]
- **Backlinks are the bottleneck.** The same author reports a Domain Rating of 4.1 after 8 months and advises starting link building on day one. [E: fact; low; https://dev.to/ezytoolz/i-built-200-free-online-tools-heres-everything-i-learned-in-8-months-4c4h; 2026-11-17]
- **Policy limit on breadth.** Google defines doorway abuse and scaled content abuse around many substantially similar pages built to rank; the policy does not address how many distinct tools a site may have, so reading it as safe for distinct tools is my inference. [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17]
- **AdSense for tool sites.** One tool-site author's generic checklist (about 800 words per tool, trust pages, navigation, a sitemap) shows no outcomes, so it is not evidence of what reviewers accept. [E: hypothesis; low; https://neatforge.pages.dev/guides/adsense-rejection-reasons-tool-sites; 2026-11-17] A 65-tool site was rejected as low-value in one anecdote. [E: inference; low; https://toolpod.dev/blog/adsense-rejection-low-value-content; 2026-11-17]
- **Revenue.** Per-category RPM evidence is blog-level only and a tool-site datapoint (about 14 USD) rests on an Indie Hackers page that could not be loaded, whose title mentions a different figure. [E: unknown; low; search:AdSense RPM tool sites; 2026-11-17] Finance and health calculators are claimed to pay more by one blog, which gives no figure for text or utility tools. [E: fact; low; https://basicfreetools.pages.dev/adsense-revenue-estimator; 2026-11-17]
- **Ad-network geography (the cited article is dated 2025-10-20; rules change).** Raptive requires 25,000 monthly pageviews and, at 25K to 100K, at least 50% of traffic from the US, UK, Canada, Australia or New Zealand. [E: fact; medium; https://www.searchenginejournal.com/raptive-drops-traffic-requirement-by-75-to-25000-views/558780/; 2026-11-17] This repeats the A-001 conflict.
- **Open-source and platform facts.** tesseract.js is Apache-2.0 and active. [E: fact; high; https://api.github.com/repos/naptha/tesseract.js; 2026-11-17] The imgly background-removal library is AGPL. [E: fact; high; https://github.com/imgly/background-removal-js; 2026-11-17] BRIA RMBG-1.4 is non-commercial. [E: fact; high; https://huggingface.co/briaai/RMBG-1.4; 2026-11-17] The ffmpeg.wasm core follows FFmpeg's LGPL or GPL terms. [E: fact; high; https://ffmpegwasm.netlify.app/docs/faq; 2026-11-17] WebCodecs reaches 95.92% of users globally and is partial or missing on some mobile browsers. [E: fact; medium; https://caniuse.com/webcodecs; 2026-11-17]
- **Negative results.** No SERP-weakness study, keyword-difficulty cutoff, per-category RPM benchmark, bundle size for any library, or traffic figure for TinyWow or 123apps beyond estimates was found. [E: unknown; low; search:SERP weakness new domain tool keyword difficulty; 2026-11-17]

### Competitor catalogue: image.pi7.org (2026-11-18, owner-supplied link)

Read from the homepage text only (sitemap 404; no tool page opened; no traffic, ranking or revenue data). The homepage lists roughly 200 tool links across image, PDF, GIF, audio and invoice sub-sites. [E: fact; medium; https://image.pi7.org/; 2026-11-18]

- **How it is built.** About 25 separate "compress to N KB" pages (5 KB to 2 MB), a "JPG to PDF under N KB" page for each of about ten sizes, passport and official-size pages (SSC, PAN, UPSC, PSC), and per-unit resize pages. This is the same per-size pattern as FEATURE-001, so it also carries the doorway risk in A-002. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Processing.** The page says compressed images are deleted from its server after 30 minutes, so compression uploads files; it also says some tools run in the browser, without saying which. SizeTune's no-upload design is a real difference, unconfirmed for individual pi7 tools. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Money.** A paid plan (Rs 49 per month, Rs 299 per year) is sold as "no ads", which implies the free tier shows ads; ad scripts were not inspected. [E: fact; low; https://image.pi7.org/; 2026-11-18]
- **Tools it has that SizeTune has no registered idea for (related ones):** signature maker (typed or drawn), add name and date on photo, join images and merge photo with signature (the combiner dropped earlier), photo collage, JPG to PDF under a KB limit, increase PDF size (for minimum-KB forms), Word to PDF and Word to JPG, round corners, change aspect ratio, square and freehand crop, colour picker, text to handwriting, blur or pixelate face, remove text, logo or object (needs an AI model), AI enhance and upscale (model licences unverified).
- **Already registered here:** crop and circle crop and grayscale (OPP-022), image to text (OPP-024), PDF to JPG (OPP-020), PDF page tools (OPP-019), metadata (OPP-021), DPI and units (OPP-018), passport (OPP-008), background remover (OPP-031), favicon (OPP-017), grid splitter (OPP-023), converters (OPP-012), image to PDF (OPP-013), bulk (OPP-006).
- **Weak-link tools it has (skip under the relatedness lens):** GIF, audio, video slideshow, invoice, AI face generator.
- **Caution.** A competitor listing a tool shows the tool is buildable, not that people search for it. [E: inference; medium; https://image.pi7.org/; 2026-11-18]

**Full read of the pi7 network (2026-11-18, three fetch agents; page text only, no traffic or ranking data).**

- **Scale.** The English sitemap lists about 188 URLs, all flat tool pages with no blog or guides section, dated 2022-07-22 to 2026-10-26; Indonesian, Spanish and Russian sitemaps add about 49 translated pages. [E: fact; medium; https://image.pi7.org/static/sitemap.xml; 2026-11-18] The tool list shows 47 catalogue tools plus about 26 menu tools. [E: fact; medium; https://image.pi7.org/image-tool-list; 2026-11-18] pdf.pi7.org has about 100 PDF tools, audio.pi7.org about 30 and gif.pi7.org about 20. [E: fact; medium; https://pdf.pi7.org/; 2026-11-18]
- **Per-size pattern.** About 25 compress-to-N-KB pages (5 KB to 2 MB, plus range pages), about ten JPG-to-PDF-under-N-KB pages, about 25 pixel, cm and inch size pages, and about eight exam pages (SSC, PAN, UPSC, PSC, TNPSC photo and signature, NEET, GATE). No Aadhaar page was seen. [E: fact; medium; https://image.pi7.org/static/sitemap.xml; 2026-11-18] The sample compress page has 350 to 400 words and 3 steps, no FAQ; the JPG-to-PDF page has about 650 words and 3 FAQs; the signature maker has about 1,000 words and 3 FAQs. Content depth is therefore well below the 1,200 to 3,300 words seen on other competitors, which bears on the A-002 word floor. [E: fact; low; https://image.pi7.org/compress-image-to-50kb; 2026-11-18]
- **Processing is mixed and its claims conflict.** Signature maker, merge photo and signature, image to text (about 4 MB OCR engine download), and JPG to PDF say they run in the browser; compress and the AI enhancer upload to a server (25 MB cap, deleted after 20 or 30 minutes); the bulk resizer, collage and GIF sites say nothing is uploaded. Every page footer still says files are removed from a server after 30 minutes, and the privacy page says 20 to 25. [E: fact; medium; https://image.pi7.org/policy; 2026-11-18] A verified no-upload claim is a real edge for SizeTune.
- **Money.** Free users see ads and a 5 to 7 second wait on compressor results; Pi7+ (Rs 49 per month, Rs 299 per year, UPI Autopay or card) removes ads and waiting and covers only image and PDF sites. [E: fact; medium; https://pro.pi7.org/plus; 2026-11-18] The policy names Google DoubleClick DART cookies and still contains a template placeholder. [E: fact; medium; https://image.pi7.org/policy; 2026-11-18] The terms limit use to personal, non-commercial and cap liability at 50 USD. [E: fact; medium; https://image.pi7.org/terms; 2026-11-18] SizeTune has no accounts or backend, so a paid tier is not a fit without new infrastructure. [E: fact; low; repo:.product/PRODUCT.md; 2026-11-18]
- **Structure.** The collage, bulk resizer, GIF and audio sites link back to image.pi7.org, a cross-site linking pattern; the invoice and SmallJPG sites do not link back. [E: fact; medium; https://collage.pi7.org/; 2026-11-18]
- **Regional language and exam tilt.** Hindi, Marathi and Tamil signature makers exist as separate pages; autocomplete returns suggestions for "hindi signature maker" and "tamil signature generator". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=hindi+signature+maker; 2026-11-18]
- **More tools seen that map to existing specs** (no new opportunity needed, listed in A-022): colour palette from image, mirror, invert and black-to-white (effects), increase or reduce image resolution, increase size in MB, increase image DPI, Facebook profile and 512 by 512 sizes, passport photos by country and background colour, GIF compression for Discord, audio cutter, merge and converter.
- **Not matched by any registered idea (registered now as Discovered):** PDF protect, unlock, redact and sign (OPP-055), Indian-language signature fonts (OPP-056), skin, wrinkle and blemish retouching (OPP-057).

### Relatedness lens (2026-11-18, `full auto widen override`, added constraint: "the tool should be related to our other tools")

New owner constraint: every tool should relate to the existing tools. No new research was run for this lens; it re-sorts the registry by how closely each idea shares the user task (preparing a photo, signature or document for a form upload), the engine (browser-side image or file processing) and the audience (people filling in exam or job forms). The grouping is my reading of the registry text, not measured user behaviour. [E: inference; low; repo:.product/opportunities.md; 2026-11-18]

- **Core (same user task: get an image into upload limits):** OPP-001, 006, 008, 012, 014, 015, 016, 017, 018, 021, 022, 023, 031.
- **Adjacent (same upload flow, different file type: documents):** OPP-003, 013, 019, 020, 024.
- **Weak link (shares only the site, or only the audience):** OPP-027 date and time, OPP-028 text tools, OPP-030 QR, OPP-029 developer converters, OPP-032 small generators, OPP-033 audio and video. OPP-025 and OPP-026 (calculators, deferred) are the same: audience overlap at most.
- **Effect:** no status, score or decision was changed. OPP-027, 028 and 030 are Ready for Implementation but weakly related; whether they stay is the owner's call (A-019).
- **Not registered:** further core and adjacent candidates (for example a photo plus signature sheet for one upload, scanned-document cleanup, image DPI changer) have no evidence yet; the photo-and-signature combiner was dropped earlier for no demand evidence. [E: unknown; low; search:none run this pass; 2026-11-18]

### Traffic-tools pass (2026-11-29, `full` with owner direction: "include as much tool as possible", research every utility tool that can generate traffic)

Five parallel research agents (general-purpose agents following the researcher roles): multi-tool site catalogues, search-demand evidence, media and file tools with library licences, calculators, text, developer and generator tools, and non-keyword traffic levers. All demand evidence is Google autocomplete (proves a query exists, not its volume), page text and self-reported figures. No Search Console, Semrush or Ahrefs keyword volume was obtained for any new candidate. [E: unknown; low; search:autocomplete and public pages only; 2026-11-29] Approved PRODUCT.md was not changed; this pass fits the owner direction already recorded (many tools on one domain).

- **What the big multi-tool sites list most.** Across 19 sites read from homepages and navigation, PDF and format-conversion tools appear most often (PDF to Word on 8 sites; merge, compress, JPG to PDF, Word to PDF and PDF to JPG on 7 each; remove background on 8). [E: fact; low; https://tinywow.com/; 2026-11-29] Similarweb estimates for the last three months: iLovePDF 285M visits, Smallpdf 44M, Calculator.net 40M, iLoveIMG 32M, Omni 8.8M. [E: inference; low; https://www.similarweb.com/website/ilovepdf.com/; 2026-11-29] Estimates only; PDF traffic is about nine times image traffic here (285M against 32M), my division of two estimates.
- **Calculators scale on static sites.** Omni claims 3,938 calculators (maths 687, finance 618, physics 546, health 440, conversion 330, everyday 295) and Calculator.net groups financial, fitness, maths and other. [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29] That a static client-side site can host hundreds of them is my inference. [E: inference; low; ref:calculator sites above; 2026-11-29]
- **Winnable versus head terms.** Ahrefs says high-volume head terms are owned by big brands (mortgage calculator KD 81, calorie calculator KD 86, PDF to Word KD 81), so a new site probably will not rank for them soon while narrow terms are winnable (YAML to JSON KD 1, PSD to PNG KD 4); it also says AI Overviews are less able to replace a working tool. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] This is Ahrefs' own marketing article.
- **Small-site case studies.** One writer shipped 11 PDF and image tools in 4 weeks and reported 841 visits, $0 revenue, and no ranking for pages without guide and FAQ text; internal links between tools were the fastest SEO win. [E: fact; low; https://dev.to/eduard_albu/building-boring-tools-that-rank-4-weeks-11-tools-and-a-plot-twist-with-chatgpt-304; 2026-11-29] An Indie Hackers post about 40 tools could not be read (403). [E: unknown; low; https://www.indiehackers.com/post/i-built-40-free-browser-tools-in-3-months-heres-what-seo-actually-looks-like-from-zero-r36Q6If3eDkyVGiDZbxq; 2026-11-29] This repeats the A-012 caution: breadth alone does not bring traffic.
- **Size-target pages are a proven template elsewhere.** SmallSEOTools runs "compress image to 50KB/20KB" and "compress PDF to 100KB/200KB/500KB/2MB" pages. [E: fact; medium; https://smallseotools.com/; 2026-11-29] The doorway risk in A-002 still applies.
- **Possible new evidence for deferred OPP-002 (HEIC).** Semrush estimates TinyWow ranks 7th for "heic to png" (about 49.5K searches a month, estimate). [E: inference; low; https://www.semrush.com/website/tinywow.com/overview/; 2026-11-29] OPP-002 stays Deferred until you decide; the licence concern (A-005) is unchanged.
- **Language and region.** Spanish, Portuguese, Indonesian and Arabic autocomplete the same KB and size tools SizeTune has (for example [E: fact; medium; https://suggestqueries.google.com/complete/search?client=firefox&hl=es&q=reducir+tama%C3%B1o+de+foto; 2026-11-29] and [E: fact; medium; https://suggestqueries.google.com/complete/search?client=firefox&hl=id&q=kompres+foto+1+mb; 2026-11-29]). Hindi-script prefixes return mostly romanised Hinglish, so English-script Hinglish phrasing is the lever, not Devanagari translation (one prefix tested). [E: fact; medium; https://suggestqueries.google.com/complete/search?client=firefox&hl=hi&q=फोटो+साइज़+कम+करें; 2026-11-29] One operator reports Indian visitors about 12 times as likely to finish a task as US visitors (self-reported). [E: fact; low; https://freetoolonline.com/guides/en/what-we-learned-running-free-in-browser-image-tools-for-100k-monthly-users.html; 2026-11-29]
- **Library licences relevant to the new candidates.** Permissive: imagetracerjs is Unlicense [E: fact; high; https://registry.npmjs.org/imagetracerjs/latest; 2026-11-29]; exifr is MIT [E: fact; high; https://registry.npmjs.org/exifr/latest; 2026-11-29]; papaparse is MIT [E: fact; high; https://registry.npmjs.org/papaparse/latest; 2026-11-29]; fflate is MIT [E: fact; high; https://registry.npmjs.org/fflate/latest; 2026-11-29]; pdfjs-dist is Apache-2.0 [E: fact; high; https://registry.npmjs.org/pdfjs-dist/latest; 2026-11-29]. Avoid: the potrace package is GPL-2.0 [E: fact; high; https://registry.npmjs.org/potrace/latest; 2026-11-29]; lamejs is LGPL-3.0 [E: fact; high; https://registry.npmjs.org/lamejs/latest; 2026-11-29]; jszip is MIT or GPL-3.0, elect MIT [E: fact; high; https://registry.npmjs.org/jszip/latest; 2026-11-29]. The ffmpeg core being GPL is from the research agent and is unchecked here. [E: assumption; low; search:ffmpeg core licence; 2026-11-29] pdf-lib is MIT, and I read its last release 1.17.1 as a sign it is unmaintained. [E: inference; medium; https://registry.npmjs.org/pdf-lib/latest; 2026-11-29] Transitive licences were not checked Licences are from package metadata, not a legal review (A-005, A-015).
- **Non-code levers (owner actions; nothing was signed up for or submitted).** Show HN needs an easy-to-try product with no signup. [E: fact; high; https://news.ycombinator.com/showhn.html; 2026-11-29] SaaSHub accepts released English-language products with no free subdomains and is editor-approved. [E: fact; high; https://www.saashub.com/services/submit; 2026-11-29] Startup Stash has a free review that takes weeks and paid tiers of $299 and $599 (do not pay). [E: fact; high; https://startupstash.com/add-listing/; 2026-11-29] Uneed's page mentions a backlink and says a free launch needs enough launch-day upvotes (dofollow not stated). [E: fact; medium; https://www.uneed.best/submit-a-tool; 2026-11-29] Product Hunt needs a personal account. [E: fact; medium; https://help.producthunt.com/en/articles/479557-how-to-post-a-product; 2026-11-29] AlternativeTo and Reddit rules could not be read. [E: unknown; high; search:alternativeto faq, reddit rules; 2026-11-29] A browser extension is a separate package: Edge has no registration fee; Chrome and Mozilla require a narrow single purpose and reviewable code, and Chrome bans near-identical template extensions. [E: fact; high; https://developer.chrome.com/docs/webstore/program-policies/policies; 2026-11-29] No traffic evidence exists for extensions or a PWA; both are listed as options, not registered. [E: unknown; high; search:extension and PWA traffic case study; 2026-11-29]
- **Widened pass count.** About 130 distinct candidate tools and levers were examined across the five agents; 20 were admitted (OPP-058 to OPP-077); the rest were merged into existing opportunities or dropped.
- **Dropped, with reasons.** Password generator, regex tester, JWT decoder, cron generator (entrenched incumbents: LastPass, regex101, jwt.io, crontab.guru). Random number, dice and coin flip (Google answers in the result; wheel spinner stays under OPP-032). Currency converter (needs a live rate API). Grammar, paraphrase, plagiarism and AI detectors, text-to-image, AI cartoon (need a server or a model). Video, Instagram and social downloaders (need a server and break platform terms). Speech to text (browser engines send audio to a vendor, breaking the no-upload claim). Ebook converters, PDF to Excel or PowerPoint, Word to PDF beyond OPP-049 (no usable client engine). Logo, resume, flyer and business-card makers (template-heavy, Canva dominates). Browser mini-games (off topic). Pregnancy "boy or girl" predictors (pseudo-science). Photo frame (wrong intent). Video compress, trim, merge, speed and GIF work (already OPP-033, OPP-054; Mediabunny or ffmpeg.wasm licence review pending in A-015). Bulk and reflective items already in the registry (QR OPP-030, favicon OPP-017, colour OPP-044, OCR OPP-024, signature OPP-035).
- **Acceptance gate for every tool opportunity here.** One distinct workbench per opportunity; no per-keyword, per-unit-pair, per-country or per-style pages; each page needs its own guide and FAQ text and must pass the near-duplicate gates; a username or bio mode must not become templated pages. Google's doorway and scaled-content policy names substantially similar pages. [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29]
- **Competitors not previously named.** The reviewer found browser-side tool sites the pass missed: getlocaltools.com (claims over 1,500 client-side tools), TinyTool, ToolCrate and ImagePDF.Tools; they weaken any claim that browser-only is a unique edge for the text, data and format workbenches. [E: fact; low; search:free browser-based tools site client-side no upload; 2026-11-29]
- **Still unknown.** Search volumes and SERP strength for every new candidate; real ad revenue for tool sites; zero-click rates for timers, unit conversions and dice; Hashnode and GitHub awesome-list rules; incumbent upload behaviour beyond iLovePDF, Ezgif and Vectorizer.AI. [E: unknown; low; search:see agent search logs; 2026-11-29]

### Widened pass, 2026-12-07 (full auto widen override)

Scope: four parallel web-research agents on new angles (SERPs for the queries Search Console shows the site already gets impressions for, ad-network and AdSense facts, distribution and link channels, browser and open-source technology), plus the owner's Search Console export of 2026-12-06 (10 clicks, 2,678 impressions in 90 days; 8 of 10 clicks are brand searches). Reddit, Quora, Telegram, app stores and changelogs were not reachable or not searched; Chrome privacy trends, ImageEncoder status, OffscreenCanvas and File System Access support were not researched. All figures below are web claims by sub-agents, not network-tested.

- **SERPs for demand queries.** YouTube thumbnail resizer: Buffer (nothing uploaded, 5 images then a free account, 1280x720 only) and vidIQ (1280x720, under 2 MB, sign-up calls to action) rank; both quote sizes that differ from YouTube Help today (3840x2160, 50 MB). Photo pixel checker: imageonline.io (megapixels, FAQ, no pass or fail) and Cloudinary (DPI, API sign-up); none checks a file against a form's limits. Signature 10 and 20 KB: a vendor listicle pushing a paid desktop app and airSlate pages; weak SERP. Favicon sizes: favicon.io guide with sizes table, FAQ and snippets (it gives 180x180); one other guide (IONOS) says 167x167, not re-checked. [E: fact; medium; https://buffer.com/free-tools/image-resizer/youtube; 2026-12-07] [E: fact; medium; https://vidiq.com/youtube-thumbnail-resizer/; 2026-12-07] [E: fact; medium; https://imageonline.io/image-megapixel-checker/; 2026-12-07] [E: fact; high; https://videoconverter.wondershare.com/pictures/10kb-20kb-signature-resizer.html; 2026-12-07] [E: fact; high; https://favicon.io/favicon-sizes/; 2026-12-07]
- **Ads.** AdSense lists no traffic minimum on the page read (the page may have been truncated); the warning about thin, template-like pages comes from Google's insufficient-content post (published 2017). [E: fact; low; https://blog.google/products/adsense/how-to-address-insufficient-content/; 2026-12-07] Raptive wants 25,000 monthly pageviews, with 50 percent of traffic from the US, UK, CA, AU and NZ at 25,000 to 99,999 views (40 percent from 100,000); Mediavine and Ezoic figures conflict across sources. At roughly 1,000 to 3,000 pageviews a month, an assumed $2 to $8 page RPM implies about $2 to $25 a month (inference, low). A Google-certified consent management platform integrated with the IAB TCF is required for personalised ads in the EEA and UK (Switzerland per a secondary Google page, not re-checked). [E: fact; medium; https://support.google.com/adsense/answer/9724; 2026-12-07] [E: fact; medium; https://www.searchenginejournal.com/raptive-drops-traffic-requirement-by-75-to-25000-views/558780/; 2025-10-20] [E: fact; high; https://support.google.com/adsense/answer/13554116; 2026-12-07]
- **Distribution.** Many existing exam resizers already claim browser-side processing, so "no upload" alone does not differentiate. Ahrefs recommends pitching a tool to resource pages that already discuss the problem it solves. [E: fact; medium; https://ahrefs.com/blog/link-building-with-tools/; 2026-12-07] Vendor-reported reply rates from other niches range from 3 percent to 41 percent; none is for exam-photo pages. [E: fact; low; https://ahrefs.com/ja/blog/email-outreach/; 2026-12-07] Directory follow status is disputed between sources. [E: fact; low; https://ideaproof.io/launch-directories/alternativeto; 2026-12-07]
- **Technology.** jSquash (Apache-2.0, last push 2026-01-05), pdf.js (Apache-2.0, release 2026-11-01) and MediaPipe (Apache-2.0) are permissive; MuPDF is AGPL; libheif is LGPL-3 (inference); pdf-lib is unmaintained since 2024-07. JPEG XL decode is shipping or flagged in the three engines (caniuse, versions above current stable may be projections). [E: fact; high; https://github.com/jamsinclair/jSquash; 2026-12-07] [E: fact; high; https://mupdf.readthedocs.io/en/1.27.0/license.html; 2026-12-07] [E: fact; medium; https://caniuse.com/jpegxl; 2026-12-07]

Widened pass: 12 candidates considered, 2 admitted (OPP-078, OPP-079), 10 dropped or merged. Dropped or merged: JPEG XL input (no user-problem evidence); bulk outreach and community answers (owner actions, not a product feature; see attention items); checker preset chips (merged into deferred OPP-011, new evidence: no competitor checker gives a pass or fail against a form's limits); favicon sizes table and LinkedIn or Instagram tables (merged into OPP-075 query-led edits); PDF to exact KB with pdf.js (evidence added to Ready OPP-003: pdf.js and permissive path viable, MuPDF avoided); MediaPipe passport crop (evidence added to approved OPP-008: face detection has a permissive option, background replacement stays an open decision); HEIC (stays Deferred; the licence concern is a risk note, demand was not re-examined); embeddable widget (already OPP-077); Product Hunt (rules ban upvote requests; a cheap owner action, listed in the attention queue instead of the registry); awesome-lists (many require open-source projects).

### Refresh, 2026-12-23 (`research`: first-party query data, indexing, competitor and open-source changes)

Scope: four parallel research agents: pages surfacing for the queries Search Console already shows, Reddit pain points, indexing and authority for new sites, and competitor and open-source changes since 2026-12-07. The orchestrator re-read twelve of the sources; an independent reviewer then checked this section (review round 11). Search results came from a US-only search tool, so result order is not Google ranking. Processing claims were not network-tested. Reddit could not be read (archive outage), so user voice is still the largest gap.

**Where the site stands.** 90 days to 2026-12-17: 21 clicks (18 from brand searches), 4,625 impressions, average position 13.8; 15 of 50 inspected URLs indexed, 26 unknown to Google, 8 discovered but not indexed, 1 crawled but not indexed. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-23] Most of the 26 shipped on 2026-12-18, one day before the audit [E: fact; high; https://github.com/sourav-ojha/sizetune/pull/89; 2026-12-23], so their status says nothing yet about quality.

**Queries already earning impressions (90 days), and what the surfaced pages offer.** The outlook column is inference. Positions are per query where the run gives them; "page best" is the best position of any query on that page, so the named query may rank lower. Impressions and positions come from the audit run. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-23]

| Query group (impressions) | Our page, average position | What the surfaced pages have | Outlook | Evidence |
|---|---|---|---|---|
| photo pixel checker (14), check photo resolution (5) | `/check-image-size/`, 13.3 and 20.4 | DPI, EXIF, print sizes in cm and inches, batch check with export, FAQ; small sites surface | Plausible; small volume | [E: fact; high; https://imagedimensionchecker.pages.dev/; 2026-12-23] |
| signature size reducer 20 kb (5), signature converter (4) | `/resize-signature/`, 8.4; `/signature-maker/`, 15.8 | KB range, pixel presets, paper cleanup, per-exam content | Best chance; many small rivals, tiny volume | [E: fact; high; https://resizer.exammint.in/signature-resizer/; 2026-12-23] |
| youtube thumbnail resizer (42) | `/youtube-thumbnail-resizer/`, 34.1 | 1280x720 and 4K, fit modes, batch of 12; one page previews small sizes | Hard from this position | [E: fact; high; https://imresizer.com/resize-image-for-youtube-thumbnail; 2026-12-23] |
| resize photo or image for instagram (73 across three wordings) | `/instagram-image-resizer/`, page best 12 | Named presets, crop or pad, batch, HEIC; Adobe and Picsart surface | Hard; "without cropping" is the narrower angle | [E: fact; high; https://imresizer.com/resize-image-for-instagram; 2026-12-23] |
| resize photo for linkedin (36) | `/linkedin-image-resizer/`, page best 29 | Separate profile and banner presets with adjustable crop | Unlikely soon | [E: fact; high; https://socialbee.com/free-tools/linkedin-image-resizer/; 2026-12-23] |
| favicon size, dimensions, ico size (84 across three wordings) | `/guides/icon-sizes-and-sources/`, page best 23 | Size-by-use table and HTML snippet; IONOS, Mailchimp, favicon.io | Unlikely for the head term | [E: fact; high; https://www.ionos.com/digitalguide/websites/web-design/favicon-size-and-dimensions/; 2026-12-23] |

**Indexing: more pages are unlikely to be the fix.**
- John Mueller (reported 2026-11-11) said a large share of discovered or crawled but unindexed pages is usually a sign that Google's quality systems are unconvinced about the site, and that making the site smaller does not significantly raise its quality either. [E: fact; medium; https://www.seroundtable.com/google-crawled-discovered-currently-not-indexed-42507.html; 2026-12-23]
- Google's guide says a high quantity of pages does not make a website higher quality or more relevant. [E: fact; high; https://developers.google.com/search/docs/fundamentals/ai-optimization-guide; 2026-12-23]
- Google's FAQ gives being too new as the most common reason a site is not indexed. [E: fact; high; https://developers.google.com/search/help/crawling-index-faq; 2026-12-23]
- No Google statement on a safe publishing speed was found. [E: unknown; low; search:Google guidance on publishing many pages quickly on a new site]
- Two core updates (10 to 24 November, and one completed 18 December) and two spam updates (24 September to 8 October, 8 to 9 December) overlapped the measurement window, and another core update is announced for January 2027. [E: fact; high; https://status.search.google.com/incidents.json; 2026-12-23] Position trends are therefore a weak baseline for now. [E: inference; medium; https://status.search.google.com/incidents.json; 2026-12-23]
- Two self-reported new-site logs, neither isolating a cause: a 106-tool site reported 69% of its English pages (186 of 342 URLs overall) indexed two weeks after launch, after indexing requests made by hand and then by an automated browser job, which is not a method to copy. [E: fact; low; https://dev.to/ajiezai/from-0-to-69-indexed-in-14-days-a-new-domains-cold-start-log-2ih7; 2026-12-23] A file-tool site moved from generic resize pages (positions 80 to 87) to niche format problems and reached 21 page-one queries, but only 2 clicks. [E: fact; low; https://dev.to/ritusmoikaushik/11-weeks-of-search-console-data-from-a-new-site-including-the-part-that-failed-10ig; 2026-12-23]

**AI answers.** Google's AI Mode can build an interactive loan calculator inside the answer. [E: fact; high; https://blog.google/products-and-platforms/products/search/gemini-3-search-ai-mode/; 2026-12-23] Calculators therefore look more exposed than tools that process a user's own file to an exact limit, which bears on OPP-025, OPP-026 and OPP-074. [E: inference; low; https://blog.google/products-and-platforms/products/search/gemini-3-search-ai-mode/; 2026-12-23]

**Links.** One developer reported about 200 directory submissions across three products, giving about 30 live listings and 8 confirmed followed links, with no traffic effect reported. [E: fact; low; https://jqzdev.com/blog/free-backlink-directories-indie-launch; 2026-12-23] No dated evidence was found that embed widgets earn links for a small tool site, which bears on OPP-077. [E: unknown; low; search:embed widget backlinks small tool site case study]

**Competitor changes.**
- photoresizer.in's privacy policy (effective 2026-12-15) now says some tools send images to a server engine and hold them in memory. [E: fact; high; https://photoresizer.in/privacy-policy; 2026-12-23] SizeTune's no-upload design is a clearer difference against its closest rival than before. [E: inference; medium; https://photoresizer.in/privacy-policy; 2026-12-23]
- photoresizer.in still offers exam presets, HEIC, Hindi, background removal and a print sheet, which SizeTune lacks. [E: fact; medium; https://photoresizer.in/; 2026-12-23]
- docset.in lists compress-PDF-to-exact-KB and per-exam pages, and claims no uploads. [E: fact; medium; https://docset.in/; 2026-12-23]
- imresizer now mentions an optional paid ad-free plan; its price was not found. [E: fact; medium; https://imresizer.com/; 2026-12-23]
- image.pi7.org's paid plan is unchanged at Rs 49 a month or Rs 299 a year. [E: fact; medium; https://pro.pi7.org/plus; 2026-12-23]

**New entrants (dates are launch-post dates).**

| Name | What it is | Evidence |
|---|---|---|
| Compress Image Hub (Show HN 2026-12-14) | In-browser exact-KB compressor, HEIC to JPG, translated into many languages, exam presets | [E: fact; medium; https://compressimagehub.com/; 2026-12-23] |
| OfflaneAI (Show HN 2026-12-04) | About 50 in-browser AI tools, including passport photo and background removal | [E: fact; medium; https://offlaneai.com/; 2026-12-23] |
| Balgyeon PDF (Show HN 2026-12-21) | Korean and English PDF compressor: lossless, or turns pages into images | [E: fact; medium; https://pdf.balgyeon.kr/; 2026-12-23] |
| FileCompressor.dev (post dated 2026-11-30) | In-browser compressor with a PDF target-size search | [E: fact; low; https://dev.to/_9f58d702d6d94745c2c6f0/building-a-zero-upload-file-compressor-in-webassembly-mozjpeg-oxipng-pdf-target-size-search--1p06; 2026-12-23] |

**Open source: PDF compression (OPP-003, FEATURE-003).**
- `@embedpdf/pdfium` 2.15.1 is MIT and exposes calls to read an image, load a replacement JPEG and save the PDF, so shrinking images with the existing canvas encoder looks possible without an AGPL library. Untested; the package is about 7.5 MB unpacked, and PDFium's own licence still needs checking. [E: inference; medium; https://unpkg.com/@embedpdf/pdfium@2.15.1/dist/vendor/functions.d.ts; 2026-12-23]
- qpdf is a second candidate: with `--optimize-images` and `--jpeg-quality` it recompresses images, including ones already stored as JPEG, with possible extra quality loss. [E: fact; high; https://github.com/qpdf/qpdf/blob/main/manual/cli.rst; 2026-12-23] The documented options do not shrink pixel dimensions, so a KB target may still be missed. [E: inference; medium; https://github.com/qpdf/qpdf/blob/main/manual/cli.rst; 2026-12-23] A WASM build is maintained (`@neslinesli93/qpdf-wasm` 0.3.1, ISC, 2026-11-03). [E: fact; high; https://registry.npmjs.org/@neslinesli93/qpdf-wasm; 2026-12-23] `--jpeg-quality` arrived in qpdf 12.1.0, and that build bundles 12.2.0. [E: fact; medium; https://github.com/qpdf/qpdf/blob/main/manual/release-notes.rst; 2026-12-23] Neither candidate was run.
- `@cantoo/pdf-lib` 2.11.1 (MIT, 2026-09-15) is a maintained fork of pdf-lib, whose 1.17.1 release SizeTune uses. [E: fact; high; https://registry.npmjs.org/@cantoo/pdf-lib; 2026-12-23]

**Open source: HEIC (OPP-002).** Chrome and Firefox still do not decode HEIC natively; Safari 17 and later does. [E: fact; high; https://caniuse.com/heif; 2026-12-23] `@su-engineering/heic` (MIT, 0.3.0, 2026-11-06) uses the platform's own decoder where one exists, with an optional LGPL fallback, so without the fallback some users would still fail. [E: fact; high; https://github.com/su-engineering/heic-web/blob/master/docs/compatibility.md; 2026-12-23] No permissively licensed full decoder was found. [E: unknown; low; search:npm heic decode; permissive HEIC decoder]

**User pain points.** The Reddit archive returned errors throughout, and a later retry failed too: no relevant posts were read, which is an outage and not a sign of low demand. [E: unknown; low; search:reddit archive for UPSC, SSC, immigration and software; photo upload, signature, compress pdf] In one Hacker News thread (May 2025), an author launching their own compressor said other shrink tools barely helped or enlarged a PDF, and a commenter said that new compressor left text blurry and unsearchable; the first claim is self-interested. [E: fact; low; https://news.ycombinator.com/item?id=43884344; 2026-12-23] Readable text after compression may matter as much as hitting the KB limit. [E: hypothesis; low; n/a]

**What this changes.** The binding constraint is trust and indexing, not the number of tools. [E: inference; medium; https://www.seroundtable.com/google-crawled-discovered-currently-not-indexed-42507.html; 2026-12-23] Candidate directions, as listed before the opportunity pass below: print size and batch checking on `/check-image-size/` (print size since registered as OPP-088, Backlog); "without cropping" wording and small-size previews on the social resizers; a feasibility test of PDFium and qpdf for FEATURE-003.

### Opportunity pass, 2026-12-23

Three directions from the refresh above were examined. One was registered (OPP-088) and fell to Backlog in review, so nothing is proposed. Two are not new opportunities:

- **"Without cropping" wording on `/instagram-image-resizer/`:** the tool already keeps the whole picture with bars or blur, and the page explains it. [E: fact; high; repo:src/pages/instagram-image-resizer.astro; 2026-12-23] Only the title and H1 wording is missing, which is the approved scope of OPP-075. FEATURE-043's suggested page list covers only the five KB-size and signature pages, while the Search Console queries point to the Instagram, LinkedIn and checker pages. [E: fact; high; repo:.product/features/FEATURE-043.md; 2026-12-23] The owner extended the list to those three pages on 2026-12-24 ("Yes, extend it").
- **PDFium and qpdf feasibility test:** it falls under approved FEATURE-003, whose FR-5 builds the tool only if the two PDF guides show demand and a permissive library works. [E: fact; high; repo:.product/features/FEATURE-003.md; 2026-12-23] Both guides are still not indexed, so there is no demand reading yet. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-23]

### Backlog ranking, 2026-12-24 (`full`)

Research was one day old and Reddit was still unreachable, so this pass ranked the 28 approved but unfinished opportunities instead of repeating the market scan. Order is a judgement from fit with the KB-limit job, what is already built, open blockers and effort; it is not a traffic forecast, and no recorded score or status was changed. [E: inference; low; repo:.product/opportunities.md; 2026-12-24] One new opportunity was registered (OPP-089).

| Group | Opportunities | Why |
|---|---|---|
| 1. Build next | OPP-075 (FEATURE-043), then OPP-036 (FEATURE-021) | Titles for pages already shown in search, with no new URL; then a KB target on the existing image-to-PDF page. Hinglish copy needs a speaker's review before publishing |
| 2. Other PDF work, one rule for all | OPP-020, OPP-048, OPP-003 | Each adds a page or a larger engine. On hold until the two PDF guides show demand (owner decision) |
| 3. Later | OPP-065, OPP-066, OPP-069, OPP-024 | Ready, but further from the core job and each adds pages |
| 4. Hold | OPP-058, OPP-059, OPP-060, OPP-025 | Calculators: off the core job; OPP-025 also lacks sourced formulas |
| 5. Deferred by the owner, 2026-12-24 | OPP-031, OPP-037, OPP-049, OPP-050, OPP-051, OPP-052, OPP-054, OPP-057, OPP-077 | OPP-037 relies on padding files. The rest are large or low-scored, each blocked by a licence, model, server, scope or security decision |
| 6. Waiting on an owner decision | OPP-008, OPP-055, OPP-068, OPP-076 | OPP-008: liability wording and background replacement. OPP-055: encryption library and redaction wording. OPP-068: licence read and PDF sequencing (its third blocker, OPP-019 not delivered, is stale). OPP-076: official Indonesian notice |
| Mostly built | OPP-006, OPP-034 | OPP-006 needs a real-device test. OPP-034 needs directory submissions and a decision on adding the guide block to every tool page |

- **OPP-036.** Suggestions for "jpg to pdf under" are KB and MB limits. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=jpg%20to%20pdf%20under; 2026-12-24] `/image-to-pdf/` builds the PDF but sets no size target. [E: fact; high; repo:src/pages/image-to-pdf.astro; 2026-12-24] FEATURE-021 was updated on 2026-12-24 to extend that page with the library already shipped.
- **OPP-037.** The architecture record rejects padding for images (D11, D15) and SizeTune never pads them, so this opportunity's phrase "as SizeTune already does for images" is wrong. [E: fact; high; repo:ARCHITECTURE_DECISION_RECORD.md; 2026-12-24] The owner deferred it on 2026-12-24.
- **A-003 restated by the owner, 2026-12-24.** OPP-003, OPP-020 and OPP-048 wait until the two PDF guides show demand; OPP-036 is exempt.
- **Indexing context.** 15 of 50 inspected URLs were indexed on 2026-12-19; 26 were unknown to Google, most of them released the day before. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]
- **PRODUCT.md corrected.** Revision 5 listed bulk ZIP download as not implemented although FEATURE-005 shipped it; the owner approved the correction on 2026-12-24 (revision 6).

### Traffic pass, 2026-12-24 (`full`, widened)

The owner reported traffic close to zero. Three parallel agents covered channels beyond Google, tools with beatable results, and the site itself.

- **Age explains most of it.** sizetune.com was registered on 2026-11-12, six weeks before this pass. [E: fact; high; https://rdap.verisign.com/com/v1/domain/sizetune.com; 2026-12-24] Of 21 clicks in 90 days, 18 were brand searches. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]
- **Nothing technical blocks indexing.** All 78 sitemap addresses return 200 with correct canonicals, and main text is not duplicated. [E: fact; medium; https://sizetune.com/sitemap-0.xml; 2026-12-24]
- **Breadth may work against the site.** Google's guidance warns against covering many topics in the hope that some rank. That it applies here is an inference. [E: inference; low; https://developers.google.com/search/docs/fundamentals/creating-helpful-content; 2026-12-24]
- **Hypothesis: exam-named tools can bring visitors.** One young rival reports large, strongly seasonal traffic from them; see the new evidence under OPP-011. OPP-090 is the test.
- **No proven channel beyond search was found for this audience.** Show HN results vary widely: a local PDF tool reached 177 points. [E: fact; high; https://news.ycombinator.com/item?id=46675231; 2026-12-24] An agent judged that most such posts get few points, but its count could not be reproduced. [E: inference; low; ref:traffic channel research; 2026-12-24] One curated list accepts no-signup tools by pull request. [E: fact; high; https://github.com/Zio-Tibia/awesome-no-signup-tools/blob/HEAD/contributing.md; 2026-12-24]
- **Indexing risk.** The nearest page to an exam plan, `/guides/photo-size-for-online-forms/`, was crawled but not indexed. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]
- **Order.** Planned titles (FEATURE-043) and OPP-091 first, then the UPSC page (OPP-090).
- **Owner decision, 2026-12-24.** Both approved, with an exception to the growth plan's UPSC hold for this one page. Specs: FEATURE-075 (UPSC) and FEATURE-076 (basics).
- **Searches with no result:** documented results from YouTube, Quora, Telegram, cyber cafes, browser extensions or installable apps for comparable tools.

**Widened pass: 24 considered, 2 proposed (OPP-090, OPP-091), 1 to backlog (OPP-092), 1 left deferred with new evidence (OPP-011), 20 dropped.** Dropped: self-attested photo maker (whether forms accept a digital signature is unverified); ID front and back on one page (a large rival already does it in the browser); Annexure J joint photo (tiny audience); Philippines 2x2 name tag (crowded); Indian passport 630x810 (belongs in OPP-008); a separate IBPS declaration tool and a thumb impression tool (taken into OPP-011); Bangladesh Teletalk, OCI, C2PA checker, DV lottery and stamp size (well served); AI-provenance removal (harmful); Nepal, Pakistan, Nigeria and Kenya sizes (size-only pages); China visa (OPP-008); PAN and postcard photo (presets); increase image size (OPP-009).

## Registry

| ID | Title | Status | Score | Confidence | Tier | Effort | Updated | Feature |
|---|---|---|---|---|---|---|---|---|
| OPP-001 | Per-size landing pages for image and signature KB limits | Implemented | 69 | Medium | Consider | S | 2026-11-18 | FEATURE-001 |
| OPP-002 | Accept HEIC photos and convert them in the browser | Deferred | 61 | Low | Needs evidence | M | 2026-11-17 | FEATURE-004 |
| OPP-003 | Client-side PDF compression to a target KB | Ready for Implementation | 63 | Low | Needs evidence | L | 2026-11-17 | FEATURE-003 |
| OPP-004 | Ad and consent foundation for content pages | Implemented | 57 | Medium | Consider | M | 2026-11-29 | FEATURE-002 |
| OPP-005 | Multi-tool site platform (dependency note, not an option) | Under Evaluation | 65 | Medium | Consider | M | 2026-11-17 | - |
| OPP-006 | Bulk resize with one ZIP download | Ready for Implementation | 57 | Medium | Consider | M | 2026-11-17 | FEATURE-005 |
| OPP-007 | Evaluate whether WASM encoders improve quality at tiny KB targets | Under Evaluation | 54 | Low | Backlog | L | 2026-11-17 | - |
| OPP-008 | Passport and visa photo maker with size specs | Approved | 52 | Low | Backlog | L | 2026-11-17 | FEATURE-011 |
| OPP-009 | Serve minimum-size forms when the source is too small | Discovered | 56 | Low | Needs evidence | S | 2026-11-17 | - |
| OPP-010 | Localised pages for other languages | Discovered | 55 | Low | Needs evidence | L | 2026-11-17 | - |
| OPP-011 | Exam-form preset pack with a pixel, KB and file-type compliance check | Deferred | 63 | Low | Needs evidence | M | 2026-11-17 | - |
| OPP-012 | Client-side image format converters (WebP and PNG to JPG) | Implemented | 57 | Low | Needs evidence | S | 2026-11-17 | FEATURE-006 |
| OPP-013 | Client-side image-to-PDF and JPG-to-PDF | Implemented | 53 | Low | Backlog | M | 2026-12-24 | FEATURE-058 |
| OPP-014 | Image rotator and flipper | Implemented | 50 | Low | Backlog | S | 2026-11-17 | FEATURE-007 |
| OPP-015 | "Will this file pass?" image checker (format, KB, pixels, type) | Implemented | 60 | Low | Needs evidence | M | 2026-11-17 | FEATURE-008 |
| OPP-016 | Social media (Instagram, LinkedIn, YouTube) image resizers | Implemented | 46 | Low | Backlog | S | 2026-11-17 | FEATURE-009 |
| OPP-017 | Favicon and app icon generator | Implemented | 49 | Low | Backlog | M | 2026-11-18 | FEATURE-010 |
| OPP-018 | Print-unit and DPI controls (cm, inch, mm plus KB) | Implemented | 62 | Low | Needs evidence | S | 2026-11-18 | FEATURE-013 |
| OPP-019 | PDF page tools: merge, split, extract pages, rotate, page numbers | Implemented | 51 | Low | Backlog | M | 2026-12-24 | FEATURE-059 |
| OPP-020 | PDF to JPG or PNG with a KB target | Ready for Implementation | 61 | Low | Needs evidence | M | 2026-11-17 | FEATURE-014 |
| OPP-021 | Image metadata (EXIF) remover | Implemented | 54 | Low | Backlog | S | 2026-12-24 | FEATURE-060 |
| OPP-022 | Canvas image-edit mini-tools (watermark, add text, blur or pixelate, circle crop, grayscale, side-by-side) | Implemented | 50 | Low | Backlog | M | 2026-12-24 | FEATURE-061 |
| OPP-023 | Instagram grid splitter | Implemented | 53 | Low | Backlog | S | 2026-12-24 | FEATURE-062 |
| OPP-024 | Image to text (OCR) in the browser | Ready for Implementation | 58 | Low | Needs evidence | M | 2026-11-17 | FEATURE-015 |
| OPP-025 | Academic grade calculators (CGPA to percentage, SGPA to CGPA, marks percentage, attendance, GPA) | Approved | 62 | Low | Needs evidence | S | 2026-12-13 | FEATURE-064 |
| OPP-026 | Finance calculators (SIP, EMI, GST, compound interest) | Deferred | 56 | Low | Needs evidence | M | 2026-11-17 | - |
| OPP-027 | Date and time calculators (age, days between dates, timestamp converter) | Implemented | 55 | Low | Needs evidence | S | 2026-11-18 | FEATURE-016 |
| OPP-028 | Text counters and converters (word counter, character counter, case converter, dummy text) | Implemented | 55 | Low | Needs evidence | S | 2026-11-18 | FEATURE-017 |
| OPP-029 | Developer and encoder converters (base64 image and text, hex to RGBA, JSON formatter, UUID and hash) | Implemented | 51 | Low | Backlog | S | 2026-12-24 | FEATURE-069 |
| OPP-030 | QR code generator | Implemented | 56 | Low | Needs evidence | M | 2026-11-18 | FEATURE-018 |
| OPP-031 | In-browser background remover | Deferred | 56 | Low | Needs evidence | L | 2026-12-24 | FEATURE-019 |
| OPP-032 | Small generators: Roman numerals, number to words (rupees), random name picker | Discovered | 53 | Low | Backlog | S | 2026-11-17 | - |
| OPP-033 | In-browser audio and video trim and convert | Discovered | 48 | Low | Backlog | L | 2026-11-17 | - |
| OPP-034 | Tool hub, per-tool guide template and directory listings | Ready for Implementation | 67 | Low | Needs evidence | M | 2026-11-17 | FEATURE-012 |
| OPP-035 | Signature maker (typed or drawn signature as a ready-to-resize image) | Implemented | 63 | Low | Needs evidence | M | 2026-11-18 | FEATURE-020 |
| OPP-036 | Image or JPG to PDF under a KB limit | Ready for Implementation | 76 | Low | Needs evidence | M | 2026-11-18 | FEATURE-021 |
| OPP-037 | Increase PDF size to a minimum KB | Deferred | 61 | Low | Needs evidence | M | 2026-12-24 | FEATURE-022 |
| OPP-038 | Add name and date on a photo (exam photo caption) | Implemented | 68 | Low | Needs evidence | S | 2026-11-18 | FEATURE-023 |
| OPP-039 | Merge photo and signature into one image | Implemented | 48 | Low | Backlog | S | 2026-11-18 | FEATURE-024 |
| OPP-040 | Crop shapes and aspect ratio workbench (freehand, square, rounded corners, change aspect ratio, zoom out) | Implemented | 63 | Low | Needs evidence | M | 2026-11-18 | FEATURE-025 |
| OPP-041 | Join images, photo collage and side-by-side | Implemented | 59 | Low | Needs evidence | M | 2026-11-18 | FEATURE-026 |
| OPP-042 | Pixelate, blur and censor regions of an image | Implemented | 59 | Low | Needs evidence | S | 2026-11-18 | FEATURE-027 |
| OPP-043 | Photo effects, borders and logo overlay (black and white, pixel art, border, white border, add logo) | Implemented | 59 | Low | Needs evidence | M | 2026-11-18 | FEATURE-028 |
| OPP-044 | Colour picker from an image | Implemented | 58 | Low | Needs evidence | S | 2026-11-18 | FEATURE-029 |
| OPP-045 | KB and MB size converter | Implemented | 57 | Low | Needs evidence | S | 2026-11-19 | FEATURE-030 |
| OPP-046 | More format converters: AVIF and JFIF to JPG | Implemented | 63 | Low | Needs evidence | S | 2026-11-19 | FEATURE-031 |
| OPP-047 | More social sizes: WhatsApp DP, YouTube banner and Instagram no-crop | Implemented | 53 | Low | Backlog | S | 2026-11-19 | FEATURE-032 |
| OPP-048 | PDF layout tools: multiple pages per sheet and shipping-label cropper | Ready for Implementation | 60 | Low | Needs evidence | M | 2026-11-18 | FEATURE-033 |
| OPP-049 | Word and PDF document conversion (Word to PDF, PDF to Word, Word to JPG, image to Word) | Deferred | 52 | Low | Backlog | L | 2026-12-24 | FEATURE-034 |
| OPP-050 | AI object, text and logo remover (and blemish or retouch) | Deferred | 58 | Low | Needs evidence | L | 2026-12-24 | FEATURE-035 |
| OPP-051 | AI image enhance: upscale, unblur and super-resolution | Deferred | 58 | Low | Needs evidence | L | 2026-12-24 | FEATURE-036 |
| OPP-052 | Photos to video, slideshow, JPG to MP4 and MP4 to JPG | Deferred | 43 | Low | Backlog | L | 2026-12-24 | FEATURE-037 |
| OPP-053 | Text to handwriting | Implemented | 47 | Low | Backlog | M | 2026-11-19 | FEATURE-038 |
| OPP-054 | GIF tools, audio tool and invoice generator | Deferred | 39 | Low | Backlog | L | 2026-12-24 | FEATURE-039 |
| OPP-055 | PDF security and signing tools (protect, unlock, redact, sign) | Approved | 58 | Low | Needs evidence | L | 2026-11-18 | FEATURE-040 |
| OPP-056 | Indian-language signature fonts (Hindi, Marathi, Tamil and others) | Implemented | 60 | Low | Needs evidence | S | 2026-11-19 | FEATURE-041 |
| OPP-057 | Face and skin retouching (skin smoothing, wrinkles, blemishes) | Deferred | 43 | Low | Backlog | L | 2026-12-24 | FEATURE-042 |
| OPP-058 | Health calculators workbench (BMI, calorie and TDEE, body fat, water intake, ideal weight, due date, ovulation) | Ready for Implementation | 61 | Low | Needs evidence | S | 2026-11-29 | FEATURE-050 |
| OPP-059 | Maths and education calculators workbench (percentage, fraction, average, standard deviation, quadratic, ratio) | Ready for Implementation | 61 | Low | Needs evidence | M | 2026-11-29 | FEATURE-051 |
| OPP-060 | Everyday money calculators (discount, profit margin and markup, tip split, fuel cost and mileage) | Ready for Implementation | 64 | Low | Needs evidence | S | 2026-11-29 | FEATURE-047 |
| OPP-061 | Unit converter workbench (length, mass, temperature, area, volume, speed, plus pixel, cm and inch) | Deferred | 58 | Low | Needs evidence | M | 2026-11-29 | - |
| OPP-062 | Text toolkit extension (remove duplicate lines, sort lines, text diff, find and replace, repeater, reverse, slug, reading time) | Implemented | 58 | Low | Needs evidence | S | 2026-12-24 | FEATURE-065 |
| OPP-063 | Fancy text and social bio generators (Unicode fonts, text to emoji letters, username and bio ideas) | Implemented | 54 | Low | Backlog | S | 2026-12-24 | FEATURE-067 |
| OPP-064 | Data converters and formatters (CSV, JSON, XML, YAML; SQL, HTML formatters; minifiers; URL encode; px to rem) | Implemented | 58 | Low | Needs evidence | M | 2026-12-24 | FEATURE-068 |
| OPP-065 | Vector and legacy image converters (SVG to PNG, JPG and PDF; PNG to ICO; TIFF and BMP to JPG; image to SVG trace) | Ready for Implementation | 66 | Low | Needs evidence | M | 2026-11-29 | FEATURE-044 |
| OPP-066 | Image inspection tools (EXIF viewer and before/after compare slider) | Ready for Implementation | 62 | Low | Needs evidence | S | 2026-11-29 | FEATURE-048 |
| OPP-067 | Meme maker (canvas text on an image) | Implemented | 48 | Low | Backlog | M | 2026-12-24 | FEATURE-070 |
| OPP-068 | PDF extras (PDF to text and PDF crop) | Approved | 64 | Low | Needs evidence | M | 2026-11-29 | FEATURE-045 |
| OPP-069 | ZIP maker and unzip in the browser | Ready for Implementation | 61 | Low | Needs evidence | S | 2026-11-29 | FEATURE-049 |
| OPP-070 | Browser recorders and text to speech (text to speech, screen recorder, voice recorder) | Discovered | 52 | Low | Backlog | S | 2026-11-29 | - |
| OPP-071 | QR extra modes (vCard, UPI), barcode generator and WhatsApp link generator | Implemented | 59 | Low | Needs evidence | S | 2026-12-24 | FEATURE-066 |
| OPP-072 | SEO and marketing toolkit (meta tags, robots.txt, OG preview, UTM builder, schema JSON-LD, keyword density) | Deferred | 55 | Low | Needs evidence | M | 2026-11-29 | - |
| OPP-073 | Timers and bookmarkable daily tools (countdown, pomodoro, stopwatch, notepad) | Implemented | 46 | Low | Backlog | S | 2026-12-15 | FEATURE-071 |
| OPP-074 | Income tax, salary and loan workbench (India tax regimes, in-hand salary, EMI amortisation, FD and RD) | Discovered | 50 | Low | Backlog | M | 2026-11-29 | - |
| OPP-075 | Query-led titles and Hinglish phrasing on existing tool pages (SEO edit, not a new tool) | Ready for Implementation | 72 | Low | Needs evidence | S | 2026-11-29 | FEATURE-043 |
| OPP-076 | Indonesian exam-season pack (CPNS selfie and document sizes, pas foto 3x4 and 4x6) | Approved | 64 | Low | Needs evidence | M | 2026-11-29 | FEATURE-046 |
| OPP-077 | Embeddable widget with an attribution link (KB checker or QR) | Deferred | 52 | Low | Backlog | M | 2026-12-24 | FEATURE-063 |
| OPP-078 | Sourced exam photo and signature spec reference (dated, cited, with links to the matching tool) | Deferred | 69 | Low | Needs evidence | M | 2026-12-08 | - |
| OPP-079 | YouTube thumbnail tool: add a 1280x720 preset beside the 3840x2160 recommendation | Implemented | 62 | Low | Needs evidence | S | 2026-12-08 | FEATURE-052 |
| OPP-080 | Exact-size ladder pages (extends OPP-001): image to 10, 15, 25, 30, 40 KB and 1, 2 MB first, later 5, 60 to 90, 150, 300, 500 KB | Implemented | 74 | Low | Needs evidence | M | 2026-12-13 | FEATURE-053 |
| OPP-081 | Standard-dimension landing pages: 600x600 px, A4, signature 6x2 cm and 50x20 mm, inch and mm sizes not covered by OPP-008 | Implemented | 72 | Low | Needs evidence | M | 2026-12-13 | FEATURE-054 |
| OPP-082 | Reverse and generic converters: JPG to PNG, PNG to JPEG, WebP to PNG, JPEG to JPG, any image to JPG or JPEG, JPG to KB | Implemented | 68 | Low | Needs evidence | S | 2026-12-13 | FEATURE-055 |
| OPP-083 | LaTeX to image | Implemented | 48 | Low | Backlog | S | 2026-12-13 | FEATURE-056 |
| OPP-084 | Image adjust and fun filters: contrast, brightness, motion blur, deep fry | Implemented | 61 | Low | Needs evidence | S | 2026-12-13 | FEATURE-057 |
| OPP-085 | Home-page tool directory and search on /tools/ (builds on the existing hub, OPP-034) | Implemented | 65 | Low | Needs evidence | S | 2026-12-15 | FEATURE-072 |
| OPP-086 | DPI checker and converter page (read DPI, set 200, 300 or 600 DPI in the saved file) | Implemented | 61 | Low | Needs evidence | S | 2026-12-15 | FEATURE-073 |
| OPP-087 | WhatsApp profile picture preset (no official size published; needs an owner decision) | Rejected | 47 | Low | Backlog | S | 2026-12-13 | - |
| OPP-088 | Print size in cm and inches on the image checker | Discovered | 47 | Low | Backlog | S | 2026-12-23 | - |
| OPP-089 | Clean the paper background of a photographed signature (white JPG or transparent PNG) | Ready for Implementation | 61 | Low | Needs evidence | M | 2026-12-24 | FEATURE-074 |
| OPP-090 | UPSC photo and triple-signature page (prepare and check both files in one visit) | Ready for Implementation | 67 | Low | Needs evidence | M | 2026-12-24 | FEATURE-075 |
| OPP-091 | Discovery and trust basics (Bing and IndexNow, links to the PDF guides, icons, www redirect, guide sources and byline) | Ready for Implementation | 55 | Low | Needs evidence | S | 2026-12-24 | FEATURE-076 |
| OPP-092 | Copy a link that opens the tool with the same settings | Discovered | 51 | Low | Backlog | S | 2026-12-24 | - |
| OPP-093 | Clean shaded paper and trim correctly on the signature page | Ready for Implementation | 59 | Low | Needs evidence | M | 2026-12-24 | FEATURE-077 |
| OPP-094 | Finish the task on a phone without long scrolling | Ready for Implementation | 66 | Low | Needs evidence | S | 2026-12-24 | FEATURE-078 |
| OPP-095 | Fill content gaps on pages that already appear in search | Ready for Implementation | 69 | Low | Needs evidence | S | 2026-12-24 | FEATURE-079 |
| OPP-096 | Next step after download and help for HEIC photos | Ready for Implementation | 51 | Low | Backlog | S | 2026-12-24 | FEATURE-080 |

## Review Summary

Independent review by separate sub-agents (general-purpose agent following the independent-reviewer role), three rounds on 2026-11-17. The reviewers ran their own searches and fetches and did not receive the author's reasoning.

- Round 1 (PASS WITH CHANGES, 0 Critical, 6 High): found client-side PDF-to-KB competitors that undercut OPP-003's differentiation, an unverifiable volume source (the cited Ahrefs page redirects to a look-alike domain, confirmed and withdrawn), inflated ratings for OPP-001, 002, 005 and 007, and a HEIC premise contradicted by the file picker's accept list. All resolved: ratings lowered, sources withdrawn or re-tagged, competitors added, HEIC premise re-tagged.
- Round 2 (PASS WITH CHANGES, 0 Critical, 3 High): untagged demand claims on OPP-003, a marginal OPP-001 Recommend, and a mis-sourced thin-content risk. Resolved: OPP-003 re-tagged as hypothesis, OPP-001 and OPP-003 ratings lowered, risk re-sourced to Google's policy.
- Round 3 (PASS WITH CHANGES, 0 Critical, 0 High, 7 Medium, 7 Low): source-attribution and rating consistency items. Applied: OPP-004 scoped to content pages first and business_impact lowered, OPP-007 business_impact lowered (now Backlog), OPP-005 relabelled as a dependency note, TinyPNG and enabler claims downgraded, per-claim citations fixed. The three-round maximum was reached, so these last edits were not re-reviewed by a fourth round.
- Widened pass (`full auto widen override`, same day), review round 4 (PASS WITH CHANGES, 0 Critical, 4 High, 9 Medium, 5 Low), by a separate general-purpose agent following the independent-reviewer role, with spot-check fetches. Applied: OPP-012 premise re-tagged as assumption and AVIF removed (the engine rejects AVIF); OPP-012 and OPP-013 returned to Discovered because they fail the evidence test; OPP-013 re-rated (53, Backlog); competitor claims, Raptive, AdSense and licence tags downgraded or split into one source per tag; approved items OPP-001, OPP-003 and OPP-004 were not edited and their conflicts are queued in `.product/attention.md`. This was one review round; the other open points are in the attention queue.
- Feature research (seven owner-proposed tools), review round 5 (PASS WITH CHANGES, 0 Critical, 4 High, 8 Medium, 5 Low), by a separate general-purpose agent with spot-check fetches. Applied: Squoosh reaction counts split between issues #301 and #1406, Semrush figure corrected, OPP-015 differentiation lowered (score 60), licence and YouTube claims split into one source per tag; OPP-014, OPP-015, OPP-016 and OPP-017 returned to Discovered because they fail the evidence test; OPP-008 lowered to 52 (Backlog); OPP-006 kept at 57 and proposed. One review round only.
- Portfolio pass (owner strategy: breadth of tools), review round 6 (FAIL as first written: 0 Critical, 7 High, 8 Medium, 3 Low), by a separate general-purpose agent that fetched 19 sources. Applied: an unsupported click figure and an unsupported 80% claim removed or re-tagged; the Google policy reading re-tagged as my inference; the AdSense checklist re-tagged as a hypothesis; OPP-034 rewritten after the reviewer found its absence claim partly false; ratings lowered for OPP-018, 020, 021, 022, 024, 025, 026, 030, 031, 034; OPP-019, 023, 029, 032 and 033 returned to Discovered because they fail the admission test; the cluster items pass only as one distinct workbench per family. A second review round checks the fixes.
- Portfolio pass, review round 7 (verification round; FAIL on the round 6 fixes: 0 Critical, 2 High, 2 Medium, 3 Low), by a separate general-purpose agent that re-fetched changed sources and re-computed all 17 scores. Applied: five items returned to Discovered where the registry still said Under Evaluation (and OPP-021 and OPP-022, which fell to Backlog); an unsupported timeline and an over-reaching impressions claim reduced to what the source says; OPP-018's absence claim re-tagged as inference; OPP-034's contact-page claim corrected; multi-query autocomplete claims narrowed to the checked query with a disclosure; OPP-022's policy risk softened. The round 7 fixes were not re-reviewed (the pass used two review rounds); treat them as unreviewed.
- Traffic-tools pass (2026-11-29, 20 new opportunities OPP-058 to OPP-077), review round 8 (PASS WITH CHANGES, 0 Critical, 5 High, 11 Medium, 4 Low), by a separate general-purpose agent following the independent-reviewer role, which re-fetched 27 sources and recomputed seven scores (all arithmetic matched). Applied: OPP-058 ad-category claim corrected and ratings lowered (67 to 61); OPP-074 kept as Discovered, not presented, and flagged as a reopen of deferred OPP-026 with the ClearTax claim lowered; OPP-073 Semrush figures corrected and item parked; OPP-071 scope cut because WiFi already exists in the built QR page; OPP-077 re-tagged as hypothesis, the framing-gate conflict recorded, and item parked; OPP-070 limited to local voices; OPP-067 cut to a meme maker and parked; OPP-068 cut to PDF to text and crop; OPP-072 and OPP-076 claims split or caveated; landscape licence, language and Ahrefs claims split to one source per tag; an acceptance gate and extra competitors added. Not re-reviewed after fixes (changes were corrections and scope cuts, no new opportunities; ratings changed on four items). Items the reviewer wanted merged (OPP-063 into 062, OPP-066 into 021, the calculator group as one decision) are kept as separate rows and presented as clusters.
- pi7 gap pass (2026-12-13, OPP-080 to OPP-084), review round 10 (PASS WITH CHANGES, 0 Critical, 2 High, 3 Medium, 3 Low), by a separate general-purpose agent that re-fetched image.pi7.org. Applied: counts corrected, scores lowered, scope trimmed against OPP-001, 008, 018, 036, 065, batching and content rules added. Not applied: coverage map left as prose.
- Widened pass (2026-12-07, OPP-078 and OPP-079), review round 9 (PASS WITH CHANGES, 0 Critical, 2 High, 5 Medium, 4 Low), by a separate general-purpose agent following the independent-reviewer role, which fetched 10 sources and re-computed both scores. Applied: Ahrefs claim narrowed and reply rates re-sourced, Raptive thresholds completed, TCF v2.3 and Switzerland claims dropped or flagged, favicon and IONOS sources split, OPP-078 gated on OPP-011 with its reason for surviving stated, weak tags lowered, Product Hunt and HEIC drop reasons reworded. Not applied: the reviewer ran no independent searches, so the missed-candidate check rests on reasoning.
- Refresh and opportunity pass (2026-12-23, OPP-088), review round 11 (FAIL as first written: 1 Critical, 3 High, 3 Medium, 2 Low), by a separate general-purpose agent that re-fetched about 18 sources. Applied: a wrong claim that qpdf skips existing JPEGs corrected, page-best positions replaced with per-query positions, OPP-088 lowered from 55 to 47 and returned to Discovered, a missed competitor and source bias added. Round 12, same reviewer: PASS WITH CHANGES, 0 Critical, 0 High, 1 Medium, 4 Low, all applied.
- Backlog ranking and OPP-089 (2026-12-24), review round 13 (PASS WITH CHANGES: 0 Critical, 4 High, 5 Medium, 2 Low), by a separate general-purpose agent that re-fetched the cited sources. All 11 findings applied; the corrected text was not reviewed again.
- Existing-page fixes, OPP-093 to OPP-096 (2026-12-24), review round 15 (PASS WITH CHANGES), findings applied.
- Traffic pass, OPP-011 evidence and OPP-090 to OPP-092 (2026-12-24), review round 14 (PASS WITH CHANGES: 0 Critical, 5 High, 4 Medium, 1 Low), by a separate general-purpose agent that re-fetched over 20 sources. All 10 findings applied; the corrected text was not reviewed again.
- Still open: no search volumes, rankings, RPM or real-user data exist for any opportunity; competitor no-upload claims were not network-tested; Reddit, Quora, VisaJourney and Stack Exchange were unreadable; codec and decoder licences need legal review. Net effect: no opportunity reaches Recommend. The review pushed every score down, and the honest overall state is that demand is unmeasured.

## Decision Log

| Date | ID | Decision | By | Note | Content | Seal |
|---|---|---|---|---|---|---|
| 2026-11-17 | OPP-001 | approve | sourav | User chose Approve for OPP-001 in the Gate 2 question dialog, 2026-11-17 (reply to 'Give decisions') | dda34860f259 | b3ac762854f2 |
| 2026-11-17 | OPP-004 | approve | sourav | User chose Approve for OPP-004 in the Gate 2 question dialog, 2026-11-17 (reply to 'Give decisions') | eff54dd779de | bd80e10096b2 |
| 2026-11-17 | OPP-003 | approve | sourav | User chose Approve for OPP-003 in the Gate 2 question dialog, 2026-11-17 (reply to 'Give decisions') | 84e3d56d8210 | f43ac835cebf |
| 2026-11-17 | OPP-002 | approve | sourav | User chose Approve for OPP-002 in the Gate 2 question dialog, 2026-11-17 (reply to 'Give decisions') | 4ff7da1c23c6 | f4b1a448d25c |
| 2026-11-17 | OPP-002 | defer | sourav | User chose Defer HEIC at the FEATURE-004 blocker walk-through, 2026-11-17 | 4ff7da1c23c6 | d298aa39d8de |
| 2026-11-17 | OPP-011 | defer | sourav | User: 'Defer OPP-011' (reply to Gate 2 decision sheet, 2026-11-17) | 789fa8d6db11 | 4bfafd32a054 |
| 2026-11-17 | OPP-006 | approve | sourav | User: 'Approve OPP-006' (reply to Gate 2 decision sheet, 2026-11-17) | 153c1f5be11a | e20b8aabd117 |
| 2026-11-17 | OPP-008 | approve | sourav | User: 'lets add them, so we ll have more tools in our arsenal' (owner override of Backlog/Needs-evidence tier, 2026-11-17) | 1344bd07e6b9 | 3ad8894a2d11 |
| 2026-11-17 | OPP-012 | approve | sourav | User: 'lets add them, so we ll have more tools in our arsenal' (owner override of Backlog/Needs-evidence tier, 2026-11-17) | 2a671f9909bc | 5626037167e7 |
| 2026-11-17 | OPP-014 | approve | sourav | User: 'lets add them, so we ll have more tools in our arsenal' (owner override of Backlog/Needs-evidence tier, 2026-11-17) | 470dae0fbb6e | 2d6f447ec2f8 |
| 2026-11-17 | OPP-015 | approve | sourav | User: 'lets add them, so we ll have more tools in our arsenal' (owner override of Backlog/Needs-evidence tier, 2026-11-17) | c8cf40333119 | ea2fc4e19686 |
| 2026-11-17 | OPP-016 | approve | sourav | User: 'lets add them, so we ll have more tools in our arsenal' (owner override of Backlog/Needs-evidence tier, 2026-11-17) | 67726529a2a4 | 281a9902d7ad |
| 2026-11-17 | OPP-017 | approve | sourav | User: 'lets add them, so we ll have more tools in our arsenal' (owner override of Backlog/Needs-evidence tier, 2026-11-17) | a73bf4e09ee4 | d06a2ad927f9 |
| 2026-11-17 | OPP-025 | defer | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 2fb1e9ee57b2 | ed5737d1a671 |
| 2026-11-17 | OPP-026 | defer | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 309f31eb1203 | 52b596951f06 |
| 2026-11-17 | OPP-034 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 6fadae552127 | d3789fe2608e |
| 2026-11-17 | OPP-018 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 0d71611414f4 | 201072168b71 |
| 2026-11-17 | OPP-020 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 7e540f191a04 | 30d8cba2f3ca |
| 2026-11-17 | OPP-024 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 1b458e97481d | 0427179dccdb |
| 2026-11-17 | OPP-027 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 574de6e607ca | 67a3a93e654b |
| 2026-11-17 | OPP-028 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 0c5c13ffd3c9 | 0be57f486642 |
| 2026-11-17 | OPP-030 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 31576ee09635 | 1f828b01e1e7 |
| 2026-11-17 | OPP-031 | approve | sourav | User: 'Defer Grade calculators, Finance calculators; Rest can be approved' (reply to the portfolio-pass decision sheet, 2026-11-17) | 7fdfeda84780 | 4dfaa32dc1c2 |
| 2026-11-18 | OPP-035 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | fc73f9360c74 | 4b6962446cab |
| 2026-11-18 | OPP-036 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 3eaa999f7a72 | b6f958ff6df2 |
| 2026-11-18 | OPP-037 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 9734747608b7 | 67743bf563ac |
| 2026-11-18 | OPP-038 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 1a0d00b86bc2 | 25c12c1d94a2 |
| 2026-11-18 | OPP-039 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 15a938ad2969 | e95e028ebffc |
| 2026-11-18 | OPP-040 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 343490501d0d | 454374cfa536 |
| 2026-11-18 | OPP-041 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 1dbdbe8faba2 | 6af55ce2bbac |
| 2026-11-18 | OPP-042 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | a9df4f6d477f | 480a45cca9e6 |
| 2026-11-18 | OPP-043 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | bc5d683167d7 | 935b9df47d16 |
| 2026-11-18 | OPP-044 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | fa9dc6d8435a | ace4b8a94691 |
| 2026-11-18 | OPP-045 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 108cb8045693 | 5bfcad05ad9a |
| 2026-11-18 | OPP-046 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | bea8e55be8ab | daf037f5f9d6 |
| 2026-11-18 | OPP-047 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | 8f5944168506 | c36055f66102 |
| 2026-11-18 | OPP-048 | approve | sourav | User 2026-11-18: 'I approve all these - I would add all other as well from the https://image.pi7.org/' | baeaeb26cdb5 | 81a483abe444 |
| 2026-11-18 | OPP-049 | approve | sourav | User 2026-11-18: 'Approve all six' | a84b219728e7 | c9616d48fa81 |
| 2026-11-18 | OPP-050 | approve | sourav | User 2026-11-18: 'Approve all six' | 4fefb8cf149d | c3994c868c3b |
| 2026-11-18 | OPP-051 | approve | sourav | User 2026-11-18: 'Approve all six' | 3ea1882b7452 | 4ad0e04ae73e |
| 2026-11-18 | OPP-052 | approve | sourav | User 2026-11-18: 'Approve all six' | 6c4bf62f2d9f | df079896b561 |
| 2026-11-18 | OPP-053 | approve | sourav | User 2026-11-18: 'Approve all six' | 81a0e9c9afc6 | 7a5048341968 |
| 2026-11-18 | OPP-054 | approve | sourav | User 2026-11-18: 'Approve all six' | 4988136c64c8 | 8d176983b9ef |
| 2026-11-18 | OPP-055 | approve | sourav | User 2026-11-18: 'Approve all three' | 680d678df9e5 | 850e7874b876 |
| 2026-11-18 | OPP-056 | approve | sourav | User 2026-11-18: 'Approve all three' | 3c622bef4be0 | 9eae534ba639 |
| 2026-11-18 | OPP-057 | approve | sourav | User 2026-11-18: 'Approve all three' | 86a7b9c2382e | 827ac7afed63 |
| 2026-11-29 | OPP-075 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 573c0f90bf1f | c0c052b43bfd |
| 2026-11-29 | OPP-065 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 6315a9307d14 | a18f5734dbc3 |
| 2026-11-29 | OPP-068 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | d8a585df7e03 | 29f8abd827cc |
| 2026-11-29 | OPP-076 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | b74ea100df8b | 2ad876d824a0 |
| 2026-11-29 | OPP-060 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | ad24af93f5c2 | 9a01b0548b72 |
| 2026-11-29 | OPP-066 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 765581887263 | b7889070a0a8 |
| 2026-11-29 | OPP-069 | approve | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 7213f2c55bc4 | febac298a313 |
| 2026-11-29 | OPP-071 | defer | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 711139aeb8a8 | 7bc361e00429 |
| 2026-11-29 | OPP-061 | defer | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 72fd72df141b | 6488461a52ba |
| 2026-11-29 | OPP-062 | defer | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | e0aff3f459ae | 500e92419880 |
| 2026-11-29 | OPP-064 | defer | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 96264b2b0880 | a38b41d3cdd4 |
| 2026-11-29 | OPP-072 | defer | sourav | User replied "Approve my picks" to the decision sheet with my leans (approve/defer per row). | 463051cf1cb1 | 6c50cb38aa90 |
| 2026-11-29 | OPP-058 | approve | sourav | User replied "Approve both" for OPP-058 and OPP-059. | 8d3a22e1ca37 | b73f3fc3c163 |
| 2026-11-29 | OPP-059 | approve | sourav | User replied "Approve both" for OPP-058 and OPP-059. | 3bf9d4452f1e | 542818962dac |
| 2026-12-08 | OPP-079 | approve | sourav | Approve 79, defer 78 | c772f897482b | 426929ad6d9b |
| 2026-12-08 | OPP-078 | defer | sourav | Approve 79, defer 78 | a5d5a1b851ea | d022948ed747 |
| 2026-12-13 | OPP-080 | approve | sourav | Approve all five | f9b6eab4efd7 | 11412d273e04 |
| 2026-12-13 | OPP-081 | approve | sourav | Approve all five | 5227b8b9de56 | 54df4bea2ee9 |
| 2026-12-13 | OPP-082 | approve | sourav | Approve all five | 1f300c5d4483 | a9eb0a0182a6 |
| 2026-12-13 | OPP-083 | approve | sourav | Approve all five | ee20608ebd86 | 08c6b76c7ebc |
| 2026-12-13 | OPP-084 | approve | sourav | Approve all five | 0b2f3622c393 | 616f2bb877ec |
| 2026-12-13 | OPP-013 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | ae6b12ebb9bd | daf67c04adcf |
| 2026-12-13 | OPP-019 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 44638038d71d | da3b93d93d26 |
| 2026-12-13 | OPP-021 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 97cae9dde395 | b81fb7ea319b |
| 2026-12-13 | OPP-022 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | a757e4042134 | 02eb297efd48 |
| 2026-12-13 | OPP-023 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | d8ac0519e5d3 | 3825e2ba6239 |
| 2026-12-13 | OPP-077 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 5f4f671c49f1 | e81a162c235f |
| 2026-12-13 | OPP-063 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 1822e85e5bb4 | 8bee5c3b91e8 |
| 2026-12-13 | OPP-029 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 715fe3918e84 | 886e50ae849d |
| 2026-12-13 | OPP-067 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 3a6fc87220a2 | e12116d23af1 |
| 2026-12-13 | OPP-073 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet) | 2e7d24512838 | d26824b1ccd3 |
| 2026-12-13 | OPP-025 | research | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | 2fb1e9ee57b2 | a2678b536cf8 |
| 2026-12-13 | OPP-025 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | 2fb1e9ee57b2 | 2cf81af84beb |
| 2026-12-13 | OPP-062 | research | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | e0aff3f459ae | 0888acf4aedf |
| 2026-12-13 | OPP-062 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | e0aff3f459ae | 59b7ba6f7fb3 |
| 2026-12-13 | OPP-071 | research | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | 711139aeb8a8 | e0bfe441637c |
| 2026-12-13 | OPP-071 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | 711139aeb8a8 | 1a12e09c8b94 |
| 2026-12-13 | OPP-064 | research | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | 96264b2b0880 | 9ff0146584f9 |
| 2026-12-13 | OPP-064 | approve | sourav | User: 'Approve Group A except 033, plus 025, 062, 071, 063, 064, 029, 067, 073' (reply to the 2026-12-13 decision sheet); reopened from Deferred | 96264b2b0880 | e7984ed7ab37 |
| 2026-12-13 | OPP-085 | approve | sourav | User: 'Approve OPP-085' (2026-12-13) | 074bbe339500 | 03640f11ca81 |
| 2026-12-13 | OPP-086 | approve | sourav | User: 'Approve 086, reject 087' (2026-12-13) | e8a73416b989 | bded33e268de |
| 2026-12-13 | OPP-087 | reject | sourav | User: 'Approve 086, reject 087' (2026-12-13) | 3a55fa59701a | ea025be6ca3c |
| 2026-12-24 | OPP-089 | approve | sourav | User: 'Approve OPP-089' (recommendation shown: start with links to the existing effect and signature maker, full shadow removal later) | 597373619cc7 | 517965075806 |
| 2026-12-24 | OPP-031 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 7fdfeda84780 | 8c2bfe957914 |
| 2026-12-24 | OPP-049 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | a84b219728e7 | 4373af2d43d4 |
| 2026-12-24 | OPP-050 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 4fefb8cf149d | 073395c40f59 |
| 2026-12-24 | OPP-051 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 3ea1882b7452 | b004c9a23fc2 |
| 2026-12-24 | OPP-052 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 6c4bf62f2d9f | 0d24103724fe |
| 2026-12-24 | OPP-054 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 4988136c64c8 | 761124157d51 |
| 2026-12-24 | OPP-057 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 86a7b9c2382e | 0521aab909f3 |
| 2026-12-24 | OPP-077 | defer | sourav | User: 'Agree to all four' (item 1: defer the eight large or low-scored ideas) | 5f4f671c49f1 | b4bb9d46e6d1 |
| 2026-12-24 | OPP-037 | defer | sourav | User: 'Agree to all four' (item 2: defer increasing PDF size, because it relies on padding files) | 9734747608b7 | 1042cea52bdb |
| 2026-12-24 | OPP-090 | approve | sourav | User: 'Approve both' (asked: approve both ideas, including the exception to the growth-plan hold on UPSC pages) | 4fe22a38a40a | 5176fd3c4897 |
| 2026-12-24 | OPP-091 | approve | sourav | User: 'Approve both' | bfdf8b2b9bf2 | 01686d1f930c |
| 2026-12-24 | OPP-093 | approve | sourav | User: 'Yes, write specs' (asked: write specs for these existing-page fixes, the listed phone, signature clean-up, content and after-download fixes) | 95994306a567 | 3fdc376c7470 |
| 2026-12-24 | OPP-094 | approve | sourav | User: 'Yes, write specs' (asked: write specs for these existing-page fixes, the listed phone, signature clean-up, content and after-download fixes) | 258949e61361 | d3f7dc5f3889 |
| 2026-12-24 | OPP-095 | approve | sourav | User: 'Yes, write specs' (asked: write specs for these existing-page fixes, the listed phone, signature clean-up, content and after-download fixes) | e467251f79ec | f8e94175f07f |
| 2026-12-24 | OPP-096 | approve | sourav | User: 'Yes, write specs' (asked: write specs for these existing-page fixes, the listed phone, signature clean-up, content and after-download fixes) | 8c810ee958de | c3e7fe42223d |
| 2026-12-24 | OPP-093 | research | sourav | Mechanical: evidence tag confidence lowered after approval to pass validation; re-recording the same decision | 4e6659ced52b | fd49b1d11098 |
| 2026-12-24 | OPP-093 | approve | sourav | User: 'Yes, write specs'. Re-recorded: only evidence-tag confidence changed (medium to low) since the first record | 4e6659ced52b | bcb15254fe52 |
| 2026-12-24 | OPP-094 | research | sourav | Mechanical: evidence tag confidence lowered after approval to pass validation; re-recording the same decision | 30a66f9ee9f3 | 9d9ddef2243f |
| 2026-12-24 | OPP-094 | approve | sourav | User: 'Yes, write specs'. Re-recorded: only evidence-tag confidence changed (medium to low) since the first record | 30a66f9ee9f3 | 49feb831d207 |
| 2026-12-24 | OPP-096 | research | sourav | Mechanical: evidence tag confidence lowered after approval to pass validation; re-recording the same decision | 09441b0dfc75 | fdbe7190cec4 |
| 2026-12-24 | OPP-096 | approve | sourav | User: 'Yes, write specs'. Re-recorded: only evidence-tag confidence changed (medium to low) since the first record | 09441b0dfc75 | 6385bbb1b541 |

## Opportunity Details

### OPP-001 — Per-size landing pages for image and signature KB limits

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** People are assumed to search for the exact limit their form states ("resize image to 20kb", "50kb", "100kb"); volume is unmeasured. [E: assumption; medium; n/a; 2026-11-17] SizeTune has one dedicated size page (20 KB) plus the home page and a signature page, [E: fact; high; repo:src/pages/resize-image-to-20kb.astro; 2026-11-17] Which limit-specific queries are unserved is not measured; the home page preselects 50 KB. [E: inference; low; ref:one preset page exists; 2026-11-17]
- **Proposed solution:** Wave 1: 3 to 5 static pages from one template (for example 100 KB for photos and 10 KB for signatures; a 50 KB page overlaps the home page, which already preselects 50 KB, so it must pass the near-duplicate gate or be skipped), each opening the tool with that limit preset. Acceptance criteria from the project's own SEO rules: a distinct preset, at least 300 unique words of target-specific guidance (the repo calls this a tripwire, not a Google requirement), its own FAQ, the near-duplicate similarity gate, a passing STRICT=1 verifier run, and manual curation of each page; otherwise merge into a guide. Wave 2 (more sizes, exam-named pages such as SSC or PAN) only after Search Console shows impressions for wave 1. [E: fact; high; repo:SEO_ARCHITECTURE.md; 2026-11-17]
- **Why it matters:** Ad revenue depends on organic landing pages. More indexable pages that match real queries is likely the cheapest way to add search surface on the existing engine (inference, not measured).
- **Evidence:** Competitors run per-KB pages: imresizer [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17] and Zamzar, which links to several KB pages (10, 20, 100, 500 KB and others) [E: fact; medium; https://www.zamzar.com/tools/resize-image-20kb/; 2026-11-17]. That shows such pages exist, not that they rank or earn. ResizePixel uses one page with presets, so it is not a per-KB example. The project's own build status lists additional preset pages as not implemented [E: fact; high; repo:BUILD_STATUS.md; 2026-11-17]. Search volume per limit is unknown [E: unknown; low; search:resize image to 20kb online; 2026-11-17].
- **Competitive context:** Parity with imresizer, Zamzar and ResizePixel; no differentiation from the pages alone. Small clone sites on free hosting also rank in the tool's search results, which suggests new sites can be indexed [E: inference; low; search:resize image to 20kb online; 2026-11-17].
- **Expected value:** More long-tail entry pages; measurable through impressions and clicks per page in Search Console after indexing. No baseline exists because the site launched 2026-11-17.
- **Effort:** S — template and content for a handful of pages on the existing tool component and verifier gates.
- **Risks:** AdSense policy says not to place ads on automatically generated content without manual review or curation [E: fact; high; https://support.google.com/publisherpolicies/answer/11112688; 2026-11-17]. Template pages with little unique content may be treated as thin or scaled content; this is an inference, and Google's spam policy was not checked [E: inference; low; ref:AdSense policy 11112688; 2026-11-17]. The project's own plan holds extra preset pages back until Search Console shows impressions, which cannot exist yet, so this opportunity overrides that rule only for a capped first wave and needs the owner's explicit agreement [E: fact; high; repo:SIZETUNE_EXECUTION_PLAN.md; 2026-11-17].
- **Dependencies:** Content that is genuinely different per page; verify:html STRICT thresholds.
- **Ratings:** user_value=3, strategic_alignment=5, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=5
- **Reviewer notes:** Review round 1: market_opportunity lowered 4 to 3 (demand unknown); capped first wave and acceptance criteria added. Round 2: business_impact lowered 4 to 3 (no volume, revenue or ranking data), tier now Consider (69); re-sourced the thin-content risk to Google's policy. The evidence supports the low cost and the risk of a capped wave, not measured demand.

### OPP-002 — Accept HEIC photos and convert them in the browser

- **Category:** feature parity
- **Source direction:** internal gap
- **Problem:** SizeTune detects HEIC and rejects it. [E: fact; high; repo:src/lib/engine/sniff.ts; 2026-11-17] The file picker only offers JPEG, PNG and WebP, and iOS often hands over a converted JPEG in that case, so how many users actually hit a dead end is unknown and untested on real iPhones. [E: fact; high; repo:src/components/tool/Dropzone.tsx; 2026-11-17] [E: unknown; low; search:iOS Photos picker HEIC to JPEG automatic conversion when accept is image/jpeg; 2026-11-17]
- **Proposed solution:** First step: test HEIC from the iPhone Photos picker, the Files app and drag-and-drop on a real device or simulator to size the problem. Then decode HEIC client-side (lazy-loaded WASM only when a HEIC file is picked), then run the existing resize pipeline and output JPEG. Optionally a standalone "HEIC to JPG" page, which is the stronger search angle if the in-tool problem turns out small.
- **Why it matters:** Removes a dead end for a large phone user group and adds a high-intent query page for ad traffic.
- **Evidence:** One forum thread on an unrelated site shows HEIC uploads rejected although the site says HEIC is supported; weak and off-topic for size limits [E: fact; low; https://forum.inaturalist.org/t/heic-files-not-being-permitted/68333; 2026-11-17]. imresizer lists HEIC among accepted formats [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17]. HEIC-to-JPG sites have a stale traffic estimate of about 1.88M visits in May 2025 [E: inference; low; search:HEIC to JPG converter traffic Similarweb heictojpg OR heic.online OR cloudconvert monthly visits; 2026-11-17].
- **Competitive context:** Parity with imresizer and many HEIC converters; client-side processing is common among them. Single-step conversion queries may be exposed to AI answers and OS-native conversion [E: hypothesis; low; https://www.tryvizup.com/blog/generative-ui-reaches-ai-overviews; 2026-11-17].
- **Expected value:** Fewer abandoned sessions for HEIC users and a new entry page. Not measurable yet because there is no baseline.
- **Effort:** M — lazy-loaded decoder, size and memory limits on phones, new error paths, tests.
- **Risks:** heic2any is MIT, last published to npm 2023-03 with a last push in 2024-04, and its bundled decoder licence is unverified; libheif-js is LGPL and bundling a WASM decoder into a single file may conflict with LGPL terms. The legal check is a blocking dependency, not a formality. [E: fact; medium; https://github.com/alexcorvi/heic2any; 2026-11-17] WASM size affects the 39 KB first-load budget unless lazy-loaded. Large HEIC files could exhaust memory on low-RAM phones; real devices are untested [E: fact; high; repo:BLOCKERS.md; 2026-11-17].
- **Dependencies:** Legal check of the decoder; limits policy for decoded pixels.
- **Ratings:** user_value=3, strategic_alignment=4, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=3
- **Reviewer notes:** Review round 1: problem premise re-tagged (picker restricts type), user_value lowered 4 to 3, confidence lowered to Low until real-device test; tier now Needs evidence.

### OPP-003 — Client-side PDF compression to a target KB

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Portals that cap PDF upload size are assumed, not evidenced: no user statement about PDF limits was found. [E: hypothesis; low; n/a; 2026-11-17] Large incumbents gate batch and large files behind accounts and paid plans. [E: fact; medium; https://www.ilovepdf.com/blog/ilovepdf-15-years-anniversary-milestones; 2026-11-17] Client-side alternatives already exist, so the gap is not client-side processing itself.
- **Proposed solution:** A "compress PDF to N KB" tool that runs entirely in the browser (render pages, recompress embedded or rasterised images, rebuild the PDF), with the same honest reporting of whether the target was reached.
- **Why it matters:** The owner wants to broaden the domain with client-side tools, and PDF compression may have larger demand than image-to-KB queries (unquantified assumption, no verified volume). [E: assumption; low; n/a; 2026-11-17] [E: fact; high; user:chat answer 2026-11-17; 2026-11-17]
- **Evidence:** ilovepdf claims 20M+ daily users, account-gated larger files and Premium (vendor claim). A previously cited volume figure was withdrawn after the source redirected to a look-alike domain; no verified volume exists. Reviews of PDF tools mention billing and file-size failures: about 11 to 13 of the first 20 iLovePDF 1-star reviews are about billing or paywall and about 1 mentions a file-size failure (small sample) [E: fact; low; https://www.trustpilot.com/review/ilovepdf.com?stars=1; 2026-11-17]. Demand for "PDF to N KB" specifically was not measured [E: unknown; low; search:compress pdf to 100kb search volume; 2026-11-17].
- **Competitive context:** Dominated by ilovepdf and Smallpdf. Client-side compress-to-KB PDF tools already exist, e.g. BentoPDF's page that says files never leave the device [E: fact; medium; https://www.bentopdf.com/compress-pdf-to-200kb; 2026-11-17], so client-side is not a moat.
- **Expected value:** Possibly a large traffic lever, but unquantified. Cheapest validation before building: ship one or two PDF-size explainer pages (for example 100 KB and 200 KB) and read Search Console impressions, or check a keyword tool for the target-KB variants.
- **Effort:** L — PDF parsing and rebuild, quality control per target, memory limits, new engine contract and tests.
- **Risks:** mupdf.js is actively released but AGPL unless a paid Artifex commercial licence is bought (cost unknown); pdf-lib is MIT with no recent release; that it does not recompress images, that client-side quality for text-heavy scans may be poor, and that competition is the strongest of any option here are inferences, not verified. mupdf.js is AGPL-3.0 with a commercial licence from Artifex. [E: fact; high; https://github.com/ArtifexSoftware/mupdf.js; 2026-11-17] Current npm release 1.28.6 on 2026-11-09. [E: fact; high; https://www.npmjs.com/package/mupdf; 2026-11-17] Evidence for target-size demand is weak.
- **Dependencies:** Legal review of library licences; PDF engine choice; OPP-005 platform work.
- **Ratings:** user_value=3, strategic_alignment=5, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=2
- **Reviewer notes:** Review round 1: unverifiable volume source withdrawn; client-side competitors added; market 5 to 4, differentiation 3 to 2. Round 2: untagged demand and portal claims re-tagged as assumption/hypothesis; user_value 4 to 3, market 4 to 3, business_impact 4 to 3; score now 63. Confidence Low: a hypothesis to validate with one or two PDF explainer pages, not a recommendation.

### OPP-004 — Ad and consent foundation for content pages

- **Category:** monetization
- **Source direction:** internal gap
- **Problem:** The owner's goal is ad revenue, but the site has no ads, no consent tool and a privacy policy that says tools are meant to stay ad-free. [E: fact; high; repo:src/pages/privacy.astro; 2026-11-17]
- **Proposed solution:** Phase 1: AdSense-ready ad slots on content pages only (guides and landing text), not on tool pages. Tool-page ads are a later, separate decision: the project's own SEO notes warn that a third-party script on a page with a file input could in principle read the selected file, and the owner's answer that tools need not stay ad-free permits ads but does not remove that risk [E: fact; high; repo:SEO_ARCHITECTURE.md; 2026-11-17]. Also add a Google-certified consent tool for EEA, UK and Switzerland visitors, matching privacy and terms updates, and CSP and verifier changes for the ad origins.
- **Why it matters:** It is the route to the owner's ad-revenue goal (other monetisation routes were not researched). Policy compliance protects the account.
- **Evidence:** AdSense restricts ads on low-value screens [E: fact; high; https://support.google.com/publisherpolicies/answer/11112688; 2026-11-17]. Ads must not sit near buttons that cause accidental clicks [E: fact; high; https://support.google.com/adsense/answer/1346295; 2026-11-17]. A certified CMP is required for personalised ads in the EEA, UK and Switzerland [E: fact; high; https://support.google.com/adsense/answer/13554020; 2026-11-17]. RPM for utility sites is unknown [E: unknown; low; search:AdSense RPM by niche utility tools sites average RPM published data; 2026-11-17].
- **Competitive context:** ResizePixel and imresizer show ads. [E: fact; medium; https://resizepixel.com/reduce-image-in-kb; 2026-11-17] The owner's earlier plan kept tools ad-free. [E: fact; high; repo:src/pages/privacy.astro; 2026-11-17]
- **Expected value:** Enables revenue, but with zero traffic today the payoff is nil until pages rank. Sequence after OPP-001 and real content. Alternatives to AdSense and their traffic minimums were not researched [E: unknown; low; search:none run on ad network alternatives; 2026-11-17]. Analytics scope is a separate decision: Search Console already measures search performance, and any extra analytics would be a small follow-up. Third-party sources suggest AdSense has no minimum-traffic rule while other networks have thresholds, but this is low-confidence and unverified. [E: inference; low; search:AdSense approval small site Mediavine Ezoic minimum traffic 2026; 2026-11-17]
- **Effort:** M — consent integration, CSP and privacy-verifier gate changes, copy and legal updates, tests.
- **Risks:** Low-value-content rejection when content is thin; ads degrade the trust message ("Nothing is uploaded") and the privacy-first selling point; verify:privacy gates intentionally forbid third-party origins and must be redesigned; legal text needs the owner's review.
- **Dependencies:** Enough real content; legal review; decision on analytics scope.
- **Ratings:** user_value=2, strategic_alignment=5, market_opportunity=3, competitive_differentiation=1, business_impact=3, implementation_feasibility=3
- **Reviewer notes:** Round 3: business_impact lowered 4 to 3 (payoff nil at zero traffic), scope narrowed to content pages first. Round 1: business_impact lowered 5 to 4 (zero traffic, unknown RPM); sequencing note and analytics baseline added; ad scripts also conflict with the 39 KB first-load budget and current privacy gates.

### OPP-005 — Multi-tool site platform (dependency note, not an option)

- **Category:** technical enablement
- **Source direction:** technology
- **Problem:** Prerequisite, not a standalone feature. The owner wants to run many tools on sizetune.com or its subdomains. Today the site is built around two image tools, with the home page being the image tool and a fixed navigation of jobs. [E: fact; high; repo:src/layouts/Base.astro; 2026-11-17]
- **Proposed solution:** Introduce a tool registry and shared tool shell (layout, upload/download components, size picker, result panel), a hub or directory page, and a documented decision on subpath versus subdomain per tool family. Make the verifier gates per-tool rather than assuming images.
- **Why it matters:** Lowers the cost of each new tool and keeps the domain coherent for search and branding.
- **Evidence:** The owner states the intent. [E: fact; high; user:chat answer 2026-11-17; 2026-11-17] Indie suites with 60-170 tools exist, so the pattern is proven but crowded [E: fact; low; https://www.indiehackers.com/post/i-got-tired-of-uploading-my-files-to-random-free-online-tools-so-i-built-129-of-them-that-never-leave-your-browser-27e58dffcb; 2026-11-17]. No sourced evidence compares subpath and subdomain for search; that is an open question [E: unknown; low; search:none run on subdomain versus subdirectory ranking; 2026-11-17]. Widened pass: Google's documentation treats both as trade-offs, and a 2018 Google statement says it sees them the same but prefers keeping content together; no data on new subdomains was found, so subdirectories are the safer default [E: fact; medium; https://www.searchenginejournal.com/google-treats-subdomains-subdirectories-john-mueller-says/254687/; 2026-11-17].
- **Competitive context:** Every incumbent is a multi-tool suite (iLoveIMG, ilovepdf, Zamzar); parity, not differentiation.
- **Expected value:** Speeds later tools (OPP-002, OPP-003, OPP-006) (inference). No direct user-visible value alone, so do the minimum refactor when the second new tool is committed rather than ahead of it.
- **Effort:** M — refactor shared components and gates without changing behaviour, plus a design decision.
- **Risks:** Over-engineering before a second tool exists; refactor risk on a green but real-device-untested site; unproven subdomain strategy.
- **Dependencies:** Owner choice of first additional tool.
- **Ratings:** user_value=2, strategic_alignment=5, market_opportunity=3, competitive_differentiation=2, business_impact=4, implementation_feasibility=4
- **Reviewer notes:** Review round 1: user_value lowered 3 to 2. Round 2: not an option for the owner to pick; presented as a dependency note attached to whichever new tool is chosen first, and not to start until a second tool is committed. Its only evidence is the owner's stated intent plus repo structure.

### OPP-006 — Bulk resize with one ZIP download

- **Category:** feature parity
- **Source direction:** competitor weakness
- **Problem:** Users with several documents (photo plus signature plus ID) must repeat the flow per file. Some competitors cap or gate batches; others offer free batches. BUILD_STATUS lists bulk processing as not implemented. [E: fact; high; repo:BUILD_STATUS.md; 2026-11-17]
- **Proposed solution:** Accept multiple files, process them with a worker queue under memory limits, and offer a ZIP download with per-file status.
- **Why it matters:** A differentiator against capped free tiers, increases session depth and the number of page views per visit.
- **Evidence:** imresizer offers a 12-image batch [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17]. about 1 of the first 20 iLoveIMG 1-star reviews mentions a batch limit of 3 files and about 1 a daily limit (small sample) [E: fact; low; https://ca.trustpilot.com/review/www.iloveimg.com?stars=1; 2026-11-17]. A builder says Squoosh lacks batch uploads [E: fact; low; https://news.ycombinator.com/item?id=46042122; 2026-11-17].
- **Competitive context:** Present in several tools, including imresizer's free batch of 12; the reviewer also reported other free uncapped client-side batch tools that were not verified here, so the "competitors cap or gate batches" premise is too broad. [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17]
- **Expected value:** Higher engagement for multi-file users; not quantified.
- **Effort:** M — queueing, memory management on phones, ZIP, UI states, tests.
- **Risks:** Memory crashes on phones (untested); form users usually need one or two files, so reach may be small.
- **Dependencies:** Real-device testing.
- **Ratings:** user_value=3, strategic_alignment=3, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=3
- **Reviewer notes:** Review round 1: differentiation lowered 3 to 2; review counts harmonised and tagged low.
- **Feature research (2026-11-17), "Bulk Image Compressor" request:** Squoosh's multi-file request (#301) has 115 reactions and was closed in 2020 with a pointer to its CLI. [E: fact; medium; https://github.com/GoogleChromeLabs/squoosh/issues/301; 2026-11-17] A later request (#1406) is open with about 58 reactions and forks built. [E: fact; medium; https://github.com/GoogleChromeLabs/squoosh/issues/1406; 2026-11-17] Free in-browser or uncapped bulk tools already exist (BIRME, and imresizer's 12-file batch), so the unproven gap is per-file KB targeting in a batch; TinyPNG's limit and BIRME's claim are vendor-sourced. Autocomplete suggests bulk compression to 20, 50 and 100 KB. [E: inference; low; search:suggestqueries.google.com bulk image compressor; 2026-11-17] TinyPNG caps free batches at 20 images of 5 MB. [E: fact; medium; https://tinypng.com; 2026-11-17] This supports demand for batch KB targeting more than before; no volumes exist. Scope proposal: batch compress or resize to a per-file KB target with ZIP output.

### OPP-007 — Evaluate whether WASM encoders improve quality at tiny KB targets

- **Category:** differentiation
- **Source direction:** internal gap
- **Problem:** At small targets the engine pins quality near q60 and shrinks pixels, and Safari encoder output sizes vary from 1 to 7 times Chrome's, so results can look softer than needed and differ by browser. [E: fact; high; repo:BLOCKERS.md; 2026-11-17]
- **Proposed solution:** Evaluate lazy-loaded WASM JPEG/WebP encoders (for example MozJPEG through jSquash) to hit target sizes with better quality and consistent output across browsers, behind the existing engine contract and verification of real bytes.
- **Why it matters:** Output quality at 20 KB is the core promise, so better results might improve retention and word of mouth. The link to ad revenue is indirect and unproven; the premise that current results are softer than needed is a hypothesis. [E: hypothesis; low; n/a; 2026-11-17] Consistent output across browsers is an untested inference. Existing quality samples use synthetic and landscape images only, so their SSIM figures are not a quality verdict. [E: fact; high; repo:QA/QUALITY_SAMPLES.md; 2026-11-17]
- **Evidence:** The project records the pinned-quality behaviour [E: fact; high; repo:QA/QUALITY_SAMPLES.md; 2026-11-17] and the Safari size variance [E: fact; high; repo:BLOCKERS.md; 2026-11-17]. jSquash packages Squoosh codecs and is Apache-2.0 with a 2026-01-05 push [E: fact; high; https://github.com/jamsinclair/jSquash; 2026-11-17]. Users complain about blur at small targets in one app's reviews [E: fact; low; https://apps.apple.com/us/app/image-compressor-mb-to-kb/id6477852307; 2026-11-17]. Quality on real portraits has never been judged by a human [E: fact; high; repo:BLOCKERS.md; 2026-11-17].
- **Competitive context:** Squoosh uses the same codecs, and a WASM MozJPEG exact-KB tool already exists [E: fact; low; https://dev.to/dhaval_sisodiya_ba4f090f4/compress-images-to-an-exact-kb-size-offline-with-react-wasm-mozjpeg-live-demo-4jba; 2026-11-17]. How SizeTune's output compares with competitors was never measured, so the premise that results look softer than needed is untested.
- **Expected value:** Sharper results at the same size and fewer "too blurry" outcomes; measure by SSIM on a real-photo set and a human review.
- **Effort:** L — encoder integration, bundle size and memory budget, cross-browser tests, retuning the search.
- **Risks:** WASM weight could undo the 39 KB first-load advantage; codec licences unverified; real photos needed to prove the gain, and the owner's human quality review is still pending.
- **Dependencies:** Gate: complete the owner's human quality review (BLOCKERS H10) and a quality benchmark against two competitors on real photos before any build. Also a legal check of codec licences and real-device tests.
- **Ratings:** user_value=3, strategic_alignment=3, market_opportunity=3, competitive_differentiation=2, business_impact=2, implementation_feasibility=3
- **Reviewer notes:** Round 3: business_impact lowered 3 to 2 (link to ad revenue indirect and unproven), score 54, now Backlog until the benchmark and human review exist. Review round 1: differentiation lowered 4 to 3. Round 2: retitled as an evaluation; user_value 4 to 3, strategic 4 to 3, differentiation 3 to 2 (Squoosh and an existing WASM MozJPEG tool use the same codecs); confidence Low until a benchmark and the owner's human quality review show a real gap. Score 57.

### OPP-008 — Passport and visa photo maker with size specs

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Applicants need photos that meet pixel size, head position, background and KB limits. Passport-photo sites exist; whether SizeTune users need a combined tool is unproven.
- **Proposed solution:** A crop and background tool with country or exam presets and a KB target, all client-side.
- **Why it matters:** High-intent queries adjacent to the existing audience.
- **Evidence:** imresizer's navigation lists passport and visa tools [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17]. The PassportPhotoSnap page cited earlier is its signature tool and does not show passport features. Direct user requests were not found [E: unknown; low; search:visa passport photo upload file size forum; 2026-11-17]. On-device background removal exists but the main library is AGPL [E: hypothesis; low; https://github.com/imgly/background-removal-js; 2026-11-17].
- **Competitive context:** Incumbents (PhotoAid, Canva) and many small sites.
- **Expected value:** Unknown.
- **Effort:** L — face and head alignment, background replacement, presets maintenance.
- **Risks:** Spec accuracy liability if a photo is rejected; AGPL or heavy models; presets drift.
- **Dependencies:** Demand evidence.
- **Ratings:** user_value=3, strategic_alignment=3, market_opportunity=3, competitive_differentiation=1, business_impact=3, implementation_feasibility=2
- **Reviewer notes:** Review round 1: fails the admission test (no evidence of user problem or value). Kept as Discovered so it is not rediscovered; not presented and not counted among scored options.
- **Feature research (2026-11-17):** Visafoto already offers a KB-size option with an acceptance guarantee, and a free tool cannot match that. [E: fact; low; https://www.visafoto.com; 2026-11-17] A common browser background-removal library is AGPL-3.0 and a common model is non-commercial, so permissive options need checking. [E: fact; medium; https://api.github.com/repos/imgly/background-removal-js; 2026-11-17] Wrong specs create liability (inference). [E: inference; medium; https://www.uniquephoto.com/community/qa/why-can-a-passport-style-photo-pass-the-state-department-photo-tool-but-still-be-rejected-by-uscis-upload; 2026-11-17] Visafoto's refund promise and the liability risk are why a free tool cannot offer the same guarantee (inference). Differentiation lowered 2 to 1 (score 52, Backlog); the owner asked about this idea, but the evidence does not support recommending it now.

### OPP-009 — Serve minimum-size forms when the source is too small

- **Category:** UX improvement
- **Source direction:** competitive gap
- **Problem:** Some forms require a minimum size as well as a maximum. SizeTune raises quality to reach a minimum but never pads, so a small source image may end below the minimum with a "below minimum" result. [E: fact; high; repo:BUILD_STATUS.md; 2026-11-17]
- **Proposed solution:** Offer a clearly explained optional path for these cases (for example allow enlarging pixels, or an explicit "pad metadata" opt-in with a warning), and a content page for "increase image size to N KB".
- **Why it matters:** Captures searches and users that competitors serve with separate tools.
- **Evidence:** imageonline.io pads to reach its minimum [E: fact; medium; https://imageonline.io/resize-signature/; 2026-11-17] and imresizer has a separate increase-size tool [E: fact; medium; https://imresizer.com/resize-photo-to-20kb; 2026-11-17]. No user statement asking for a minimum-KB tool was found [E: unknown; low; search:increase image size to minimum KB form upload forum; 2026-11-17].
- **Competitive context:** Competitors serve it, sometimes by padding, which SizeTune deliberately rejected.
- **Expected value:** Unknown; hypothesis only.
- **Effort:** S — mostly copy and an opt-in path; padding conflicts with a standing project decision.
- **Risks:** Padding contradicts the project's "no padding" rule; some portals may reject padded files.
- **Dependencies:** Owner decision on the padding policy.
- **Ratings:** user_value=3, strategic_alignment=3, market_opportunity=2, competitive_differentiation=3, business_impact=2, implementation_feasibility=4
- **Reviewer notes:** Added after review round 1 (reviewer finding 19). Hypothesis; fails the evidence test for a recommendation.

### OPP-010 — Localised pages for other languages

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** The owner allows other languages and one competitor offers many, but no evidence shows demand by language. The repo holds Hindi and hreflang back. [E: fact; high; repo:SEO_ARCHITECTURE.md; 2026-11-17]
- **Proposed solution:** Add translated tool and guide pages for a chosen language with hreflang, only after demand evidence for that language.
- **Why it matters:** Could widen organic reach for the same engine without a backend.
- **Evidence:** ResizePixel's language menu shows 15 languages [E: fact; medium; https://resizepixel.com/reduce-image-in-kb; 2026-11-17]. Widened pass: docset.in and photoresizer.in offer Hindi, so a bilingual competitor set exists [E: fact; high; https://photoresizer.in/; 2026-11-17]. No demand data per language [E: unknown; low; search:resize image to KB search volume by language; 2026-11-17].
- **Competitive context:** At least one competitor offers multiple languages.
- **Expected value:** Unknown.
- **Effort:** L — translation quality, hreflang, maintenance of every page in each language.
- **Risks:** Low-quality translations count as thin content; maintenance multiplies per language.
- **Dependencies:** Demand evidence for a specific language; OPP-001 outcomes.
- **Ratings:** user_value=3, strategic_alignment=3, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=2
- **Reviewer notes:** Added after review round 1 (reviewer finding 17). Hypothesis only.

### OPP-011 — Exam-form preset pack with a pixel, KB and file-type compliance check

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Applicants must satisfy several rules at once (KB range, pixel size, file type), and published exam rules differ between sites. One applicant's signature at the right size was still rejected as invalid, cause unknown. [E: fact; low; https://www.careers360.com/question-why-is-my-jee-form-saying-that-signature-jpg-is-not-valid-despite-correct-size-24kb-its-the-same-with-my-category-certificate-pdf-too-uploaded-size-286kb-but-my-photo-was-uploaded-successfully-kindly-answer-this-asap; 2026-11-17] Sources disagree on SSC dimensions. [E: inference; low; https://truejobs.co.in/blog/government-exam-photo-signature-upload-2026; 2026-11-17]
- **Proposed solution:** A small, hand-maintained preset list (for example SSC, UPSC, NEET photo and signature) that fills KB range and pixel size in the existing tool, plus a result check that shows pass or fail per rule, with a "last verified" date and a link to the official notice. Starts as part of OPP-001's later wave rather than before it.
- **Why it matters:** Exam-named queries recur in autocomplete [E: inference; low; search:suggestqueries.google.com ssc photo size; 2026-11-17], and the strongest clone already offers presets and a compliance check [E: fact; medium; https://photoresizer.in/; 2026-11-17].
- **Evidence:** SizeTune has crop, pixel fields, minimum KB and format choice but no presets or compliance check. [E: fact; high; repo:src/components/SignatureTool.tsx; 2026-11-17] docset.in carries per-exam presets. [E: fact; medium; https://docset.in/resize/ssc-cgl; 2026-11-17] onlineresult.in carries an SSC preset. [E: fact; medium; https://www.onlineresult.in/tools/exam-photo-resizer?preset=ssc; 2026-11-17] photoresizer.in lists exam chips. [E: fact; medium; https://photoresizer.in/; 2026-11-17]
- **Competitive context:** Parity with photoresizer.in, docset.in and onlineresult.in; a verified and dated preset list is the only possible edge, and it costs upkeep.
- **Expected value:** Unknown; no volumes. Depends on OPP-001 wave 1 results.
- **Effort:** M — preset data, check UI, content, and a maintenance process.
- **Risks:** Wrong presets cause rejected applications and liability; exam rules change each cycle; thin template pages (Google's scaled-content and doorway policies). [E: fact; high; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17]
- **Dependencies:** OPP-001 wave 1; an owner process for verifying presets against official notices.
- **Ratings:** user_value=3, strategic_alignment=4, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=4
- **Reviewer notes:** Widened-pass review (independent agent): evidence split into one source per tag; no rating changes. Confidence Low; depends on OPP-001 wave 1.
- **New evidence, 2026-12-24 (re-opened for a decision after the 2026-11-17 deferral):** ExamMint, whose domain was registered on 2025-11-13, [E: fact; high; https://rdap.org/domain/exammint.in; 2026-12-24] states that its exam photo resizer earned 3,000,354 Google clicks from 2025-11-22 to 2026-11-17, 99.79% from India, average position 4.42. [E: fact; low; https://exammint.in/about/; 2026-12-24] That is self-published and unaudited. Its resizer lists 140 addresses, mostly one per exam. [E: fact; high; https://resizer.exammint.in/sitemap-index.xml; 2026-12-24] Eight sampled pages were 0.62 similar on average, so the method carries the doorway risk recorded above. [E: fact; medium; https://resizer.exammint.in/ibps; 2026-12-24] Autocomplete lists "resizer" wording for IBPS, SSC, NEET, UPSC and RRB. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&gl=in&q=ibps%20photo%20resizer; 2026-12-24]
- **Limits of that evidence, 2026-12-24:** The same page reports a peak of 68,954 clicks on 19 September and 4,803 on 17 November, and 1.7 million of the clicks in the last 90 days, so demand is strongly seasonal. [E: fact; low; https://exammint.in/about/; 2026-12-24] It covers far more exams than three and had a year's start. It shows demand, not that a new site with three tools can win.
- **Recommendation, 2026-12-24:** Keep deferred. Test exam demand with the single UPSC page in OPP-090 first; reopen for bank exams if Search Console shows that page earning exam-name impressions. GATE 2027 registration has closed, so it is not a candidate before mid-2027. The IBPS address in the project's spec table now returns an empty file and needs a new official source.
- **Suggested ratings if reopened, 2026-12-24:** user_value=4, strategic_alignment=4, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=3 (score 66, Low confidence). The recorded score and status are unchanged.

### OPP-012 — Client-side image format converters (WebP and PNG to JPG)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Portals are assumed to accept JPG only, so applicants would need a conversion; this is an assumption with no user evidence. [E: assumption; low; user:none found, owner direction to broaden tools; 2026-11-17] SizeTune already accepts and outputs JPEG, PNG and WebP but has no dedicated converter pages. [E: fact; high; repo:src/components/tool/Dropzone.tsx; 2026-11-17]
- **Proposed solution:** Static pages such as "WebP to JPG" that reuse the existing engine (canvas) for the formats it already accepts. AVIF is out of scope: the engine detects and rejects AVIF today, and accepting it would depend on browser support. [E: fact; high; repo:src/lib/engine/sniff.ts; 2026-11-17]
- **Why it matters:** Cheap extra entry pages and a first step toward a multi-tool site (the owner's direction).
- **Evidence:** iLoveIMG ranks first for "webp to jpg" at an estimated 201K searches in India (Semrush, low confidence). [E: inference; low; https://www.semrush.com/website/iloveimg.com/overview/; 2026-11-17] SizeTune's output picker offers JPEG, PNG, WebP and Auto. [E: fact; high; repo:src/components/tool/FormatPicker.tsx; 2026-11-17]
- **Competitive context:** Extreme: iLoveIMG and many converters; no differentiation beyond no-upload, which is common.
- **Expected value:** Unknown; competition makes ranking uncertain.
- **Effort:** S — pages and copy on the existing engine.
- **Risks:** Doorway or thin pages; AdSense low-value policy; weak intent match with the KB-resizing brand.
- **Dependencies:** OPP-001 outcome (proof that such pages get indexed); OPP-005 if many tools follow.
- **Ratings:** user_value=2, strategic_alignment=4, market_opportunity=3, competitive_differentiation=1, business_impact=3, implementation_feasibility=5
- **Reviewer notes:** Widened-pass review (independent agent): premise re-tagged as assumption, AVIF removed from scope (engine rejects it), evidence re-cited. Confidence Low; the Semrush figure is a competitor keyword estimate, not evidence of a user problem. Kept at Under Evaluation but not presented as an option.
- **Feature research (2026-11-17), "Bulk Image Converter" request:** BIRME converts in the browser with ZIP (vendor claim). [E: fact; low; https://www.birme.net; 2026-11-17] That batch conversion is commoditised is my inference. [E: inference; low; https://www.birme.net; 2026-11-17] HEIC input stays out of scope while OPP-002 is deferred (decoder licences are an unverified legal check). Bulk mode would depend on OPP-006.

### OPP-013 — Client-side image-to-PDF and JPG-to-PDF

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Forms are assumed to want a document as PDF, forcing applicants to convert a photo or scan; no user evidence was found. [E: assumption; low; user:none found, owner direction to broaden tools; 2026-11-17] Demand is unmeasured.
- **Proposed solution:** An in-browser image-to-PDF tool (select images, order, output size note) built on pdf-lib (MIT) with the existing resize step before embedding, no upload.
- **Why it matters:** "jpg to pdf" is a large keyword at iLovePDF: about 7.5M estimated searches in an India-filtered Semrush table (a search-volume estimate, not visits; low confidence). [E: inference; low; https://www.semrush.com/website/ilovepdf.com/overview/; 2026-11-17] It is simple and permissive-licensed, unlike PDF compression, and pairs with the KB tool.
- **Evidence:** pdf-lib is MIT; its last release is reported as 2021 (unconfirmed). [E: inference; medium; https://github.com/Hopding/pdf-lib; 2026-11-17] "jpg to pdf under 1mb" appears in autocomplete. [E: inference; low; search:suggestqueries.google.com compress pdf to 100kb; 2026-11-17]
- **Competitive context:** Extreme (iLovePDF, Smallpdf and many client-side tools); not a differentiator.
- **Expected value:** Unknown. It does not validate demand for compress-to-KB PDFs (OPP-003); sequencing with OPP-003 Phase 0 is an owner decision.
- **Effort:** M — new engine path, page ordering UI, memory limits, tests, verifier changes.
- **Risks:** Crowded; unmaintained library; verifier and privacy gates assume images only (see OPP-005).
- **Dependencies:** OPP-005 once a second tool is committed; OPP-003's Phase 0 result.
- **Ratings:** user_value=2, strategic_alignment=4, market_opportunity=3, competitive_differentiation=1, business_impact=3, implementation_feasibility=3
- **Reviewer notes:** Widened-pass review (independent agent): differentiation lowered 2 to 1 (own text says not a differentiator), feasibility lowered 4 to 3 (new engine path, unmaintained library, verifier gates assume images), user_value lowered 3 to 2 (no user evidence). Score recomputed.

### OPP-014 — Image rotator and flipper

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Some photos appear sideways or mirrored before upload. The complaint exists in developer-side articles; no applicant-specific complaint was found. [E: hypothesis; low; n/a; 2026-11-17] SizeTune's engine already applies EXIF orientation when decoding. [E: fact; high; repo:src/lib/engine/env.ts; 2026-11-17]
- **Proposed solution:** A rotate (90, 180, 270) and flip page on canvas, with a link into the KB resizer.
- **Why it matters:** Cheap extra entry page and part of a multi-tool site; autocomplete shows "rotate image online" queries. [E: inference; low; https://suggestqueries.google.com/complete/search?client=firefox&q=rotate%20image; 2026-11-17]
- **Evidence:** Free incumbents (iLoveIMG, Img2go, Adobe Express) hold the head term. [E: fact; medium; https://www.img2go.com/rotate-image; 2026-11-17] OS viewers and phone galleries rotate natively (not sourced). [E: assumption; low; n/a; 2026-11-17] Browsers apply EXIF orientation by default. [E: fact; high; https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap; 2026-11-17]
- **Competitive context:** Extreme and free; no differentiation beyond no-upload.
- **Expected value:** Unknown; likely low-value filler, as the research agent concluded.
- **Effort:** S — canvas rotation and a page.
- **Risks:** Thin or doorway page; JPEG re-encoding quality loss; weak brand fit.
- **Dependencies:** OPP-005 if tools multiply.
- **Ratings:** user_value=2, strategic_alignment=3, market_opportunity=3, competitive_differentiation=1, business_impact=2, implementation_feasibility=5
- **Reviewer notes:** Feature-research review (independent agent): fails the admission test (hypothesis problem, no applicant complaint, engine already applies EXIF orientation); returned to Discovered. Backlog tier.

### OPP-015 — "Will this file pass?" image checker (format, KB, pixels, type)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Upload systems reject files whose real type differs from the extension or whose size or pixels fall outside rules; reports exist but are vendor articles and unopened support-thread snippets. [E: fact; low; search:photo upload rejected invalid file format jpg actually png webp heic; 2026-11-17] One applicant's correctly sized signature was still rejected as invalid. [E: fact; low; https://www.careers360.com/question-why-is-my-jee-form-saying-that-signature-jpg-is-not-valid-despite-correct-size-24kb-its-the-same-with-my-category-certificate-pdf-too-uploaded-size-286kb-but-my-photo-was-uploaded-successfully-kindly-answer-this-asap; 2026-11-17]
- **Proposed solution:** A page where a user picks a file and, optionally, enters a form's rules (KB range, pixel range, type); the tool shows real format (magic bytes), dimensions, size and pass or fail per rule, with a one-click link to the resizer. Overlaps the compliance-check part of the deferred OPP-011; this version is generic and rule-entry based, so it needs no maintained exam preset list.
- **Why it matters:** The only angle that ties to SizeTune's audience; keeps users on the site.
- **Evidence:** Existing generic checkers are EXIF viewers or type detectors [E: fact; medium; https://www.metadata2go.com; 2026-11-17]; photoresizer.in already offers a compliance checker next to exam presets, so the rule-check angle is not clear of competition. [E: fact; medium; https://photoresizer.in/; 2026-11-17] SizeTune already reads headers for dimensions and orientation. [E: fact; high; repo:src/lib/engine/header.ts; 2026-11-17] Autocomplete shows "check image format" and "check image dimensions" queries, but "is my image a real jpeg" is thin (ordering only). [E: inference; low; https://suggestqueries.google.com/complete/search?client=firefox&q=check%20image%20format; 2026-11-17]
- **Competitive context:** Many small and mid-size checkers exist; exif.tools says it processes files in the browser (vendor claim, page not verified). [E: fact; low; https://exif.tools; 2026-11-17] OS tools show type, dimensions and size natively for desktop users.
- **Expected value:** Unknown; entry pages for checker queries and better result pages for the resizer.
- **Effort:** M — rule input UI, reuse of header and sniff code, content, tests.
- **Risks:** Weak demand evidence; DPI is often missing from files; a checker cannot know a portal's hidden rules (pass here, fail there). Overlap with OPP-011.
- **Dependencies:** Decision on OPP-011; DPI field availability unverified.
- **Ratings:** user_value=3, strategic_alignment=4, market_opportunity=2, competitive_differentiation=2, business_impact=3, implementation_feasibility=4
- **Reviewer notes:** Feature-research review (independent agent): differentiation lowered 3 to 2 (photoresizer.in already has a compliance checker); score 60. Fails the admission test as a standalone option: the problem evidence is the same anecdote as the deferred OPP-011 plus unopened search snippets. Returned to Discovered and tied to the OPP-011 decision; revisit with OPP-011. DPI would be new code (header.ts reads dimensions and orientation only), so effort M assumes that.

### OPP-016 — Social media (Instagram, LinkedIn, YouTube) image resizers

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Creators need images in platform sizes; only a few independent complaints were found (one 2019 thread). [E: fact; low; https://community.adobe.com/questions-712/frustrated-instagram-upload-dimensions-1076234; 2026-11-17]
- **Proposed solution:** A few preset modes (crop, pad, blur-background fit) on the existing engine, at most 3 to 5 pages, not one per size.
- **Why it matters:** Wider audience and ad topics; a byte-target overlap exists for YouTube thumbnails (2 MB on mobile, 50 MB on desktop). [E: fact; medium; https://support.google.com/youtube/answer/72431; 2026-11-17]
- **Evidence:** Canva, Kapwing and Adobe Express offer free resizers. [E: fact; low; https://www.kapwing.com/resize-image; 2026-11-17] Autocomplete order suggests size-lookup intent over resizer intent (weak proxy). [E: inference; low; https://suggestqueries.google.com/complete/search?client=firefox&q=linkedin%20banner%20size; 2026-11-17] Third-party specs conflict and YouTube's cap changed within a year, so presets need upkeep. [E: inference; medium; https://blog.youtube/news-and-events/youtube-updates-october-2025/; 2026-11-17]
- **Competitive context:** Free tools from large brands and many thin clones.
- **Expected value:** Unknown; likely low and off-brand.
- **Effort:** S — presets and fit modes.
- **Risks:** Doorway or scaled-content policy for many near-identical pages [E: fact; high; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17]; spec upkeep; brand dilution.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=2, strategic_alignment=2, market_opportunity=3, competitive_differentiation=1, business_impact=2, implementation_feasibility=5
- **Reviewer notes:** Feature-research review (independent agent): fails the admission test (one 2019 thread, off-brand audience); returned to Discovered. Backlog tier.

### OPP-017 — Favicon and app icon generator

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Developers and designers need icon sets from one image; free tools and CLIs already do it. [E: fact; medium; https://github.com/ionic-team/capacitor-assets; 2026-11-17]
- **Proposed solution:** One tool with favicon and app-icon modes (ICO, PNG set, web manifest, ZIP), client-side, not two separate near-duplicate pages. [E: hypothesis; low; n/a; 2026-11-17]
- **Why it matters:** Adds a tool with steady search interest ("favicon generator" appears in autocomplete). [E: inference; low; https://suggestqueries.google.com/complete/search?client=firefox&q=favicon+generator; 2026-11-17]
- **Evidence:** realfavicongenerator.net leads (Semrush estimate of 556,300 visits in September 2026, low confidence). [E: inference; low; https://de.semrush.com/website/realfavicongenerator.net/overview/; 2026-11-17] Apple's guidelines specify a 1024 px layout size for its main platforms and say the system scales down; that per-size sets are legacy is an inference, and Android and PWA icon rules were not covered by that page. [E: inference; medium; https://developer.apple.com/design/human-interface-guidelines/app-icons.md; 2026-11-17] The audience is developers, who an ad vendor claims block ads heavily (a vendor claim; no RPM was found). [E: fact; low; https://carbonads.net/blog/developer-advertising-guide-2026; 2026-11-17]
- **Competitive context:** Long-established incumbents and free CLIs.
- **Expected value:** Unknown and probably low ad yield.
- **Effort:** M — ICO encoding, ZIP (fflate, MIT), adaptive-icon and Apple variants are harder than plain resizing. [E: inference; low; https://github.com/101arrowz/fflate; 2026-11-17]
- **Risks:** Crowded; developer audience mismatch with SizeTune; spec churn.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=3, strategic_alignment=2, market_opportunity=3, competitive_differentiation=1, business_impact=2, implementation_feasibility=4
- **Reviewer notes:** Feature-research review (independent agent): fails the admission test (no user problem evidence for a standalone favicon tool; developer audience); returned to Discovered. Backlog tier.

### OPP-018 — Print-unit and DPI controls (cm, inch, mm plus KB)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** SizeTune offers pixel fields and a KB target; a search of src for dpi, cm and inch found no print-unit or DPI control. [E: inference; medium; search:grep dpi cm inch under repo src; 2026-11-17] That forms ask for sizes in cm or mm is inferred from autocomplete, which returns "resize image in cm and kb", with "and dpi" and "and pixel" variants and "change dpi of image online". [E: inference; low; https://suggestqueries.google.com/complete/search?client=firefox&q=resize+image+in+cm+and+kb; 2026-11-17]
- **Proposed solution:** A unit selector (px, cm, mm, inch) with a DPI field on the existing tool and a DPI changer that writes the JFIF or pHYs tag. Exact-size crop for passport sizes stays with OPP-008 and size pages with OPP-001.
- **Why it matters:** Extends the core engine instead of adding a new one, and matches the exam and passport traffic the site already targets.
- **Evidence:** A page-one read for "35mm x 45mm" crop showed small tools (imresizer, visafoto, passport-photo.online) and pages.dev clones, no giants (a US-only search tool, not a real Google SERP). [E: inference; low; search:crop image to 35mm x 45mm; 2026-11-17] imresizer has a page per format and exam sites also rank. [E: inference; low; search:resize image in cm and kb; 2026-11-17]
- **Competitive context:** imresizer entrenched; exam-site tools present; many clones.
- **Expected value:** Unknown; plausible long-tail entries, volumes unmeasured.
- **Effort:** S
- **Risks:** Overlaps OPP-001 and OPP-008; DPI is metadata only and some portals check pixels, not DPI.
- **Dependencies:** OPP-001 outcome; OPP-005 if pages multiply.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): problem claim split into fact and inference; exact-size crop removed (overlaps OPP-008); strategic_alignment 5 with no evidence lowered; score recomputed.

### OPP-019 — PDF page tools: merge, split, extract pages, rotate, page numbers

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Users need small PDF edits for form submissions; this is an assumption, no user statement was gathered. [E: assumption; low; search:no user statement found on PDF page-edit needs; 2026-11-17] Autocomplete shows "merge pdf online", "split pdf", "extract pages from pdf", and "add page numbers to pdf from specific page". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+page+numbers+to+pdf+from+specific+page; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** A small set of page-level PDF tools on pdf-lib (merge, split, extract, rotate, page numbers), in the browser, one tool per distinct job.
- **Why it matters:** PDF is a large tool category and the head terms are held by giants, but long-tail jobs such as page numbers from a given page showed a mixed SERP with small tools.
- **Evidence:** A page-one read for the page-numbers phrase listed Adobe, Smallpdf and pdf4me next to many small and AI-built tools. [E: inference; low; search:add page numbers to pdf from specific page; 2026-11-17] pdf-lib is MIT but last pushed 2024-07-17; the @cantoo/pdf-lib fork is MIT and pushed 2026-09-11. [E: fact; high; https://api.github.com/repos/Hopding/pdf-lib; 2026-11-17] [E: fact; high; https://api.github.com/repos/cantoo-scribe/pdf-lib; 2026-11-17]
- **Competitive context:** Extreme at the head (iLovePDF, Smallpdf); mixed on long-tail variants.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Sequencing with OPP-003 Phase 0 is an open owner decision; encrypted-PDF and large-file memory limits unverified; verifiers assume images (OPP-005).
- **Dependencies:** OPP-005; OPP-003 Phase 0 result.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=4
- **Reviewer notes:**  Independent review (round 6): fails admission (assumption only, source mislabelled as user:). Returned to Discovered; consider only as a cluster with OPP-003 after its Phase 0.

### OPP-020 — PDF to JPG or PNG with a KB target

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** People convert PDF pages to images and then must meet a KB limit; autocomplete shows "pdf to jpg converter 100 kb" and "200 kb" variants. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pdf+to+jpg+converter+100+kb; 2026-11-17]
- **Proposed solution:** Render PDF pages with pdf.js (Apache-2.0) in a worker, then run the existing KB engine on each page image, with ZIP download for several pages.
- **Why it matters:** Combines a high-volume conversion with SizeTune's one differentiator, the KB target.
- **Evidence:** Page one for the KB phrases included mid-size and small marketing sites (wondershare, WPS, 11zon, duplichecker, examdetail). [E: inference; low; search:pdf to jpg converter 100 kb; 2026-11-17] pdf.js is Apache-2.0 and active; its worker file must be self-hosted. [E: fact; high; https://api.github.com/repos/mozilla/pdf.js; 2026-11-17]
- **Competitive context:** Many converters; the KB target combination is less common (inference).
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Large PDFs on low-memory phones; verifier changes; sequencing with OPP-003.
- **Dependencies:** OPP-006 (ZIP code), OPP-005.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=3
- **Reviewer notes:**  Independent review (round 6): strategic_alignment lowered 5 to 4; passes admission.

### OPP-021 — Image metadata (EXIF) remover

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** People want location and device data removed from photos before sharing; autocomplete shows "remove exif data from photo online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=remove+exif+data+from+photo+online; 2026-11-17]
- **Proposed solution:** Strip EXIF and other metadata in the browser (segment strip or re-encode) and offer a link to the KB resizer.
- **Why it matters:** Cheap, privacy-aligned with the site's no-upload message, and cheap to add.
- **Evidence:** Page one mixed established tools (ezgif, cloudinary, compresto) with small ones (pixelpeeper, tooljunction, trustmyip, imageonline.io). [E: inference; low; search:remove exif data from photo online; 2026-11-17]
- **Competitive context:** Mixed; no clear giant.
- **Expected value:** Unknown; likely low.
- **Effort:** S
- **Risks:** Thin page risk; canvas re-encode loses quality, segment stripping is more work.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=2,strategic_alignment=4,market_opportunity=3,competitive_differentiation=1,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): user_value lowered 3 to 2 (one autocomplete query); cluster-only. Cluster rule (review): build as one distinct workbench per family; no per-keyword, per-university, per-currency or per-variant pages. This is an acceptance gate for any spec.

### OPP-022 — Canvas image-edit mini-tools (watermark, add text, blur or pixelate, circle crop, grayscale, side-by-side)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Everyday edits that people search for; autocomplete returns "add watermark to photo online free", "add text to image online free no watermark", "blur face in photo online free", "crop image to circle", "join two images side by side online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+watermark+to+photo+online+free; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** A single canvas-based engine delivering three to five distinct tools (not one page per variant), each with its own guidance and output options.
- **Why it matters:** One shared engine, many entry points, and the owner wants breadth.
- **Evidence:** Demand is autocomplete only; SERPs were not checked. [E: unknown; low; search:not checked for these phrases; 2026-11-17]
- **Competitive context:** Many free editors (Canva, Adobe Express, Kapwing).
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Doorway and scaled-content policy if pages are near-identical. [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-17] Weak differentiation.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=3,competitive_differentiation=1,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): evidence is unchecked and leans on the breadth strategy; admitted only as a cluster of three to five distinct tools. Cluster rule (review): build as one distinct workbench per family; no per-keyword, per-university, per-currency or per-variant pages. This is an acceptance gate for any spec.

### OPP-023 — Instagram grid splitter

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Creators split one image into tiles for an Instagram grid; autocomplete shows "split image into 9 squares for instagram". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=split+image+into+9+squares+for+instagram; 2026-11-17]
- **Proposed solution:** Slice an image into 3, 6 or 9 tiles in the browser and download a ZIP, reusing the ZIP code from OPP-006.
- **Why it matters:** Page-one read shows no search giants, and it reuses engine and ZIP code.
- **Evidence:** Page one for the phrase listed bundle.social, storrito, unilink and similar small or brand tools plus blogs. [E: inference; low; search:split image into 9 squares for instagram; 2026-11-17]
- **Competitive context:** Small tools and social-media brands.
- **Expected value:** Unknown; likely low and off-brand.
- **Effort:** S
- **Risks:** Brand fit with a KB tool is weak; the audience is creators.
- **Dependencies:** OPP-006 (ZIP code), OPP-016.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): fails admission (off-brand, depends on OPP-016 which is itself weak). Returned to Discovered.

### OPP-024 — Image to text (OCR) in the browser

- **Category:** product extension
- **Source direction:** technology shift
- **Problem:** Users extract text from screenshots and scans; autocomplete shows "image to text converter". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+text+converter; 2026-11-17]
- **Proposed solution:** tesseract.js with self-hosted worker, core WASM and language data, English first and then a few languages, in the browser.
- **Why it matters:** Large keyword family with many languages; the shared client-side engine keeps files private.
- **Evidence:** tesseract.js is Apache-2.0, last pushed 2026-05-17; tessdata_fast is Apache-2.0; defaults load from a CDN so every path must be self-hosted. [E: fact; high; https://api.github.com/repos/naptha/tesseract.js; 2026-11-17] [E: fact; high; https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md; 2026-11-17] The WASM and language-file sizes were not found. [E: unknown; low; search:tesseract.js core wasm size; 2026-11-17]
- **Competitive context:** Likely strong incumbents (not SERP-checked).
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Heavy downloads on mobile data; accuracy on photos and handwriting; first-load budget must not grow.
- **Dependencies:** OPP-005; real-device memory test.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=3
- **Reviewer notes:**  Independent review (round 6): market_opportunity capped at 3 (no volume data); cluster-only.

### OPP-025 — Academic grade calculators (CGPA to percentage, SGPA to CGPA, marks percentage, attendance, GPA)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Students convert grades for forms and applications; autocomplete shows "cgpa to percentage vtu", "sgpa to cgpa calculator vtu", "attendance percentage calculator for college students". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=cgpa+to+percentage; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** One calculator shell with a handful of distinct tools, each with the formula and its official source and a worked example; no page that only swaps a university name.
- **Why it matters:** Probably the same audience as the exam-form traffic (inference, no source) and an easy build; the SERP showed college and edu pages plus free-hosting clones, no clear giant.
- **Evidence:** The CGPA SERP was college and blog pages plus tool sites; the attendance SERP held many pages.dev, vercel and lovable.app clones. [E: inference; low; search:cgpa to percentage calculator; 2026-11-17] Formulas differ by source: one page gives (CGPA minus 0.75) times 10 as Amrita's formula, and a 9.5 multiplier appears only as a hypothetical example. [E: fact; low; https://onlineamrita.com/blog/cgpa-to-percentage-calculator/; 2026-11-17]
- **Competitive context:** College sites and free-hosted clones.
- **Expected value:** Probably low RPM (education); no benchmark was found. [E: unknown; low; search:AdSense RPM utility tools; 2026-11-17]
- **Effort:** S
- **Risks:** Doorway risk if pages are per university; wrong formulas create trust and liability problems; clones lower the barrier but also the value.
- **Dependencies:** Owner decision on scope; OPP-005.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): university attribution fixed; differentiation 3 lowered to 2 (formula content edge unproven); cluster-only. Cluster rule (review): build as one distinct workbench per family; no per-keyword, per-university, per-currency or per-variant pages. This is an acceptance gate for any spec.

### OPP-026 — Finance calculators (SIP, EMI, GST, compound interest)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** People compute investments and loans; autocomplete shows "sip calculator", "emi calculator", "gst calculator", "compound interest calculator". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=sip+calculator; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** One shared finance engine with a distinct page per intent (SIP with step-up and inflation, EMI, GST, compound interest), inputs user-entered, no live data.
- **Why it matters:** Finance content attracts higher-paying advertisers according to blogs and calculators need no backend.
- **Evidence:** Finance RPM of 15 to 50 USD is claimed by one blog and 8 to 25 USD by another; both are weak sources. [E: fact; low; https://basicfreetools.pages.dev/adsense-revenue-estimator; 2026-11-17] [E: fact; low; https://alc-tools-free.pages.dev/adsense-revenue-calculator/; 2026-11-17] SERPs likely held by banks and fund houses (not verified). [E: unknown; low; search:not SERP-checked; 2026-11-17]
- **Competitive context:** Banks, fund houses and calculator sites dominate (unverified).
- **Expected value:** Higher than other utility tools if the blog figures hold; unknown.
- **Effort:** M
- **Risks:** Financial accuracy and liability; likely hard to rank; finance may need compliance wording.
- **Dependencies:** OPP-004, OPP-005.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=4
- **Reviewer notes:**  Independent review (round 6): business_impact lowered 4 to 3 (two weak blog RPM figures); finance accuracy and liability are real costs; cluster-only. Cluster rule (review): build as one distinct workbench per family; no per-keyword, per-university, per-currency or per-variant pages. This is an acceptance gate for any spec.

### OPP-027 — Date and time calculators (age, days between dates, timestamp converter)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Everyday date maths; autocomplete shows "age calculator", "days between dates", "timestamp converter". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=days+between+dates; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** A small set of date and time tools with distinct inputs and outputs.
- **Why it matters:** Cheap and a steady query family.
- **Evidence:** Not SERP-checked; large head terms are probably held by giants. [E: unknown; low; search:not checked; 2026-11-17]
- **Competitive context:** Established calculator sites.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Crowded; thin pages.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=1,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): cluster-only; keep timestamps here and out of OPP-029. Cluster rule (review): build as one distinct workbench per family; no per-keyword, per-university, per-currency or per-variant pages. This is an acceptance gate for any spec.

### OPP-028 — Text counters and converters (word counter, character counter, case converter, dummy text)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Writers and students count and transform text; autocomplete shows "word counter", "character counter", "case converter", a dummy-text generator query (the Latin filler-text tool). [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=word+counter; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** One text workbench with distinct tools rather than near-identical pages.
- **Why it matters:** Easy build and wide intent.
- **Evidence:** A competitor name (wordcounter.net) appears in autocomplete suggestions, which shows a query and a brand exist but not SERP strength. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=word+counter; 2026-11-17] Incumbent strength is a hypothesis. [E: hypothesis; low; search:not SERP-checked; 2026-11-17]
- **Competitive context:** Strong incumbents.
- **Expected value:** Unknown; likely low.
- **Effort:** S
- **Risks:** Thin pages; incumbents.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=1,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): cluster-only; competition claim re-sourced as a hypothesis. Cluster rule (review): build as one distinct workbench per family; no per-keyword, per-university, per-currency or per-variant pages. This is an acceptance gate for any spec.

### OPP-029 — Developer and encoder converters (base64 image and text, hex to RGBA, JSON formatter, UUID and hash)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Developers convert and format data; autocomplete shows base64 image variants, "json formatter" and "hex to rgb". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+base64+converter+online; 2026-11-17]
- **Proposed solution:** A set of small converters using built-ins (Web Crypto, JSON) and tiny libraries, each distinct. Timestamps live in OPP-027.
- **Why it matters:** Trivial build; breadth.
- **Evidence:** The base64 SERP is crowded with dev-tool sites and pages.dev clones; jsonformatter.org appears in suggestions. [E: inference; low; search:image to base64 converter online; 2026-11-17]
- **Competitive context:** Saturated.
- **Expected value:** Developer audiences block ads heavily according to a vendor claim. [E: fact; low; https://carbonads.net/blog/developer-advertising-guide-2026; 2026-11-17]
- **Effort:** S
- **Risks:** Saturation and ad blockers.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=1,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): fails admission (developer audience outside PRODUCT.md, saturated SERP, duplicate of OPP-027 on timestamps). Returned to Discovered.

### OPP-030 — QR code generator

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Users make QR codes for links, Wi-Fi and text; autocomplete shows "qr code generator for location". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=qr+code+generator; 2026-11-17]
- **Proposed solution:** Static QR generation in the browser with PNG and SVG export, using an MIT library.
- **Why it matters:** A high-volume everyday tool with a simple client-side build.
- **Evidence:** node-qrcode is MIT (last push 2024-08-23); bwip-js is MIT (2026-08-19). [E: fact; high; https://api.github.com/repos/soldair/node-qrcode; 2026-11-17] [E: fact; high; https://github.com/metafloor/bwip-js/blob/master/LICENSE; 2026-11-17] Canva and Adobe appear in the suggestions; that the SERP is very strong is a hypothesis. [E: hypothesis; low; search:not SERP-checked; 2026-11-17]
- **Competitive context:** Very strong incumbents.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Crowded head term; dynamic QR codes are out of scope (need a backend).
- **Dependencies:** OPP-005.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=4
- **Reviewer notes:**  Independent review (round 6): market_opportunity lowered 4 to 3; cluster-only.

### OPP-031 — In-browser background remover

- **Category:** product extension
- **Source direction:** technology shift
- **Problem:** Users remove backgrounds from photos; autocomplete shows "make image background transparent". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=make+image+background+transparent; 2026-11-17]
- **Proposed solution:** Transformers.js (Apache-2.0) with a permissively licensed segmentation model such as MODNet, self-hosted, in a worker.
- **Why it matters:** Large demand and links into passport and product photos (OPP-008).
- **Evidence:** Transformers.js is Apache-2.0 and active; Xenova/modnet is Apache-2.0 per its card; imgly is AGPL and BRIA RMBG-1.4 is non-commercial, so both are excluded. [E: fact; high; https://api.github.com/repos/huggingface/transformers.js; 2026-11-17] [E: fact; medium; https://huggingface.co/Xenova/modnet; 2026-11-17] [E: fact; high; https://huggingface.co/briaai/RMBG-1.4; 2026-11-17] The model download size and general-object quality are unknown. [E: unknown; low; search:modnet onnx size; 2026-11-17]
- **Competitive context:** AI removers are heavily competed (not SERP-checked).
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Large model download, mobile memory, quality limited to portraits, licence of the weights needs a legal check.
- **Dependencies:** Legal review; real-device test; OPP-005.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=2
- **Reviewer notes:**  Independent review (round 6): market_opportunity capped at 3; the upstream MODNet and training-data licence must be added to the legal check; cluster-only.

### OPP-032 — Small generators: Roman numerals, number to words (rupees), random name picker

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Niche intents such as "roman numeral converter birthday" and "number to words indian rupees"; autocomplete shows both and "random name picker wheel". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=roman+numeral+converter; 2026-11-17] (The other listed phrases come from the research agent's own autocomplete fetches and were not re-checked here.)
- **Proposed solution:** Three small, distinct tools.
- **Why it matters:** Intent variants suggest a long tail and the picker wheel has longer dwell time.
- **Evidence:** Not SERP-checked. [E: unknown; low; search:not checked; 2026-11-17]
- **Competitive context:** Unknown.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Thin pages; low value per visit.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:**  Independent review (round 6): fails admission (no evidence beyond autocomplete). Returned to Discovered.

### OPP-033 — In-browser audio and video trim and convert

- **Category:** product extension
- **Source direction:** technology shift
- **Problem:** Users trim or convert clips; autocomplete shows "gif to mp4". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=gif+to+mp4; 2026-11-17]
- **Proposed solution:** WebCodecs based trimming with a library such as Mediabunny, or ffmpeg.wasm only after a licence review.
- **Why it matters:** Large category and technology now practical in browsers.
- **Evidence:** WebCodecs reaches 95.92% of users; Firefox Android lacks it. [E: fact; medium; https://caniuse.com/webcodecs; 2026-11-17] Mediabunny is MPL-2.0; the ffmpeg.wasm core follows FFmpeg's LGPL or GPL terms. [E: fact; high; https://api.github.com/repos/Vanilagy/mediabunny; 2026-11-17] [E: fact; high; https://ffmpegwasm.netlify.app/docs/faq; 2026-11-17]
- **Competitive context:** Many video tools (not SERP-checked).
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Licence review needed, 2 GB input limit, heavy memory use, mobile reliability.
- **Dependencies:** Legal review; OPP-005.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=2
- **Reviewer notes:**  Independent review (round 6): fails admission (one autocomplete query, effort L, licence flags, off-brand). Returned to Discovered.

### OPP-034 — Tool hub, per-tool guide template and directory listings

- **Category:** UX improvement
- **Source direction:** internal gap
- **Problem:** The site has no tool index page and no dedicated contact page (the about page has a contact section); it has a home page, about, privacy, terms, one guide route and a sitemap integration. [E: inference; medium; search:repo pages listing and astro.config.mjs, absence checked by listing src/pages; 2026-11-17] One indie author with 100-plus tools had zero Google clicks for 3 months until thin pages, a canonical error and weak trust signals were fixed. [E: fact; low; https://dev.to/tzhkai/i-spent-3-months-getting-zero-organic-traffic-then-one-fix-brought-40-users-in-24-hours-5a2; 2026-11-17]
- **Proposed solution:** Only the missing pieces: a tool hub page listing every tool, a reusable per-tool guide section (how it works, FAQ, privacy), internal links between related tools, and a list of directories to submit to (AlternativeTo, Toolify, Product Hunt). Sitemap, About, Privacy and Terms already exist and are out of scope. Sequence after OPP-004 and reconcile with the existing guides and FEATURE-001.
- **Why it matters:** Case studies say backlinks and page quality, not tool count, decide results; a foundation lifts every tool and helps AdSense review.
- **Evidence:** The 200-tool author reports that directory listings gave small steady referrals and a Domain Rating of 4.1 after 8 months. [E: fact; low; https://dev.to/ezytoolz/i-built-200-free-online-tools-heres-everything-i-learned-in-8-months-4c4h; 2026-11-17] A generic tool-site checklist suggests about 800 words per tool and complete trust pages, but shows no outcomes. [E: hypothesis; low; https://neatforge.pages.dev/guides/adsense-rejection-reasons-tool-sites; 2026-11-17]
- **Competitive context:** Not applicable; this is infrastructure for every tool.
- **Expected value:** Indirect; raises the chance that any tool ranks and that ads are approved.
- **Effort:** M
- **Risks:** Per-tool guide writing is manual work; link building is outside code; overlaps OPP-004 (ads and content pages) and the existing guides.
- **Dependencies:** OPP-001, OPP-004, OPP-005.
- **Ratings:** user_value=3,strategic_alignment=5,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:**  Independent review (round 6): absence claim re-tagged as inference; the 'sitemap and trust pages missing' claim was partly false and is removed; passes admission as foundation work only. Ratings lowered; score recomputed.

### OPP-035 — Signature maker (typed or drawn signature as a ready-to-resize image)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** People filling forms need a signature image and some have none to scan; autocomplete shows "signature maker online", "signature maker online jpg" and "signature maker online handwritten". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=signature+maker+online; 2026-11-18]
- **Proposed solution:** Draw or type a signature in the browser, export a transparent PNG or a white-background JPG, and hand it straight to the signature resizer.
- **Why it matters:** It feeds the existing signature tool, so a user with no scan finishes in one site. pi7 lists a signature maker. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** Autocomplete shows the query exists; no volume, no page-one read, no pi7 usage data. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and generic signature generators; strength not assessed.
- **Expected value:** Unknown; likely low.
- **Effort:** M
- **Risks:** Many incumbents; a typed-font signature may not be accepted as a valid signature on some forms; font licences need checking.
- **Dependencies:** OPP-005 (hub).
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-036 — Image or JPG to PDF under a KB limit

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Forms ask for a document as a PDF under a size cap; autocomplete shows "jpg to pdf under 100kb" with many variants ("within 100kb", "less than 100kb", "under 100kb without losing quality"). [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=jpg+to+pdf+under+100kb; 2026-11-18]
- **Proposed solution:** Turn one or more images into a PDF and tune image quality until the PDF fits a chosen KB cap, in the browser, using the existing KB-targeting engine and a permissive PDF library.
- **Why it matters:** It joins what SizeTune does best (hit a KB target) to the PDF step. pi7 runs about ten separate "JPG to PDF under N KB" pages. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** Autocomplete only; no volume or page-one read. Overlaps OPP-013 (image-to-PDF, Discovered) and FEATURE-003 (PDF compression). [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7, ilovepdf and similar; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Sequencing: A-003 asks PDF work to wait for FEATURE-003 Phase 0; page-per-size copies repeat the doorway risk (A-002, A-013); a PDF library licence must be permissive.
- **Dependencies:** OPP-003, OPP-013, OPP-005.
- **Ratings:** user_value=4,strategic_alignment=5,market_opportunity=4,competitive_differentiation=3,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-037 — Increase PDF size to a minimum KB

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Some forms require a PDF of at least a minimum size; autocomplete shows "increase pdf size to 200kb" and "change pdf size to 200kb". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=increase+pdf+size+to+200kb; 2026-11-18]
- **Proposed solution:** Pad a PDF to a chosen minimum KB in the browser without changing how it looks. (Corrected 2026-12-24: SizeTune does not pad images.)
- **Why it matters:** It mirrors the minimum-KB feature SizeTune has for images. pi7 lists an "Increase PDF Size" tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** Autocomplete only; no volume or page-one read. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and generic PDF sites; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Padding must not corrupt the file or trip a portal's validator; the audience is narrow; needs the same PDF library decision as OPP-036.
- **Dependencies:** OPP-003, OPP-036.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=3,business_impact=2,implementation_feasibility=3
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-038 — Add name and date on a photo (exam photo caption)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Several exam bodies ask for a photo with the candidate name and date printed below; autocomplete shows "add name and date on photo for psc" and "add name and date in photo for tnpsc". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+name+and+date+on+photo; 2026-11-18]
- **Proposed solution:** Place a name and date caption strip below or on a photo in the browser, with font and size controls, then run it through the KB resizer.
- **Why it matters:** It is a form-photo step that sits next to resizing. pi7 lists "Add Name and Date on Photo". [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** Autocomplete only; the exam names suggest a regional audience; no volume or page-one read. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and small tools; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Caption layout rules differ by exam and I have not verified any; wrong layout would get a form rejected.
- **Dependencies:** OPP-022 (canvas text tools) could share code.
- **Ratings:** user_value=4,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-039 — Merge photo and signature into one image

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Some forms want photo and signature in a single image; autocomplete for "merge photo and signature in one image" returned no suggestions, so there is no query evidence. [E: unknown; low; https://suggestqueries.google.com/complete/search?client=firefox&q=merge+photo+and+signature+in+one+image; 2026-11-18]
- **Proposed solution:** Stack a photo and a signature on one canvas at set sizes and export under a KB cap.
- **Why it matters:** It fits the form workflow, but pi7 listing it is the only signal. [E: fact; low; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No demand signal. It was dropped in the portfolio pass for the same reason; registered now at your request. [E: unknown; low; search:none; 2026-11-18]
- **Competitive context:** pi7 and a few tools; strength not assessed.
- **Expected value:** Unknown; likely very low.
- **Effort:** S
- **Risks:** No demand evidence; narrow use.
- **Dependencies:** OPP-001.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=2,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-040 — Crop shapes and aspect ratio workbench (freehand, square, rounded corners, change aspect ratio, zoom out)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users crop to free shapes, round corners or a new aspect ratio; autocomplete returns suggestions for "freehand crop image online", "round corners image online" and "change aspect ratio of image online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=freehand+crop+image+online; 2026-11-18]
- **Proposed solution:** One crop-and-shape workbench with mode tabs, not one page per query.
- **Why it matters:** Shares the crop UI already in the tool and the KB engine. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Overlaps OPP-022 (circle crop); per-query pages would repeat the doorway risk (A-013).
- **Dependencies:** OPP-022, OPP-005.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-041 — Join images, photo collage and side-by-side

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users combine several photos into one image; autocomplete returns suggestions for "join images online" and "photo collage maker online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=join+images+online; 2026-11-18]
- **Proposed solution:** One workbench that joins images horizontally, vertically or in a grid, then exports under a KB cap.
- **Why it matters:** Reuses canvas and KB code; fits form photos (OPP-039). pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Collage makers are crowded; grid templates add design work; overlaps OPP-022 side-by-side.
- **Dependencies:** OPP-022, OPP-039.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-042 — Pixelate, blur and censor regions of an image

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users hide parts of an image; autocomplete returns suggestions for "pixelate image online" and "blur face in photo online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pixelate+image+online; 2026-11-18]
- **Proposed solution:** User-drawn rectangles or brush regions that are pixelated, blurred or blacked out. Automatic face detection is out of scope until a permissive in-browser detector is verified.
- **Why it matters:** Small canvas tool beside the resizer. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Overlaps OPP-022 (blur); face auto-detect needs a model with unverified licence; do not call it a security redaction tool.
- **Dependencies:** OPP-022.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-043 — Photo effects, borders and logo overlay (black and white, pixel art, border, white border, add logo)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users add frames and effects; autocomplete returns suggestions for "add border to photo online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=add+border+to+photo+online; 2026-11-18]
- **Proposed solution:** One effects workbench: borders, grayscale, pixel art and a logo overlay, exported under a KB cap.
- **Why it matters:** Cheap canvas operations on the shared engine. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Crowded and low differentiation; overlaps OPP-022 (watermark, grayscale).
- **Dependencies:** OPP-022.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-044 — Colour picker from an image

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users read a colour code from an image; autocomplete returns suggestions for "color picker from image" and "color picker from image online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=color+picker+from+image; 2026-11-18]
- **Proposed solution:** Click a pixel to get HEX, RGB and HSL values, with a copy button.
- **Why it matters:** Tiny, in-browser, no upload. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Many extensions and sites exist; weak tie to KB resizing; low differentiation.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-045 — KB and MB size converter

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users convert file sizes; autocomplete returns "convert mb to kb" with "pdf" and "photo" variants. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=convert+mb+to+kb; 2026-11-18]
- **Proposed solution:** A small converter tied to size limits, with a link to the resizer. Single page, no per-unit variants.
- **Why it matters:** Directly about KB limits, the site's core topic. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Search results are dominated by Google's own converter box; likely very low click-through.
- **Dependencies:** OPP-005.
- **Ratings:** user_value=2,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-046 — More format converters: AVIF and JFIF to JPG

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users convert newer formats; autocomplete returns suggestions for "avif to jpg" and "jfif to jpg". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=avif+to+jpg; 2026-11-18]
- **Proposed solution:** Extend the converters (FEATURE-006) with AVIF and JFIF input; reuse the same workbench. HEIC stays deferred (OPP-002), PNG to ICO is covered by OPP-017.
- **Why it matters:** Reuses shipped converter code. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** The engine rejected AVIF before (R-003); AVIF decode support differs by browser; many converters exist.
- **Dependencies:** OPP-012 (implemented), OPP-002.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-047 — More social sizes: WhatsApp DP, YouTube banner and Instagram no-crop

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users resize for social images; autocomplete returns suggestions for "whatsapp dp size" and "youtube banner size". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=whatsapp+dp+size; 2026-11-18]
- **Proposed solution:** Add presets to the existing social resizers (FEATURE-009); no new pages beyond what the hub needs.
- **Why it matters:** Reuses shipped resizer code. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Weak tie to forms; strong incumbents (Canva); thin-page risk.
- **Dependencies:** OPP-016 (implemented).
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-048 — PDF layout tools: multiple pages per sheet and shipping-label cropper

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users lay out PDF pages; autocomplete returns suggestions for "multiple pages per sheet pdf" and "flipkart label cropper". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=multiple+pages+per+sheet+pdf; 2026-11-18]
- **Proposed solution:** In-browser N-up page layout and a label cropper for seller labels using a permissive PDF library. The pi7 PDF editor is out of scope (too large).
- **Why it matters:** Extends the PDF family. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Depends on the PDF library choice and sequencing (A-003); label cropper has an e-commerce seller audience; overlaps OPP-019.
- **Dependencies:** OPP-019, OPP-003, OPP-036.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-049 — Word and PDF document conversion (Word to PDF, PDF to Word, Word to JPG, image to Word)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users convert Word and PDF files; autocomplete returns suggestions for "word to pdf online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=word+to+pdf+online; 2026-11-18]
- **Proposed solution:** Document conversion between Word, PDF and images.
- **Why it matters:** pi7 lists these tools on a separate PDF site. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Faithful Word rendering is not realistically client-side; a server would break the no-upload design; strong incumbents.
- **Dependencies:** OPP-003.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=4,competitive_differentiation=2,business_impact=3,implementation_feasibility=1
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-050 — AI object, text and logo remover (and blemish or retouch)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users remove objects from photos; autocomplete returns suggestions for "remove object from photo online free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=remove+object+from+photo+online; 2026-11-18]
- **Proposed solution:** In-browser inpainting to remove selected objects, text or logos.
- **Why it matters:** pi7 hosts this on a separate vision subdomain. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Needs an in-browser inpainting model; weight licences, size and quality are unverified; weak tie to the core.
- **Dependencies:** OPP-031.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=4,competitive_differentiation=2,business_impact=3,implementation_feasibility=2
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-051 — AI image enhance: upscale, unblur and super-resolution

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users enlarge and sharpen images; autocomplete returns suggestions for "upscale image online free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=upscale+image+online+free; 2026-11-18]
- **Proposed solution:** In-browser upscaling and sharpening with a self-hosted model.
- **Why it matters:** pi7 lists upscale, unblur and super resolution. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Model weight licences unverified (an upscaler was dropped earlier for this); download size and mobile memory unknown; heavy competition.
- **Dependencies:** OPP-031.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=4,competitive_differentiation=2,business_impact=3,implementation_feasibility=2
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-052 — Photos to video, slideshow, JPG to MP4 and MP4 to JPG

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users make videos from photos; autocomplete returns suggestions for "photos to video online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photos+to+video+online; 2026-11-18]
- **Proposed solution:** In-browser video from images and frames from video.
- **Why it matters:** pi7 lists these tools. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Weak link to the core (relatedness lens); needs a video encoder or WebCodecs; codec licence questions (OPP-033).
- **Dependencies:** OPP-033.
- **Ratings:** user_value=2,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=2
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-053 — Text to handwriting

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users render text as handwriting; autocomplete returns suggestions for "text to handwriting online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+to+handwriting+online; 2026-11-18]
- **Proposed solution:** Turn typed text into a handwriting-style image or PDF page.
- **Why it matters:** pi7 lists it among its most-used tools. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** M
- **Risks:** Weak link to the core; font licences; strong incumbents.
- **Dependencies:** OPP-035.
- **Ratings:** user_value=2,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-054 — GIF tools, audio tool and invoice generator

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** pi7 runs separate GIF, audio and invoice sub-sites. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Proposed solution:** GIF maker or compressor, audio tools and an invoice generator.
- **Why it matters:** pi7 lists them as other sites. pi7 lists this tool. [E: fact; medium; https://image.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Unrelated to the core under the relatedness lens; GIF encoding and audio need heavy libraries; no demand check run.
- **Dependencies:** OPP-033.
- **Ratings:** user_value=2,strategic_alignment=1,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=2
- **Reviewer notes:** Not independently reviewed; registered at owner request after the pi7 catalogue read (2026-11-18). Stays Discovered until reviewed.

### OPP-055 — PDF security and signing tools (protect, unlock, redact, sign)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users lock, unlock and sign PDFs; autocomplete returns suggestions for "protect pdf with password online", "unlock pdf online" and "sign pdf online free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=sign+pdf+online+free; 2026-11-18]
- **Proposed solution:** In-browser PDF sign (draw or typed signature from OPP-035), redact, and open password-protected PDFs.
- **Why it matters:** pdf.pi7.org lists sign, protect, unlock and redact tools. [E: fact; medium; https://pdf.pi7.org/; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Encrypting needs a library that supports it (pdf-lib does not encrypt); redaction must truly remove content; heavy incumbents.
- **Dependencies:** OPP-035, OPP-003, OPP-019.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=4,competitive_differentiation=2,business_impact=3,implementation_feasibility=2
- **Reviewer notes:** Not independently reviewed; registered after the full pi7 read (2026-11-18). Stays Discovered until you decide.

### OPP-056 — Indian-language signature fonts (Hindi, Marathi, Tamil and others)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users want a signature in their own script; autocomplete returns suggestions for "hindi signature maker" and "tamil signature generator". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=hindi+signature+maker; 2026-11-18]
- **Proposed solution:** Add a language and script selector with open-licence Indic fonts to the signature maker (FEATURE-020), as one tool with a selector, not one page per language.
- **Why it matters:** pi7 runs separate Hindi, Marathi and Tamil signature pages. [E: fact; medium; https://image.pi7.org/image-tool-list; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Font licences and quality of Indic handwriting fonts are unchecked; per-language pages would repeat the doorway risk.
- **Dependencies:** OPP-035.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Not independently reviewed; registered after the full pi7 read (2026-11-18). Stays Discovered until you decide.

### OPP-057 — Face and skin retouching (skin smoothing, wrinkles, blemishes)

- **Category:** product extension
- **Source direction:** competitor gap
- **Problem:** Users retouch portraits; autocomplete returns suggestions for "skin retouching online free" and "skin smoothing online free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=skin+retouching+online+free; 2026-11-18]
- **Proposed solution:** Simple in-browser skin smoothing and blemish removal on a brushed area.
- **Why it matters:** pi7 lists skin, facial and wrinkle retouching pages. [E: fact; medium; https://image.pi7.org/image-tool-list; 2026-11-18]
- **Evidence:** No volume, SERP or user statement was gathered. [E: unknown; low; search:none beyond autocomplete; 2026-11-18]
- **Competitive context:** pi7 and others; strength not assessed.
- **Expected value:** Unknown.
- **Effort:** L
- **Risks:** Weak tie to the core; face editing is sensitive and non-trivial; may need a model with unverified licence.
- **Dependencies:** OPP-050.
- **Ratings:** user_value=2,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=2
- **Reviewer notes:** Not independently reviewed; registered after the full pi7 read (2026-11-18). Stays Discovered until you decide.

### OPP-058 — Health calculators workbench (BMI, calorie and TDEE, body fat, water intake, ideal weight, due date, ovulation)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** People search for health calculators: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=bmi+calculator+for+women; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tdee+calculator+india; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pregnancy+due+date+calculator+india; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=water+intake+calculator+by+weight; 2026-11-29]
- **Proposed solution:** One page with mode tabs and formulas shown, running client-side. Pregnancy and cycle modes limited to due date, ovulation window and conception date; no gender prediction (pseudo-science, seen in autocomplete, not built).
- **Why it matters:** One anonymous blog-level RPM guide ranks finance and insurance first, legal second and health third (about 8 to 25 USD RPM, a rough guide with no cited data), so health is a good but not the best ad category. [E: fact; low; https://basicfreetools.pages.dev/adsense-revenue-estimator; 2026-11-29] Calculator.net lists 9 health tools; Omni lists 440 health calculators. [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29]
- **Evidence:** Ahrefs rates the head term calorie calculator at KD 86, so head terms are out of reach for a new domain; long tails (India, women, with steps) are the target. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Calculator.net, Omni, NHS and health publishers likely strong on BMI (assumption); TDEE and water intake look weaker (inference). [E: inference; low; search:autocomplete lists; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Medical content (YMYL): formulas must be correct and a disclaimer shown. Health-publisher authority is hard for a new domain. Weak tie to the core upload-prep audience. AdSense may treat health content stricter; unchecked. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-004 for ads. Medical-content gate: formulas checked against a named public source and a disclaimer shown before any ovulation or pregnancy mode ships.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-059 — Maths and education calculators workbench (percentage, fraction, average, standard deviation, quadratic, ratio)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Students search for these with specific shapes: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=percentage+calculator+of+marks+of+6+subjects; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=standard+deviation+calculator+with+steps; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=quadratic+equation+solver+with+steps; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fraction+calculator+simplify; 2026-11-29]
- **Proposed solution:** One page with mode tabs that shows the working step by step ("with steps" is in the queries). Marks and attendance percentage overlap deferred OPP-025 and would be folded in only if OPP-025 is reopened.
- **Why it matters:** Omni lists 687 maths calculators and its popular list is led by percentage, p-value, confidence interval and log. [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Calculator.net, Omni and Symbolab-style sites (assumption). Step-by-step output is the only differentiator seen. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Crowded head terms. Several modes risk becoming many near-identical pages if split per formula. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** None.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-060 — Everyday money calculators (discount, profit margin and markup, tip split, fuel cost and mileage)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=discount+calculator+in+rupees; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=profit+margin+calculator+with+gst; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fuel+cost+calculator+km+india; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tip+calculator+formula; 2026-11-29]
- **Proposed solution:** One "price and cost" page with tabs; India-aware wording (rupees, GST-inclusive margin). Fuel and mileage as one tab.
- **Why it matters:** Fits one distinct workbench and is cheap; India-specific fuel and margin queries may have thinner pages (inference, unverified). [E: inference; low; search:autocomplete suggestions; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Generic calculator sites; not assessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** GST rules change; keep GST itself under deferred OPP-026. Low evidence of demand size. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** None.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-061 — Unit converter workbench (length, mass, temperature, area, volume, speed, plus pixel, cm and inch)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=cm+to+inches+conversion; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=kg+to+lbs+converter; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=convert+pixels+to+cm; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pixels+to+inches+300+dpi; 2026-11-29]
- **Proposed solution:** One converter page with category tabs and a live both-ways field; the pixel-cm-inch tab links to OPP-018 controls. No per-pair pages.
- **Why it matters:** Pairs with the existing print-unit work (OPP-018) and the form-size audience. Omni lists 330 conversion calculators. [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Google answers many conversions in the result itself (unverified), which cuts clicks; unitconverters.net and others. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Zero-click answers from Google; per-pair pages would be doorway pages (not planned). Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-018.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-062 — Text toolkit extension (remove duplicate lines, sort lines, text diff, find and replace, repeater, reverse, slug, reading time)

- **Category:** product extension
- **Source direction:** internal gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=remove+duplicate+lines+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+compare+online+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=sort+text+alphabetically; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+repeater+100+times; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=slug+generator+online; 2026-11-29]
- **Proposed solution:** Extend the text-tools page (FEATURE-017 / OPP-028) with more tabs, as one workbench.
- **Why it matters:** Text diff and dedupe have repeat use. Browser-only means pasted text never leaves the device, which is a real contrast with ad-heavy incumbents (assumption). [E: assumption; low; search:autocomplete; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** diffchecker.com, textfixer and others; strength unassessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Low ad value; each tab must not become its own page. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-028.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-063 — Fancy text and social bio generators (Unicode fonts, text to emoji letters, username and bio ideas)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fancy+text+generator+whatsapp; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=instagram+fonts+for+bio; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+to+emoji+letters; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=username+generator+for+instagram; 2026-11-29]
- **Proposed solution:** One page that maps text to Unicode styles with copy buttons. Username and bio ideas only as modes, not separate pages.
- **Why it matters:** Pure client-side Unicode mapping; copy-paste sites are ad-heavy and cluttered (inference from search results). [E: inference; low; search:fancy text generator copy paste instagram fonts; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Lingojam, textfancy and similar; many ad-heavy copy-paste sites. [E: inference; low; search:fancy text generator copy paste instagram fonts; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Unicode styles can break accessibility and some platforms; username and bio pages drift toward doorway risk; low ad value; weak tie to core. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** None.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-064 — Data converters and formatters (CSV, JSON, XML, YAML; SQL, HTML formatters; minifiers; URL encode; px to rem)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=csv+to+json+converter; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=yaml+to+json+converter+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=sql+formatter+online+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=px+to+rem+converter; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=url+encoder+decoder+online; 2026-11-29]
- **Proposed solution:** One converter page with from/to selectors and one formatter page with language tabs, extending OPP-029 (JSON formatter, base64). Open-licence parsers only (papaparse MIT; avoid the old xlsx npm package).
- **Why it matters:** Ahrefs lists YAML to JSON at KD 1 and PSD to PNG at KD 4, as examples of winnable converter terms. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] TinyWow lists about ten data converters. [E: fact; low; https://tinywow.com/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] papaparse is MIT. [E: fact; high; https://registry.npmjs.org/papaparse/latest; 2026-11-29]
- **Competitive context:** convertcsv.com, jsonformatter.org and many free sites (assumption).
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Developer audience pays less per ad; SQL formatting needs a bundled library; strong incumbents on regex and JWT (not proposed). Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-029.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-065 — Vector and legacy image converters (SVG to PNG, JPG and PDF; PNG to ICO; TIFF and BMP to JPG; image to SVG trace)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=svg+to+png+converter; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=png+to+ico; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tiff+to+pdf+converter; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+svg; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=bmp+to+jpg; 2026-11-29]
- **Proposed solution:** Extend the converter family (OPP-012, OPP-046) with an SVG page and a legacy-format page; SVG to PNG uses native canvas; image tracing uses an Unlicense library.
- **Why it matters:** Closest to the core image engine; convert pages are high-volume in the category (Convertio lists PNG/JPG to SVG among its popular pages). [E: fact; medium; https://www.convertio.co/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] imagetracerjs is Unlicense; the potrace packages are GPL-2.0 and are excluded. [E: fact; high; https://registry.npmjs.org/imagetracerjs/latest; 2026-11-29]
- **Competitive context:** CloudConvert, Convertio (upload files); Vectorizer.AI uploads and gates downloads. [E: fact; high; https://vectorizer.ai/; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Tracing quality is modest; SVG input must be sanitised (script content); format pages must stay few, not one per pair. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-012.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-066 — Image inspection tools (EXIF viewer and before/after compare slider)

- **Category:** product extension
- **Source direction:** internal gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=exif+viewer+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+compare+online; 2026-11-29]
- **Proposed solution:** EXIF viewer using exifr (MIT) as the read-side companion of the EXIF remover (OPP-021); a compare slider reusing the existing before/after component.
- **Why it matters:** Same audience and engine as existing tools; the compare slider already exists inside the tool (repo component), so it is mostly packaging. [E: inference; low; repo:src/components; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] exifr is MIT. [E: fact; high; https://registry.npmjs.org/exifr/latest; 2026-11-29]
- **Competitive context:** Unassessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Small query set; EXIF viewing shows GPS data, so copy must be clear that nothing is uploaded. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-021 (still Discovered).
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=2,competitive_differentiation=3,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-067 — Meme maker (canvas text on an image)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=meme+generator+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+to+sketch; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+ascii+art+generator; 2026-11-29]
- **Proposed solution:** A canvas meme maker with top and bottom text. Photo to sketch and image to ASCII art were dropped after review (they overlap OPP-043, OPP-022 and OPP-053 and 'cartoon' queries expect AI).
- **Why it matters:** iLoveIMG, Kapwing and others list meme makers (4 of 19 studied sites). [E: fact; medium; https://www.kapwing.com/tools; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Imgflip, Kapwing; many "cartoon" queries expect AI and a canvas filter may disappoint. [E: hypothesis; low; search:autocomplete; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Weak tie to the core; entertainment queries monetise poorly; quality may disappoint. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-022.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=2,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-068 — PDF extras (PDF to text and PDF crop)

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pdf+to+text+converter+free+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pdf+watermark+adder; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=markdown+to+pdf; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=html+to+pdf+converter+online+free; 2026-11-29]
- **Proposed solution:** Add to the PDF toolset (OPP-019): crop via pdf-lib (MIT) and text extraction via pdfjs-dist (Apache-2.0). Watermark overlaps OPP-055 and markdown or HTML to PDF has no verified client engine, so both were dropped after review.
- **Why it matters:** PDF tools dominate multi-tool traffic: iLovePDF is about 285M visits in 3 months against 32M for iLoveIMG (Similarweb estimates). [E: inference; low; https://www.similarweb.com/website/ilovepdf.com/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] pdf-lib is MIT but last released as 1.17.1 (maintenance risk). [E: fact; high; https://registry.npmjs.org/pdf-lib/latest; 2026-11-29]
- **Competitive context:** iLovePDF uploads files and deletes them within 2 hours. [E: fact; high; https://www.ilovepdf.com/help/security; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** PDF work is gated on the PDF decisions (A-003, A-005); library licences need review; pdf-lib is unmaintained. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-003 and OPP-019 (and the PDF decisions A-003 and A-005); OPP-019 is still Discovered.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=4,competitive_differentiation=2,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-069 — ZIP maker and unzip in the browser

- **Category:** product extension
- **Source direction:** competitive gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=unzip+online+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=zip+files+online+free; 2026-11-29]
- **Proposed solution:** One page with create and extract modes using fflate (MIT); reuses the ZIP code planned for bulk resize (OPP-006).
- **Why it matters:** Reuses a dependency already planned; people receive zipped application packs. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29] fflate is MIT. [E: fact; high; https://registry.npmjs.org/fflate/latest; 2026-11-29]
- **Competitive context:** Unassessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Large archives hit browser memory; zip-bomb handling needed. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-006.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=3,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-070 — Browser recorders and text to speech (text to speech, screen recorder, voice recorder)

- **Category:** product extension
- **Source direction:** technology shift
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+to+speech+online+free+unlimited; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=screen+recorder+online+free+no+watermark; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=voice+recorder+online+free+mp3; 2026-11-29]
- **Proposed solution:** Native speechSynthesis (device-installed voices only, filtered with voice.localService, because network voices send text to a vendor), MediaRecorder and getDisplayMedia; output WebM or WAV. Speech to text excluded because Chrome sends audio to a vendor, which breaks the no-upload claim.
- **Why it matters:** 123apps lists screen and voice recorders and Kapwing lists text to speech. [E: fact; medium; https://www.123apps.com/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Many free sites; unassessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Voices vary by device; "mp3" demand needs an encoder (LGPL options excluded); permissions prompts; weak tie to the core. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** None.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-071 — QR extra modes (vCard, UPI), barcode generator and WhatsApp link generator

- **Category:** product extension
- **Source direction:** internal gap
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=upi+qr+code+generator+with+amount; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=barcode+generator+bulk; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=whatsapp+link+generator+with+message; 2026-11-29]
- **Proposed solution:** Add modes to the QR page (OPP-030): vCard and UPI (the page already has URL, text and WiFi; [E: fact; high; repo:src/components/QrTool.tsx:5-6; 2026-11-29]), plus a barcode page and a wa.me link builder. Bulk barcode output to ZIP depends on OPP-006.
- **Why it matters:** QR is in 5 of 19 studied sites (Canva lists it) and the existing page gives a base. [E: fact; medium; https://www.canva.com/features/; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Many free QR sites; unassessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** UPI payload format must be exact; barcode needs a library; free QR sites are crowded. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-030, OPP-006 (bulk ZIP).
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-072 — SEO and marketing toolkit (meta tags, robots.txt, OG preview, UTM builder, schema JSON-LD, keyword density)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=meta+tag+generator+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=robots.txt+generator+for+blogger; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=utm+builder+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=schema+markup+generator+free; 2026-11-29]
- **Proposed solution:** One toolkit page with tabs, all generated client-side; no "from URL" modes (they need a server).
- **Why it matters:** SmallSEOTools lists about 112 tools (reviewer count). [E: fact; low; https://smallseotools.com/; 2026-11-29] That it is slow and ad-heavy is unchecked. [E: assumption; low; search:none; 2026-11-29] That marketing audiences pay more than developer audiences is my reading. [E: inference; low; ref:OPP-072 ad value; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Google Campaign URL Builder dominates "utm builder google"; SmallSEOTools. [E: inference; low; search:autocomplete; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Weak tie to the core; strong incumbents; wrong robots.txt output can harm a user's site, so warnings are needed. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** None.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-073 — Timers and bookmarkable daily tools (countdown, pomodoro, stopwatch, notepad)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pomodoro+timer+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=countdown+timer+online; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=online+notepad+free; 2026-11-29]
- **Proposed solution:** One timer page with tabs plus a local-storage notepad; aims at repeat and direct visits.
- **Why it matters:** A Semrush model shows online-stopwatch.com at about 6.1M visits in October 2026 with about 36% direct (desktop only); that shows brand demand for a long-established site, not what a new domain could win. [E: inference; low; https://www.semrush.com/website/online-stopwatch.com/overview; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Google serves timer and stopwatch widgets directly (unverified), so clicks may be lost. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Low ad value; zero-click risk; crowded; weak tie to the core. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** None.
- **Ratings:** user_value=2,strategic_alignment=2,market_opportunity=3,competitive_differentiation=1,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-074 — Income tax, salary and loan workbench (India tax regimes, in-hand salary, EMI amortisation, FD and RD)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** Queries seen: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=income+tax+calculator+fy+2026-27; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=salary+calculator+new+tax+regime; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=emi+calculator+home+loan; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fd+calculator+monthly+payout; 2026-11-29]
- **Proposed solution:** One finance page with dated slabs; shows the working. Overlaps deferred OPP-026 (EMI, SIP, GST, compound interest); registered as a possible reopen with the new evidence listed here, not as a re-proposal of the same scope.
- **Why it matters:** Finance pays the highest ad rates (assumption, blog-level). [E: assumption; low; https://basicfreetools.pages.dev/adsense-revenue-estimator; 2026-11-29] Ahrefs puts mortgage calculator at KD 81. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29]
- **Evidence:** New since OPP-026 was deferred: autocomplete for FY 2026-27 tax, 8th-pay salary and FD payout. ClearTax publishes a calculator page for the FY 2026-27 query, and the query itself autocompletes with the brand name appended. [E: fact; medium; https://cleartax.in/paytax/TaxCalculator; 2026-11-29] No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** ClearTax, Groww, banks and fintechs; very strong brand SERPs.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Slabs change every year (maintenance and accuracy risk, tax advice liability); sources conflicted on FY 2026-27 details; brand-dominated SERPs. Needs your decision on reopening OPP-026; kept as Discovered and not presented as its own proposal. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-026.
- **Ratings:** user_value=3,strategic_alignment=2,market_opportunity=3,competitive_differentiation=1,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-075 — Query-led titles and Hinglish phrasing on existing tool pages (SEO edit, not a new tool)

- **Category:** UX improvement
- **Source direction:** unresolved user problem
- **Problem:** Hindi-script prefixes mostly return romanised Hinglish: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+size+kam+kare+to+100kb; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+ka+size+kaise+kam+kare+20+kb; 2026-11-29]. A Devanagari translation would miss most of that demand. [E: inference; medium; https://suggestqueries.google.com/complete/search?client=firefox&hl=hi&q=फोटो+साइज़+कम+करें; 2026-11-29]
- **Proposed solution:** Rewrite titles, descriptions and H1s on existing tools to lead with the exact query wording, and add Hinglish phrasing in English script to existing pages (FAQs, intro), no new URLs.
- **Why it matters:** One tool-site operator reports that rewriting titles and metas to lead with the exact query moved traffic 2 to 5 times at about 10k monthly users (self-reported, one source). [E: fact; low; https://freetoolonline.com/guides/en/what-we-learned-running-free-in-browser-image-tools-for-100k-monthly-users.html; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Many small exam-resizer sites already rank in India. [E: fact; low; search:Indian exam form photo signature size requirements 2026; 2026-11-29]
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** S
- **Risks:** Keyword stuffing; claim rests on one self-reported source; must pass the existing near-duplicate gates and must not contradict the approved FEATURE-001 text; the score rests on one self-reported source. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-001, OPP-010.
- **Ratings:** user_value=3,strategic_alignment=5,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-076 — Indonesian exam-season pack (CPNS selfie and document sizes, pas foto 3x4 and 4x6)

- **Category:** product extension
- **Source direction:** adjacent market
- **Problem:** CPNS 2026 account creation opened 2026-11-14 and one article says the selfie is at most 200 KB, but it also says the rules rest on the CPNS 2024 requirements, and other sources conflict on photo, KTP and PDF limits. [E: fact; low; https://economy.okezone.com/read/2026/11/19/320/3254915/ini-cara-unggah-dan-aturan-swafoto-cpns-2026?page=all; 2026-11-29] Autocomplete: [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=kompres+foto+1+mb; 2026-11-29]
- **Proposed solution:** One Indonesian-language reference-plus-tool page linking the official notices and presetting the tool; pas foto sizes as a preset list inside the tool. No per-size pages.
- **Why it matters:** Time-bound live demand; the press tells applicants to use online compressors. [E: fact; medium; https://katadata.co.id/amp/lifestyle/varia/6afaee353934b/solusi-tidak-bisa-upload-ktp-di-sscasn-berikut-langkahnya; 2026-11-29]
- **Evidence:** No search volume, SERP strength or user statement was gathered; autocomplete shows a query exists, not its size. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]
- **Competitive context:** Many Indonesian compressor sites (not assessed).
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Gate the item on reading the official SSCASN notice; specs conflict across sources, so link the official notice and say "check it"; seasonal window; needs Indonesian copy review; background-colour (pas foto) needs OPP-008 decisions. Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-008, OPP-010.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-077 — Embeddable widget with an attribution link (KB checker or QR)

- **Category:** differentiation
- **Source direction:** unresolved user problem
- **Problem:** One tool-site author reports a Domain Rating of 4.1 after 8 months and says link building should start early; this is one self-reported case. [E: fact; low; https://dev.to/ezytoolz/i-built-200-free-online-tools-heres-everything-i-learned-in-8-months-4c4h; 2026-11-29] That embeds earn useful links is untested. [E: hypothesis; low; https://keywordseverywhere.com/tools/embed/; 2026-11-29]
- **Proposed solution:** A copy-paste iframe snippet for one small tool with a "Powered by SizeTune" link, served from a static page with its own CSP rules.
- **Why it matters:** Keywords Everywhere offers a free embed that requires a "Powered by" link. [E: fact; low; https://keywordseverywhere.com/tools/embed/; 2026-11-29]
- **Evidence:** No case study with quantified link results was found. [E: unknown; low; search:embeddable free tool backlinks case study; 2026-11-29]
- **Competitive context:** Unassessed.
- **Expected value:** Unknown; no volume, ranking or revenue data exists for this tool. Search Console data after launch is the test.
- **Effort:** M
- **Risks:** Unproven link yield; iframes may be nofollowed; the site sends frame-ancestors none and X-Frame-Options DENY and a privacy gate enforces both, so an embed needs a deliberately loosened path and a changed gate first. [E: fact; high; repo:public/_headers:3-5; 2026-11-29] Ship as one distinct workbench under the acceptance gate in the traffic-tools pass section, not one page per variant.
- **Dependencies:** OPP-034.
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=2,competitive_differentiation=3,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-11-29 (round 8): fixes applied; see Review Summary.

### OPP-078 — Sourced exam photo and signature spec reference (dated, cited, with links to the matching tool)

- **Category:** differentiation
- **Source direction:** unresolved user problem
- **Problem:** Links, not on-page edits, are the bottleneck: the site earned 10 clicks in 90 days and the audit says backlinks matter more than tweaks at this size. [E: fact; medium; user:SizeTune SEO Handoff.md (Search Console export, 2026-12-06); 2026-12-07] Pages that publish photo and signature requirements already exist (one admissions how-to lists a 50 KB photo and a 300x80 signature and links a third-party resizer); that such pages would link a better tool is an inference. [E: inference; low; https://admission.aust.edu/how-to-resize-photo-300x300/; 2026-12-07]
- **Proposed solution:** A small number of reference pages, each exam or form listed with KB, pixel and format limits, the official notice it came from, the date it was read, and a link to the matching preset in the tool. Only specs readable on an official page are listed; nothing is guessed. The sourced, dated table is what outreach and resource-page pitches point to.
- **Why it matters:** Ahrefs recommends pitching tools to resource pages that already discuss the problem they solve; a citable page gives that pitch something to link. [E: fact; medium; https://ahrefs.com/blog/link-building-with-tools/; 2026-12-07] The need for the page rests on the owner's goal of earning links, not on a measured user complaint. [E: assumption; low; n/a; 2026-12-07]
- **Evidence:** Many exam-resizer sites already claim browser-side processing, so "no upload" alone is not a differentiator (the claim is the competitors' own marketing text). [E: fact; medium; https://edesy.in/blog/resize-photo-and-signature-for-online-application-forms.md; 2026-12-07] Outreach reply rates are vendor-reported from other niches (3 to 41 percent); no exam-photo evidence exists. [E: fact; low; https://ahrefs.com/ja/blog/email-outreach/; 2026-12-07] The "2 to 5 percent" link yield was the agent's own guess and is removed. [E: assumption; low; n/a; 2026-12-07]
- **Competitive context:** Existing resizer pages and listicles carry unsourced numbers; a dated, cited table is a different kind of page. [E: inference; medium; https://videoconverter.wondershare.com/pictures/10kb-20kb-signature-resizer.html; 2026-12-07]
- **Expected value:** Unknown; link yield is unproven and no exam-photo evidence exists. Search Console and referring-domain counts are the test.
- **Effort:** M
- **Risks:** Specs change each exam cycle, so stale tables mislead users; the scaled-content and doorway policy applies if pages are near-duplicates (one reference hub, not one thin page per exam); each spec must be read from an official source or left out; overlaps deferred OPP-011 and would need its wave gate; outreach itself is an owner action. [E: fact; high; https://developers.google.com/search/docs/essentials/spam-policies; 2026-12-07]
- **Dependencies:** OPP-001, OPP-011, OPP-034. **Gate:** do not start until the owner lifts the OPP-011 wave gate, because this page lists the same exam specs. Outreach, the only way the page earns links, is an owner action; this is admitted as a content asset, not as bulk outreach.
- **Ratings:** user_value=4,strategic_alignment=4,market_opportunity=3,competitive_differentiation=3,business_impact=3,implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-12-07 (round 9): fixes applied; see Review Summary.

### OPP-079 — YouTube thumbnail tool: add a 1280x720 preset beside the 3840x2160 recommendation

- **Category:** UX improvement
- **Source direction:** competitor gap
- **Problem:** Ranking pages quote 1280x720 with a 640 px minimum and under 2 MB, while YouTube Help now recommends 3840x2160 and gives 50 MB. People searching with the older numbers land on a tool whose only video preset is the larger size. [E: fact; medium; https://vidiq.com/youtube-thumbnail-resizer/; 2026-12-07] [E: fact; high; https://support.google.com/youtube/answer/72431; 2026-12-07]
- **Proposed solution:** Add a second video preset, 1280x720 (16:9, above the 640 px minimum), labelled as a common size rather than YouTube's recommendation, with the 2 MB default kept and described as SizeTune's own.
- **Why it matters:** The query `youtube thumbnail resizer` is the largest non-brand cluster (42 impressions at position 34). [E: fact; medium; user:SizeTune SEO Handoff.md (Search Console export, 2026-12-06); 2026-12-07]
- **Evidence:** One tool page (Buffer) offers 1280x720 only and caps free use at 5 images before an account. [E: fact; high; https://buffer.com/free-tools/image-resizer/youtube; 2026-12-07]
- **Competitive context:** Of the two results read (Buffer, vidIQ), none pairs 1280x720 with a target-KB compressor and a no-account promise; the other results were not read. [E: inference; low; https://buffer.com/free-tools/image-resizer/youtube; 2026-12-07]
- **Expected value:** Unknown; 42 impressions in 90 days is a small signal. Search Console movement on this query cluster is the test.
- **Effort:** S
- **Risks:** Presenting a size YouTube no longer recommends as if it were official; copy must say what YouTube Help states and cite the date; the preset list is a data change that may need the preset source test to allow a non-YouTube-listed size with its own note (test file not read in this pass). [E: inference; low; repo:tests/social-presets.test.ts; 2026-12-07]
- **Dependencies:** OPP-016, OPP-047.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-07 (round 9): fixes applied; see Review Summary.

### OPP-080 — Exact-size ladder pages (image target KB)

- **Category:** New feature
- **Source direction:** competitor gap
- **Problem:** SizeTune has only 20, 50 and 100 KB image pages; people search many other exact limits (5, 10, 15, 25, 30, 40, 60, 70, 80, 90, 150, 200, 300, 500 KB, 1 MB, 2 MB).
- **Proposed solution:** Extend the per-size template of OPP-001 in batches of about 5 pages. First tranche: 10, 15, 25, 30, 40 KB and 1, 2 MB. Gate each later batch on Search Console impressions for the previous one. The JPG to PDF ladder moves to OPP-036 and waits for it to ship. Acceptance: each page has at least 300 words of unique size-specific content (a real use case, a measured result at that size, an FAQ); no bare template pages.
- **Why it matters:** Largest long-tail surface and the cheapest, since the compressor already exists (OPP-001, OPP-036).
- **Evidence:** pi7 lists 21 exact-size image pages plus a 20-50 KB range, and 10 JPG to PDF under-size pages (verified by review). [E: fact; medium; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Competitive context:** pi7 lists these as separate pages in its homepage; ranking, traffic and quality of each page were not measured. [E: inference; low; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Expected value:** Unknown; long-tail query pages, test with Search Console impressions per page after indexing.
- **Effort:** M
- **Risks:** Thin near-duplicate pages risk a thin-content judgement; each page needs distinct copy and real size-specific tips; do not generate bare doorway pages.
- **Dependencies:** OPP-001, OPP-036, OPP-034.
- **Ratings:** user_value=4,strategic_alignment=5,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-13 (PASS WITH CHANGES): demand unproven for the site's 2,678 impressions baseline, so scores lowered and rollout batched; AdSense thin-content risk addressed by acceptance criteria.

### OPP-081 — Standard-dimension landing pages

- **Category:** New feature
- **Source direction:** competitor gap
- **Problem:** Searches such as 2x2 inch photo, 4x6 inch, 35x45 mm, 600x600 px and A4 size have no SizeTune page; the resizer supports cm, mm and inch but nothing is landable.
- **Proposed solution:** Landing pages for sizes not covered by passport entries OPP-008 and OPP-076: 600x600 px, A4, signature 6x2 cm and 50x20 mm, plus inch and mm variants. Passport sizes (2x2, 3x4, 4x6, 35x45 mm, 3.5x4.5 cm) go to OPP-008. DPI check and convert is split out as a separate idea since it needs engine work (OPP-018 covers DPI controls only). Official exam sizes stay with OPP-011 and OPP-078. Same 300-word unique-content rule and batching as OPP-080.
- **Why it matters:** Dimension queries are high-intent and unsourced-spec risk is avoided by using generic sizes.
- **Evidence:** pi7 lists about 8 plain dimension pages (11 passport and ID entries minus 3 passport-maker entries), 5 official-size pages and 2 DPI tools (verified by review). [E: fact; medium; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Competitive context:** pi7 lists these as separate pages in its homepage; ranking, traffic and quality of each page were not measured. [E: inference; low; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Expected value:** Unknown; long-tail query pages, test with Search Console impressions per page after indexing.
- **Effort:** M
- **Risks:** Labelling a size as an official requirement without a source; keep wording generic. DPI metadata writing needs a tested encoder path.
- **Dependencies:** OPP-018, OPP-008, OPP-011.
- **Ratings:** user_value=4,strategic_alignment=5,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-12-13 (PASS WITH CHANGES): overlap with OPP-008 and OPP-018 removed, scores lowered.

### OPP-082 — Reverse and generic image converters (JPG to KB reworded as a compression page; PNG to ICO and SVG stay in OPP-065; HEIC stays in OPP-002)

- **Category:** New feature
- **Source direction:** competitor gap
- **Problem:** SizeTune converts WebP, AVIF, JFIF and PNG to JPG, but not JPG to PNG, PNG to JPEG, WebP to PNG, JPEG to JPG or a generic any-to-JPG page.
- **Proposed solution:** One shared converter component with one landing page per pair, reusing the existing canvas conversion.
- **Why it matters:** Format pairs are a classic high-volume query family and the code is nearly done.
- **Evidence:** pi7 lists 14 converter pages including JPEG to PNG, PNG to JPEG, WebP to PNG and JPEG to JPG. [E: fact; medium; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Competitive context:** pi7 lists these as separate pages in its homepage; ranking, traffic and quality of each page were not measured. [E: inference; low; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Expected value:** Unknown; long-tail query pages, test with Search Console impressions per page after indexing.
- **Effort:** S
- **Risks:** Alpha handling when going PNG to JPEG (flatten on white) must be stated; HEIC stays deferred (OPP-002).
- **Dependencies:** OPP-012, OPP-046.
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=4,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-13 (PASS WITH CHANGES): cross-references added.

### OPP-083 — LaTeX to image

- **Category:** New feature
- **Source direction:** competitor gap
- **Problem:** Students and writers search for LaTeX to PNG; SizeTune has no maths-rendering tool.
- **Proposed solution:** Render LaTeX to PNG or SVG in the browser with a permissively licensed renderer (KaTeX or MathJax), downloadable with a target size.
- **Why it matters:** Cheap niche page that fits the education audience.
- **Evidence:** pi7 lists LaTeX to Image among its most used tools. [E: fact; medium; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Competitive context:** pi7 lists these as separate pages in its homepage; ranking, traffic and quality of each page were not measured. [E: inference; low; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Expected value:** Unknown; long-tail query pages, test with Search Console impressions per page after indexing.
- **Effort:** S
- **Risks:** Bundle weight of the renderer; licence check needed. Narrow demand.
- **Dependencies:** none
- **Ratings:** user_value=2,strategic_alignment=3,market_opportunity=2,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-12-13: no change; demand is only pi7 promotion, correctly low-scored.

### OPP-084 — Image adjust and fun filters

- **Category:** New feature
- **Source direction:** competitor gap
- **Problem:** No page for contrast, brightness, motion blur, deep fry or beautify; some overlap exists with photo effects (OPP-043).
- **Proposed solution:** Extend the photo-effects workbench with adjustment sliders and a few effects, each exposed as its own landing page.
- **Why it matters:** More entry pages from an existing canvas pipeline.
- **Evidence:** pi7 lists contrast, motion blur, deep fry and beautify as separate pages. [E: fact; medium; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Competitive context:** pi7 lists these as separate pages in its homepage; ranking, traffic and quality of each page were not measured. [E: inference; low; https://image.pi7.org/ (homepage tool list read 2026-12-13); 2026-12-13]
- **Expected value:** Unknown; long-tail query pages, test with Search Console impressions per page after indexing.
- **Effort:** S
- **Risks:** Beautify implies face retouching, which is OPP-057; leave that out. Fun filters have unclear intent and low return.
- **Dependencies:** OPP-043.
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-13: beautify dropped (OPP-057).

### Coverage map: image.pi7.org vs registry (2026-12-13)

Almost every pi7 tool already has a registry entry; the new gaps are OPP-080 to OPP-084. Already registered: passport and backgrounds (OPP-008), PDF tools (OPP-003, 019, 020, 037, 048, 055, 068), Word and PDF (OPP-049), background removal, blur background, object and text removal (OPP-031, 050), enhance and upscale (OPP-051), photos to video and slideshow (OPP-052), GIF, audio and invoice (OPP-054), OCR and jpg-to-text aliases (OPP-024), bulk resize (OPP-006), EXIF (OPP-021, 066), collage and join (OPP-041), crop shapes (OPP-040), handwriting and signature (OPP-053, 035), favicon (OPP-017), social sizes (OPP-016, 047), Instagram grid (OPP-023), retouch (OPP-057), localisation (OPP-010). Skipped on purpose: AI face generator (synthetic faces, no product link), Flipkart-only label cropper (merged in OPP-048), login and paid plan.

### OPP-085 — Home-page tool directory and search on /tools/

- **Category:** UX improvement
- **Source direction:** competitor gap
- **Problem:** The hub already exists: `/tools/` lists every tool by family from `src/data/tools.ts`, and "All tools" is in the main nav and the footer (FEATURE-012, OPP-034). What is missing is visibility at the entry point and a way to search. The home page shows a short "Start from the job you have" block, so a visitor on the busiest page sees few tools, while pi7's homepage lists every tool by category. [E: fact; high; repo:src/pages/index.astro, src/pages/tools.astro, src/layouts/Base.astro; 2026-12-13] [E: fact; medium; https://image.pi7.org/; 2026-12-13]
- **Proposed solution:** (1) Add a client-side search box to `/tools/` that filters the list as you type (links stay in the HTML, so crawlers still see them). (2) Add a compact "Browse all tools" block to the home page below the resizer, showing the family headings with the top tools of each and a link to `/tools/`; do not copy the full list. (3) Tighten `tests/tools-data.test.ts` so it covers every page in `src/pages`, not only pages typed `tool` or `home`. Only live tools are listed.
- **Why it matters:** Breadth is the strategy (PRODUCT.md); about 60 more tools are specced and each needs an entry point. Expected value is unknown.
- **Evidence:** pi7 uses a long home directory as its main navigation; whether it helps pi7 was not measured. [E: inference; low; https://image.pi7.org/; 2026-12-13]
- **Competitive context:** pi7 lists about 150 links on one page; usability was not tested. [E: inference; low; https://image.pi7.org/; 2026-12-13]
- **Expected value:** Unknown; test with home-to-tool click-through in analytics and clicks per tool page in Search Console.
- **Effort:** S
- **Risks:** A full list on the home page would duplicate `/tools/` and dilute link weight, so only a compact block ships; the search box must not shift layout (reserve its height); the resizer stays above the fold.
- **Dependencies:** OPP-034 (done).
- **Ratings:** user_value=3,strategic_alignment=4,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-13 FAIL on the first wording (hub and nav link already exist, score inflated); rewritten to the delta and rescored. Not re-reviewed.

### OPP-086 — DPI checker and converter

- **Category:** New feature
- **Source direction:** competitor gap
- **Problem:** Print and upload forms ask for 200, 300 or 600 DPI, but SizeTune only reads DPI in the checker and sets it through the resizer's print units (OPP-018); there is no page to check an image's DPI or to change it on its own. pi7 lists Convert DPI and Check DPI as separate tools. [E: fact; medium; https://image.pi7.org/; 2026-12-13] [E: fact; medium; repo:src/pages/check-image-size.astro, tests/dpi.test.ts; 2026-12-13]
- **Proposed solution:** A DPI page that shows the DPI stored in a JPG or PNG header and lets the user save a copy at 200, 300 or 600 DPI by writing the density field without resampling, with a plain note that DPI is a label, not extra detail. Reuse `src/components/tool/dpi.ts` (`stampDpi` writes JPEG JFIF and PNG pHYs on bytes without resampling; `readDpi` reads) and `src/components/check/dpi.ts`; WebP is skipped. [E: fact; high; repo:src/components/tool/dpi.ts, tests/dpi.test.ts; 2026-12-13]
- **Why it matters:** DPI queries are a standard pair with size queries and the engine already reads headers. Expected value unknown.
- **Evidence:** pi7 offers both tools. [E: fact; medium; https://image.pi7.org/; 2026-12-13] Demand was not measured. [E: unknown; low; search:none; 2026-12-13]
- **Competitive context:** pi7 only; other competitors not read. [E: inference; low; https://image.pi7.org/; 2026-12-13]
- **Expected value:** Unknown; test via Search Console impressions on DPI queries.
- **Effort:** S (writing code exists; this is a standalone page and SEO entry that overlaps the checker's DPI read in OPP-015 and the resizer's print units in OPP-018)
- **Risks:** Setting DPI can mislead users into thinking quality improves; copy must say so. WebP is not supported by the existing stamping code; say so on the page.
- **Dependencies:** OPP-018 (done).
- **Ratings:** user_value=3,strategic_alignment=3,market_opportunity=3,competitive_differentiation=2,business_impact=3,implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-13 (PASS WITH CHANGES): wrong file named and effort overstated; both fixed, rescored 61.

### OPP-087 — WhatsApp profile picture preset (no official size published)

- **Category:** New feature
- **Source direction:** competitor gap
- **Prior decision:** FEATURE-032's implementation log (2026-11-19) withheld the WhatsApp preset because no official page states a size, and OPP-047 was marked Implemented without it.
- **Problem:** pi7 has a WhatsApp DP page; SizeTune's social presets cover Instagram, LinkedIn and YouTube only, and the registry marks OPP-047 (WhatsApp DP, YouTube banner, Instagram no-crop) Implemented although no WhatsApp preset exists in `src/data/socialPresets.ts`. YouTube banner and Instagram no-crop are present. [E: fact; medium; https://image.pi7.org/; 2026-12-13] [E: fact; high; repo:src/data/socialPresets.ts; 2026-12-13]
- **Proposed solution:** Only if the owner accepts an unofficial size: add a WhatsApp platform with a profile-picture preset labelled as a common size, not a WhatsApp requirement, and change `tests/social-presets.test.ts` (line 57 asserts no WhatsApp preset). Otherwise leave it out. WhatsApp publishes no pixel size; third-party guides disagree (192, 500, 640 and 1080 px). [E: inference; low; search:web WhatsApp profile picture size; 2026-12-13]
- **Why it matters:** Closes the gap OPP-047 recorded as done; small effort. Expected value unknown.
- **Evidence:** pi7 lists "Resize for WhatsApp DP". [E: fact; medium; https://image.pi7.org/; 2026-12-13] The official size is not yet sourced. [E: unknown; low; search:none; 2026-12-13]
- **Competitive context:** pi7 only; others not read. [E: inference; low; https://image.pi7.org/; 2026-12-13]
- **Expected value:** Unknown.
- **Effort:** S
- **Risks:** Stating a WhatsApp size without an official source (preset source test requires a source, see OPP-079 notes); WhatsApp may not publish one.
- **Dependencies:** OPP-016, OPP-047.
- **Ratings:** user_value=2,strategic_alignment=2,market_opportunity=3,competitive_differentiation=2,business_impact=2,implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-12-13 (PASS WITH CHANGES): prior owner decision and the test now cited; size claim removed; rescored 47.

### OPP-088 — Print size in cm and inches on the image checker

- **Category:** UX improvement
- **Source direction:** internal product gap
- **Problem:** People looking for a photo pixel or resolution checker already see `/check-image-size/` (photo pixel checker 14 impressions at average position 13.3, check photo resolution 5 at 20.4, 90 days to 2026-12-17). [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-23] The page reports pixels, KB, type and stored DPI, but not how large the picture is in centimetres or inches. [E: fact; high; repo:src/components/CheckerTool.tsx; 2026-12-23] Autocomplete for "photo resolution checker" suggests "photo size checker in cm", "in mm" and "in inches", which shows the wording exists, not how often it is searched. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo%20resolution%20checker; 2026-12-23]
- **Proposed solution:** Show the picture's print size in cm and inches on the existing checker, at 300, 200 and 150 DPI and at the file's own DPI when it stores one, with a plain note that the size depends on the DPI chosen. Reuse the existing `printSize` helper. No new URL. Batch checking is left out: only one surfaced competitor was seen with it, and no user request was found.
- **Why it matters:** It answers a question the page's visitors plausibly have, on a page that already gets checker searches. [E: inference; low; ref:problem evidence above; 2026-12-23]
- **Evidence:** Visitors can already get this result one click away: the DPI page shows print size at the stored DPI and at 200, 300, 600 or a custom DPI, and the checker links to it as a related tool. The gain is one less click, plus WebP, which the DPI page does not accept. [E: fact; high; repo:src/components/DpiTool.tsx; 2026-12-23] [E: fact; high; repo:src/data/tools.ts; 2026-12-23] Three surfaced checkers show print size: imagetoolsuite [E: fact; medium; https://imagetoolsuite.pages.dev/dpi-checker; 2026-12-23], imageonline.io [E: fact; high; https://imageonline.io/ppi-checker/; 2026-12-23] and imagedimensionchecker [E: fact; high; https://imagedimensionchecker.pages.dev/; 2026-12-23]. No user statement asking for this was found. [E: unknown; low; search:Reddit archive was down; no forum post found]
- **Competitive context:** Catching up, not a differentiator. SizeTune's pass or fail against typed-in form rules remains the distinct part.
- **Expected value:** Small. The two queries total 19 impressions in 90 days. The audit estimates 0.5 extra clicks per 90 days for the whole page if its queries reached the bottom of page one. [E: inference; low; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-23] Too small to measure in 4 to 6 weeks. Cheaper alternative: a link to the DPI page beside the checker's resolution row.
- **Effort:** S — the calculation exists; needs a result row, copy, an FAQ entry and tests.
- **Risks:** Overlap with the DPI page (OPP-086), so the two pages need clearly different jobs; visitors may take a print size as proof that a form will accept the photo; low traffic either way.
- **Dependencies:** None. OPP-015 and OPP-086 are implemented.
- **Ratings:** user_value=2, strategic_alignment=3, market_opportunity=2, competitive_differentiation=2, business_impact=1, implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-23 (round 11, FAIL as first written): user_value lowered 3 to 2 and business_impact 2 to 1, score 55 to 47 (Backlog); positions corrected and the existing DPI-page result stated. Kept as Discovered, not proposed.

### OPP-089 — Clean the paper background of a photographed signature (white JPG or transparent PNG)

- **Category:** feature parity
- **Source direction:** competitor gap and internal product gap
- **Problem:** A signature photographed on paper often has a grey or shadowed background, while forms usually want dark ink on white. `/resize-signature/` only advises a clean photo. [E: fact; high; repo:src/components/SignatureTool.tsx; 2026-12-24] A basic form of whitening already exists elsewhere: `/photo-effects/` has a black-and-white cut-off slider and says it suits scans of signatures, but the signature page does not link to it. [E: fact; high; repo:src/pages/photo-effects.astro; 2026-12-24] The real gap is uneven shadows, keeping ink colour, transparent output and finding the feature. No user statement was found. [E: unknown; low; search:Hacker News signature transparent background; Reddit archive down]
- **Proposed solution:** Step 1 (S): link `/resize-signature/` to the existing black-and-white effect and to `/signature-maker/`. Step 2 (M): an optional "clean up paper" control in the signature resizer that handles uneven shadows, with a strength setting, a before and after view and a transparent PNG export. Off by default, no AI model, no new URL.
- **Why it matters:** It is a core signature job. The signature page has some search visibility (signature size reducer 20 kb: average position 8.4, 5 impressions in 90 days), but that query is about file size and does not show demand for clean-up. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]
- **Evidence:** Autocomplete returns ten suggestions each for "signature background remover", "signature white background" and "signature transparent background", which shows the wording exists, not its volume. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=signature%20background%20remover; 2026-12-24]
- **Competitive context:** Catching up. imageonline.io has "Clean up paper". [E: fact; high; https://imageonline.io/resize-signature/; 2026-12-24] ExamMint has a clean-up slider. [E: fact; high; https://resizer.exammint.in/signature-resizer/; 2026-12-24] onlineresult.in has a dedicated page with shadow removal, ink colour, transparent PNG and exam sizes. [E: fact; high; https://onlineresult.in/tools/signature-background-remover; 2026-12-24] Utills cleans signatures to transparent files. [E: fact; high; https://utills-web-tools.pages.dev/image/signature/; 2026-12-24] docset.in promotes a signature cleaner. [E: fact; medium; https://docset.in/blog/clean-signature-online-free-tool; 2026-12-24]
- **Expected value:** Unknown volume. Better results for existing signature visitors, and wording for background queries on the current page.
- **Effort:** M — S for the links alone; M covers a local threshold for uneven shadows, controls, tests on real photos and copy.
- **Risks:** Faint or coloured ink can be erased; ruled paper leaves lines; results on real phone photos are untested; a form may require an unedited scan, so the page must say to check.
- **Dependencies:** None. OPP-035 (signature maker) already exports drawn signatures as transparent PNG.
- **Ratings:** user_value=3, strategic_alignment=5, market_opportunity=2, competitive_differentiation=2, business_impact=2, implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-12-24 (round 13): score lowered from 67 to 61, existing black-and-white effect and two missed rivals added, cheaper first step added.

### OPP-090 — UPSC photo and triple-signature page (prepare and check both files in one visit)

- **Category:** product extension
- **Source direction:** unresolved user problem
- **Problem:** UPSC rejects files outside its rules. The signature must be exactly three signatures, one below another with clear gaps, in black ink on one unlined white sheet, scanned as one JPG named "signature", 20 to 100 KB and 350 to 500 pixels (the instruction does not say which side). The photo must be a JPG of 20 to 200 KB with the face covering about 75% on a white background, and a live photo is captured on the portal. [E: fact; high; https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf; 2026-12-24] SizeTune can crop and compress both files but names none of these rules and checks none of them. [E: fact; high; repo:src/components/SignatureTool.tsx; 2026-12-24]
- **Proposed solution:** One UPSC page that prepares the photo and the signed sheet, cleans the paper, helps with face coverage, checks the measurable rules and saves both files with the right names. It takes one photo of the signed sheet and never copies a signature or joins separate shots. It links the official instruction, shows the date it was read, keeps limits editable, and says that a pass is not a promise of acceptance. This is the only UPSC page; OPP-011 does not add a second one.
- **Why it matters:** It is a timed, cheap test of exam demand. Civil Services 2027 applications are scheduled for 13 January to 2 February 2027. [E: fact; medium; https://news.careers360.com/upsc-exam-calendar-2027-out-upsc-gov-in-cse-ifs-prelims-on-may-23-recruitment-exam-nda-na-cds-ii; 2026-12-24] Autocomplete for "triple signature upsc" gives maker, resizer, format, size and issue. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&gl=in&q=triple%20signature%20upsc; 2026-12-24]
- **Evidence:** Official instruction (PDF created 2026-02-04) and autocomplete wording. No volume. [E: unknown; low; search:no volume source available; 2026-12-24]
- **Competitive context:** Catching up in a crowded field. fincalculator.in already offers a one-sheet triple-signature tool. [E: fact; medium; https://fincalculator.in/signature-generator/upsc-signature-size; 2026-12-24] examresize.com and shrinkkb.com have pages for it. [E: fact; medium; https://examresize.com/upsc-signature-resize/; 2026-12-24] [E: fact; medium; https://shrinkkb.com/upsc-triple-signature/; 2026-12-24] The possible edge is both files on one page with a dated official source and an honest check.
- **Expected value:** Unknown. The page may not be indexed before 2 February, so the first season is mainly a test; UPSC has other application windows during the year.
- **Effort:** M — reuses trimming and the KB engine, but counting signatures and paper clean-up are new.
- **Risks:** The project policy puts UPSC on hold because sources conflict (docs/growth/LANDING_PAGE_STRATEGY.md) and asks for a guide and Search Console demand before exam tools, so the owner must grant an exception. Limits may change on 13 January and must be rechecked that day. An ESE 2027 notice reportedly allows up to 300 KB. Wrong advice can cost an applicant a form.
- **Dependencies:** An owner exception to the growth policy. Shares paper clean-up with step 2 of OPP-089.
- **Ratings:** user_value=4, strategic_alignment=5, market_opportunity=3, competitive_differentiation=2, business_impact=2, implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-12-24 (round 14): differentiation and business impact lowered (73 to 67), merged with the UPSC part of OPP-011, rules completed, timing and policy conflict added.

### OPP-091 — Discovery and trust basics (Bing and IndexNow, links to the PDF guides, icons, www redirect, guide sources and byline)

- **Category:** quality and foundation
- **Source direction:** internal product gap
- **Problem:** Small gaps make the site harder to find and trust. No PDF tool links to the PDF guides that gate the larger PDF work. [E: fact; high; repo:src/pages/merge-pdf.astro; 2026-12-24] Only the image checker links to one. [E: fact; high; repo:src/pages/check-image-size.astro; 2026-12-24] There is no IndexNow key. [E: fact; high; repo:public; 2026-12-24] `/favicon.ico` returns 404 [E: fact; high; https://sizetune.com/favicon.ico; 2026-12-24] and `www.sizetune.com` has no DNS record. [E: fact; low; search:DNS lookup of the www host returned nothing; 2026-12-24] The photo and PDF guides cite no outside source and all guides name "SizeTune" as author. [E: fact; high; repo:src/pages/guides; 2026-12-24]
- **Proposed solution:** Code: contextual links from PDF tools to the PDF guides, from photo tools to the photo guide that Google crawled but did not index, and to weakly linked pages, an IndexNow key and a ping on release, ICO and touch icons, sources and a named byline on guides. Owner: import the site into Bing Webmaster Tools and add the `www` redirect.
- **Why it matters:** It is cheap and supports every page. IndexNow notifies engines but does not guarantee indexing. [E: fact; high; https://www.indexnow.org/faq; 2026-12-24]
- **Evidence:** Direct checks above. No evidence that any single item raises traffic. [E: unknown; low; search:no controlled result found; 2026-12-24]
- **Competitive context:** Table stakes.
- **Expected value:** Small and indirect.
- **Effort:** S — several small independent edits.
- **Risks:** Low. The byline needs the owner's agreement on the name shown.
- **Dependencies:** Owner access to DNS and Bing. Extends growth backlog item G-08.
- **Ratings:** user_value=2, strategic_alignment=5, market_opportunity=2, competitive_differentiation=1, business_impact=2, implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-24 (round 14): 58 to 55; recommended first because it is cheap.

### OPP-092 — Copy a link that opens the tool with the same settings

- **Category:** product extension
- **Source direction:** internal product gap
- **Problem:** The image tool reads a size limit from the address, but nothing on the page creates such a link, so a user cannot send a friend or a customer the right settings. [E: fact; high; repo:src/components/tool/query.ts; 2026-12-24]
- **Proposed solution:** A "Copy link with these settings" button that carries only the limits, pixel size and format, never the picture or its name.
- **Why it matters:** It gives form helpers, cyber cafes and coaching groups something to pass on. That they would is an assumption. [E: assumption; low; search:cyber cafe resize website, none found; 2026-12-24]
- **Evidence:** None on sharing behaviour for comparable tools. [E: unknown; low; search:none found; 2026-12-24]
- **Competitive context:** onlineresult.in uses an address with an exam preset. [E: fact; medium; https://www.onlineresult.in/tools/exam-photo-resizer?preset=ssc; 2026-12-24]
- **Expected value:** Unknown and cannot be measured without a visit count.
- **Effort:** S — the address reader accepts only a maximum and minimum KB today; pixel size and format need new parsing.
- **Risks:** Addresses with settings must keep the canonical page address so they are not indexed as duplicates.
- **Dependencies:** None.
- **Ratings:** user_value=2, strategic_alignment=4, market_opportunity=2, competitive_differentiation=2, business_impact=1, implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-24 (round 14): 59 to 51, Backlog. Not proposed.

### OPP-093 — Clean shaded paper and trim correctly on the signature page

- **Category:** product improvement
- **Source direction:** internal product gap
- **Problem:** On a photographed signature with strong side shading, auto-trim kept a wide shaded area with the strokes in the top part of the result while saying it cropped to the ink, and the paper stayed grey. Test picture was generated, not a real photo. [E: fact; low; ref:visitor test of the live page; 2026-12-24] The trim uses one paper level for the whole picture. [E: fact; high; repo:src/components/tool/trim.ts; 2026-12-24]
- **Proposed solution:** Estimate the paper level locally before finding ink, and add a "make paper white" switch with before and after. This is step 2 of OPP-089; FEATURE-075 needs the same module.
- **Why it matters:** A signature that looks grey or badly cropped is likely to be rejected or abandoned. [E: assumption; low; ref:visitor test; 2026-12-24]
- **Evidence:** Two general rivals offer a white-paper option. [E: fact; medium; https://imageonline.io/resize-signature/; 2026-12-24]
- **Competitive context:** General rivals offer a white-paper option. [E: fact; medium; https://imageonline.io/resize-signature/; 2026-12-24] [E: fact; medium; https://cloudinary.com/tools/resize-signature; 2026-12-24]
- **Expected value:** Visitors who get a usable file; effect on traffic unknown.
- **Effort:** M — a pure module with tests, then the switch.
- **Risks:** Clean-up can erase faint ink, so it must be optional and comparable.
- **Dependencies:** Shares its module with FEATURE-075.
- **Ratings:** user_value=3, strategic_alignment=5, market_opportunity=2, competitive_differentiation=2, business_impact=2, implementation_feasibility=3
- **Reviewer notes:** Independent review 2026-12-24 (round 15, PASS WITH CHANGES: 0 Critical, 6 High, 7 Medium, 3 Low), all applied; corrected text not reviewed again. Ratings aligned with OPP-089.

### OPP-094 — Finish the task on a phone without long scrolling

- **Category:** product improvement
- **Source direction:** internal product gap
- **Problem:** At 375x667 the Download button after processing sat at about 1090 to 1730 px down the page on five tools, and the choose-file button was below the first screen on several tool pages. [E: fact; low; ref:visitor test of the live site in headless Chrome; 2026-12-24]
- **Proposed solution:** Put Download directly under the result heading, move details below it, and shorten the phone header and intro so the choose-file button is on the first screen.
- **Why it matters:** People who do not see the button may think the tool failed. [E: assumption; low; ref:visitor test; 2026-12-24]
- **Evidence:** No analytics, so how many give up is unknown. [E: unknown; low; search:none found; 2026-12-24]
- **Competitive context:** Not compared.
- **Expected value:** Better completion; no direct traffic effect expected.
- **Effort:** S.
- **Risks:** Header change affects every page; browser tests select these controls.
- **Dependencies:** None.
- **Ratings:** user_value=4, strategic_alignment=5, market_opportunity=2, competitive_differentiation=1, business_impact=3, implementation_feasibility=4
- **Reviewer notes:** Independent review 2026-12-24 (round 15, PASS WITH CHANGES: 0 Critical, 6 High, 7 Medium, 3 Low), all applied; corrected text not reviewed again.

### OPP-095 — Fill content gaps on pages that already appear in search

- **Category:** product improvement
- **Source direction:** internal product gap
- **Problem:** Pages shown in search earn almost no clicks, and some lack what was searched: the icon guide has no size table and the image checker no megapixels or aspect ratio. [E: fact; high; repo:src/content/guides/icon-sizes-and-sources.mdx; 2026-12-24] [E: fact; high; repo:src/components/check; 2026-12-24]
- **Proposed solution:** A sourced size table on the icon guide, and megapixels, aspect ratio and print size on the image checker. No Story preset (no readable official size) and no YouTube change (1280x720 is already a preset).
- **Why it matters:** The icon guide and these pages hold most non-brand impressions. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]
- **Evidence:** Gain cannot be estimated; positions are mostly low. [E: inference; low; ref:audit table; 2026-12-24]
- **Competitive context:** Rival icon guides lead with a size table. [E: fact; medium; https://favicon.io/tutorials/favicon-sizes/; 2026-12-24]
- **Expected value:** The best chance among the existing-page fixes of adding clicks.
- **Effort:** S.
- **Risks:** Sizes must come from official pages; unofficial ones must be labelled.
- **Dependencies:** Checker title is changed by FEATURE-043; build after it. Includes OPP-088.
- **Ratings:** user_value=3, strategic_alignment=5, market_opportunity=3, competitive_differentiation=2, business_impact=3, implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-24 (round 15, PASS WITH CHANGES: 0 Critical, 6 High, 7 Medium, 3 Low), all applied; corrected text not reviewed again. Print size (from OPP-088) is kept because the checker already reads the density and has a helper, so it costs a few lines.

### OPP-096 — Next step after download and help for HEIC photos

- **Category:** product improvement
- **Source direction:** internal product gap
- **Problem:** After a download there is no suggested next tool and no way to share; a HEIC file gets a refusal with no way forward. [E: fact; low; ref:visitor test; 2026-12-24] [E: fact; high; repo:src/components/tool/errors.ts; 2026-12-24]
- **Proposed solution:** A small panel after the result with two related tools and a share button (device share sheet or copy link), and a HEIC message that says how to get a JPEG.
- **Why it matters:** May bring people back or to others. [E: assumption; low; ref:judgement; 2026-12-24]
- **Evidence:** No sharing data exists. [E: unknown; low; search:none found; 2026-12-24]
- **Competitive context:** Not compared.
- **Expected value:** Unknown and unmeasurable without a visit count.
- **Effort:** S.
- **Risks:** Share must send only the page address, never a file or its name.
- **Dependencies:** HEIC decoding itself stays deferred (OPP-002).
- **Ratings:** user_value=2, strategic_alignment=4, market_opportunity=2, competitive_differentiation=1, business_impact=2, implementation_feasibility=5
- **Reviewer notes:** Independent review 2026-12-24 (round 15, PASS WITH CHANGES: 0 Critical, 6 High, 7 Medium, 3 Low), all applied; corrected text not reviewed again.
