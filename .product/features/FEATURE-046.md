---
type: feature-spec
id: FEATURE-046
opportunity: OPP-076
status: draft
product_revision: 3
created: 2026-11-29
---
# Indonesian exam-season pack (CPNS selfie and document sizes, pas foto 3x4 and 4x6)

## 1. Feature overview

One Indonesian-language page for people applying through the CPNS and SSCASN process. It links the official notices, presets the existing size tool for the selfie and document limits those notices state, and offers pas foto 3x4 and 4x6 sizes as presets inside the tool. It is one workbench, not one page per document or size, and it runs entirely in the browser.

## 2. Problem statement

CPNS 2026 account creation opened on 2026-11-14. One article gives a selfie limit of at most 200 KB, but says the rules rest on the CPNS 2024 requirements, and other sources conflict on photo, KTP and PDF limits. [E: fact; low; https://economy.okezone.com/read/2026/11/19/320/3254915/ini-cara-unggah-dan-aturan-swafoto-cpns-2026?page=all; 2026-11-29] Press coverage tells applicants who cannot upload a KTP to use online compressors. [E: fact; medium; https://katadata.co.id/amp/lifestyle/varia/6afaee353934b/solusi-tidak-bisa-upload-ktp-di-sscasn-berikut-langkahnya; 2026-11-29] A search suggestion exists for "kompres foto 1 mb". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=kompres+foto+1+mb; 2026-11-29] No search volume, SERP strength or user statement was gathered. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: capture time-bound live demand with an existing engine, for ad revenue, within the owner's multi-tool and any-geography direction. [E: fact; high; user:chat answer 2026-11-17; 2026-11-17] Many Indonesian compressor sites exist (not assessed), so differentiation rests on no upload, official-notice links and presets that match the notices. [E: unknown; low; search:competitors not assessed; 2026-11-29] Originating opportunity: OPP-076 (score 64, Needs evidence, Low confidence, effort M). Owner approved on 2026-11-29 ("Approve my picks"); approval does not upgrade the evidence. The seasonal window is short and today (2026-11-29) is already inside it, so delay reduces value. Search Console data after launch is the test of demand.

## 4. Target users and personas

- **CPNS applicant** — creating an SSCASN account or uploading a selfie, KTP and documents; the portal rejects files over a limit; wants the right size without uploading ID documents to a stranger's server.
- **Applicant needing a pas foto** — needs a 3x4 or 4x6 portrait at a given size and KB limit for a form.

## 5. User stories

- As an applicant, I want to see the official notice and the limit it states so that I know what the portal expects.
- As an applicant, I want the tool preset to that limit so that I can compress my selfie or KTP in one step.
- As an applicant, I want pas foto 3x4 and 4x6 sizes as presets so that my photo has the right proportions without calculation.
- As an Indonesian speaker, I want the page in Bahasa Indonesia so that I can follow it.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One Indonesian-language page combining reference content, links to the official notices, and the size tool preset to the notices' limits. | [Approved] |
| FR-2 | The preset values (selfie, KTP and document limits) are taken from the official SSCASN notice, read before they are set. | [Approved] |
| FR-3 | The page links the official notices and tells users to check them, because specifications conflict across sources and may change. | [Approved] |
| FR-4 | Pas foto sizes 3x4 and 4x6 are available as a preset list inside the tool. | [Approved] |
| FR-5 | No per-size or per-document pages; one distinct workbench with its own guide and FAQ text that passes the near-duplicate gates. | [Approved] |
| FR-6 | The Indonesian copy is reviewed for correctness before it is published. | [Approved] |
| FR-7 | No file is uploaded; everything runs client-side. | [Approved] |
| FR-8 | Existing verification gates pass. | [Approved] |
| FR-9 | The page declares `lang="id"` on its root element for its content. | [Suggestion] |
| FR-10 | Pas foto presets set pixel dimensions with a stated assumption of resolution, and combine with an optional KB limit. | [Suggestion] |
| FR-11 | Background colour handling for pas foto is limited to filling transparent areas with a chosen colour as existing tools do; background removal and replacement are not part of this feature. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages. | `verify:html` size budgets unchanged for existing routes. |
| NFR-2 | No third-party origins; no file content leaves the device. | `pnpm run verify:privacy` passes. |
| NFR-3 | Accessible UI, including for the Indonesian page. | Axe specs report 0 violations; keyboard operable; language of the page content is declared correctly. |
| NFR-4 | Stated limits are traceable and dated. | Every preset limit on the page names its source notice and the date it was read. |

## 8. User journeys and expected UX

Happy path: an applicant arrives from search, reads a short introduction in Indonesian, follows a link to the official notice if they want to check, picks a document type (selfie, KTP, other document, pas foto 3x4, pas foto 4x6) from the preset list in the tool, adds the file, sees before and after sizes, and downloads the result. If the preset limit cannot be reached, the tool says so as it does today.

States: empty, loading, error and success as on the existing tool, with their messages in Indonesian if the tool strings are translated (see Unresolved decisions). Reuse `ImageTool` with its max-KB default and dimension fields. [E: fact; high; repo:src/components/ImageTool.tsx; 2026-11-29] The page follows the converter page pattern: tool, `noscript` fallback, link to the main KB resizer, FAQ. [E: fact; high; repo:src/pages/webp-to-jpg.astro; 2026-11-29]

## 9. Technical considerations

**Constraints from the existing system:**
- Pages share `Base.astro`, which hard-codes `<html lang="en">`; `verify:html` only requires a valid `lang` value. [E: fact; high; repo:src/layouts/Base.astro; 2026-11-29] [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29]
- Localisation (OPP-010) is Discovered and has no approved language; the repo holds Hindi and hreflang back, and hreflang is "not needed unless Hindi pages are created". [E: fact; high; repo:SEO_ARCHITECTURE.md; 2026-11-29] This feature is the first non-English page; it does not by itself approve a general localisation scheme.
- `ImageTool` takes `defaultMaxKb`, `defaultFormat`, `defaultNoLimit` and has width, height and dpi fields. [E: fact; high; repo:src/components/ImageTool.tsx; 2026-11-29] The engine caps output at 16 MP. [E: fact; high; repo:src/lib/engine/limits.ts; 2026-11-29]
- The passport photo maker (OPP-008, FEATURE-011) is a draft with two BLOCKING decisions (liability stance; background replacement and licence). [E: fact; high; repo:.product/features/FEATURE-011.md; 2026-11-29] This feature must not depend on them.
- The official SSCASN notice has not been read for this spec; the 200 KB figure is from one low-confidence article and rests on CPNS 2024 rules. [E: unknown; low; search:official notice not yet read; 2026-11-29]
- Shared nav, footer and tool UI strings are English. [E: inference; medium; repo:src/layouts/Base.astro; 2026-11-29]

**Suggested approach [Suggestion — implementer may choose otherwise]:**
- Add optional `lang` and a preset list prop to the tool wrapper or page; presets carry label, max KB (or none), format, and optional pixel size.
- Pas foto pixel presets: 3x4 cm is about 354 x 472 px and 4x6 cm about 472 x 709 px at 300 dpi (computed from cm divided by 2.54 times 300); the resolution assumption is a decision below.
- Reference content: what to prepare, how to use the presets, FAQ, and links to the official notices, with the date the figures were last checked.
- Keep the page under one route (for example an Indonesian slug); no variant pages.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-5 | **Given** the build **When** routes are listed **Then** exactly one new route exists for this feature, and it contains the reference content, official-notice links and the tool. |
| AC-2 | FR-2, NFR-4 | **Given** each preset limit on the page **When** compared with the official SSCASN notice read for this feature **Then** the value matches the notice, and the page names the notice and the date it was read. |
| AC-3 | FR-2 | **Given** the figures cannot be confirmed in the official notice **When** the page is built **Then** that preset is omitted, and the page tells users to check the notice instead of showing an unverified number. |
| AC-4 | FR-3 | **Given** the page **When** it is rendered **Then** it contains links to the official notices (host verified by the owner) and a statement, in Indonesian, to check the notice because specifications conflict and may change. |
| AC-5 | FR-4, FR-10 | **Given** the preset list **When** the user selects pas foto 3x4 **Then** the tool's width and height fields show that preset's pixel size and the page states the resolution assumed; **When** the user selects 4x6 **Then** the fields show its pixel size. |
| AC-6 | FR-4, FR-10 | **Given** a pas foto preset and a KB limit **When** a photo is added **Then** the output has the preset's pixel dimensions and, if the limit is reachable, a size at or under it; if not, the tool shows its existing "cannot reach" message. |
| AC-7 | FR-5 | **Given** the build **When** the sitemap and routes are inspected **Then** no route exists per document type or per pas foto size, and the guide and FAQ text passes the near-duplicate gates. |
| AC-8 | FR-6 | **Given** the page copy **When** it is submitted for publication **Then** a named Indonesian-language reviewer has approved it, and the approval is recorded in the pull request. |
| AC-9 | FR-7, NFR-2 | **Given** a session that adds a file **When** the network log is recorded **Then** no request carries file content and no request goes to another origin. |
| AC-10 | FR-8, NFR-1 | **Given** the build **When** `verify:html`, `verify:html:strict` and `verify:privacy` run **Then** all pass and existing route budgets are unchanged. |
| AC-11 | FR-9, NFR-3 | **Given** the rendered page **When** its HTML is inspected **Then** the Indonesian content is marked as Indonesian (`lang="id"`) and axe reports 0 violations. |
| AC-12 | FR-11 | **Given** a pas foto with transparent areas **When** it is converted to JPG **Then** transparent areas are filled with the chosen colour; **and** no background-removal control or library is present. |
| AC-13 | FR-1 | **Given** JavaScript is off **When** the page loads **Then** a `noscript` message in Indonesian appears and the official-notice links still show. |

## 11. Edge cases

- Official notice figures differ from press figures → the official notice wins; the page cites the official one only, without repeating conflicting numbers.
- Notice changes after launch → the page shows the date checked; a stale-date check is a maintenance task, not code.
- The notice states limits in MB or in KB (1 MB is not 1000 KB in every source) → use the unit and value as the notice states; do not convert silently; the tool already treats KB explicitly.
- A selfie that is already under the limit → the tool returns it with the "already within limit" behaviour of the existing tool.
- A source below a stated minimum → the existing "below minimum" message; no padding. [E: fact; high; repo:BUILD_STATUS.md; 2026-11-17]
- PDF limits for documents → this feature compresses images only; a PDF notice limit is out of scope and the page says so.
- A very small selfie request or portrait orientation for 4x6 → preset sets portrait dimensions; a landscape source is cropped or fitted per the tool's existing fit control.

## 12. Error and failure scenarios

- Official notice link is dead or the host changes → link checks in review; the page still shows a "check the notice" instruction.
- Unsupported file (HEIC, PDF) → existing unsupported-type message; the page mentions the formats the tool takes.
- Indonesian string missing for a tool message → falls back to the English message; no blank text.
- Preset limit unreachable at a readable quality → the tool's existing warning appears.

## 13. Security and privacy considerations

- Data handled: personal identity documents (KTP) and portraits are processed in the browser only; no upload, storage or retention; no new trust boundary. [E: fact; high; repo:src/lib/engine/client.ts; 2026-11-29]
- The no-upload claim is the main value for this audience and must be true and visible in Indonesian copy; the privacy-page text must still match (owner to confirm nothing in the privacy page contradicts an Indonesian page).
- Official-notice links open external sites; they are plain links, not embeds or scripts, and use `rel` values already used for external links.
- Abuse: none new; the page makes no claim of official affiliation and must say it is not an official site (FR-3 text).

## 14. Out of scope

- A page per document, per size or per exam (no doorway pages).
- Background removal or replacement for pas foto (depends on OPP-008 decisions).
- Face and head-position guides, liability-bearing guarantees of acceptance.
- PDF compression of documents (OPP-003 and its gating).
- A general localisation scheme, hreflang and translation of the rest of the site (OPP-010).
- Other exams or countries.
- Tracking or analytics.

## 15. Dependencies

- The official SSCASN notice read and its figures recorded (gating item).
- OPP-008 / FEATURE-011 decisions for background colour (only if scope later widens beyond FR-11).
- OPP-010 (localisation) for the policy on language pages; this feature creates one page only.
- `ImageTool`, the engine, and `Base.astro` (language attribute).
- OPP-005 (multi-tool platform note) applies once a new page is committed; check it before adding navigation or shared layout.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Indonesian page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Impressions for compression queries during the exam window | unknown | none set (no volume data exists) | Search Console, queries filtered by Indonesian terms |
| Official-notice figures verified and dated on the page | 0 | 100% of shown presets | review against the notice (AC-2) |

## 17. Research references

- Originating opportunity: OPP-076
- [E: fact; low; https://economy.okezone.com/read/2026/11/19/320/3254915/ini-cara-unggah-dan-aturan-swafoto-cpns-2026?page=all; 2026-11-29] Account creation opened 2026-11-14; selfie "at most 200 KB"; rules rest on CPNS 2024; sources conflict.
- [E: fact; medium; https://katadata.co.id/amp/lifestyle/varia/6afaee353934b/solusi-tidak-bisa-upload-ktp-di-sscasn-berikut-langkahnya; 2026-11-29] Press tells applicants to use online compressors.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=kompres+foto+1+mb; 2026-11-29] Query exists.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content policy; basis for the one-workbench gate.

## 18. Unresolved decisions

- [BLOCKING] Official SSCASN notice: someone must read the current official notice (CPNS 2026 and any applicable notice for the selfie, KTP and other documents), record the limits, the notice URL and the date read, and confirm the official host. Until then the preset numbers cannot be set (FR-2). The opportunity itself gates the item on this. Resolution: the owner supplies the notice or figures, or tells the implementer to fetch and record them.
- Indonesian copy review: who reviews (a named native speaker) and when; required before publication (AC-8), not before building. Not blocking start.
- Whether tool strings (labels, errors, messages) are translated into Indonesian or only the page copy; and whether shared nav and footer stay English on this page. Default: translate page copy only; tool and chrome stay English. Not blocking.
- Language handling: set `lang="id"` for the whole page or only the content area (shared chrome is English), and whether any hreflang or a language switcher is added (default: none). Not blocking.
- Pas foto resolution assumption (for example 300 dpi) and whether other sizes (for example 2x3, 3x4 in other conventions) are wanted. Not blocking; default is 3x4 and 4x6 at 300 dpi as a Suggestion.
- Background colour for pas foto: this relates to OPP-008 decisions (liability stance, background replacement and licence), which remain open. Default for this feature: fill transparent areas only (FR-11). Not blocking; revisit when OPP-008 is decided.
- Whether to add a visible "not an official site, check the notice" disclaimer wording (owner approves the Indonesian text). Not blocking.
- Whether to set a review date for the page after the exam window closes (maintenance). Not blocking.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `src/components/ImageTool.tsx`, `src/pages/webp-to-jpg.astro`, `src/layouts/Base.astro`, `src/lib/engine/limits.ts`, `scripts/verify-html.mjs`, `scripts/verify-privacy.mjs`, `.product/features/FEATURE-011.md`, `SEO_ARCHITECTURE.md`, OPP-010 and OPP-076 in `.product/opportunities.md`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements. Do not set any preset number until the BLOCKING decision is resolved.
- **Suggested verification:** AC-2 to AC-4 by manual comparison with the official notice and a link check; AC-1, AC-7, AC-10 by `pnpm run build`, `verify:html`, `verify:html:strict`, `verify:privacy`; AC-5, AC-6, AC-12, AC-13 by Playwright e2e on the new page; AC-9 by the network log; AC-8 by recorded reviewer approval; AC-11 by axe specs and HTML inspection.
