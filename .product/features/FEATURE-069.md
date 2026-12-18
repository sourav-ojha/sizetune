---
type: feature-spec
id: FEATURE-069
opportunity: OPP-029
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Developer and encoder converters (base64 image and text, hex to RGBA, JSON formatter, UUID and hash)

## 1. Feature overview

Add one client-side developer workbench page with a small set of distinct converters: base64 for text and images, hex to RGBA, a JSON formatter, a UUID generator and a hash generator. [Approved] Everything runs in the browser with built-ins (Web Crypto, JSON, FileReader) and no upload; the outcome is a breadth tool that adds a developer audience to SizeTune.

## 2. Problem statement

Developers convert and format data often; autocomplete shows base64 image variants, "json formatter" and "hex to rgb". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+base64+converter+online; 2026-11-17] The base64 SERP is crowded with dev-tool sites and pages.dev clones. [E: inference; low; search:image to base64 converter online; 2026-11-17]

## 3. Business justification

Objective: breadth of free client-side tools on one domain. The build is trivial (effort S) and OPP-005 (multi-tool platform) is the dependency; the hub in `src/data/tools.ts` already lists tools of several families. [E: fact; high; repo:src/data/tools.ts; 2026-12-13] Competitive context is saturated, and developer audiences block ads heavily per a vendor claim. [E: fact; low; https://carbonads.net/blog/developer-advertising-guide-2026; 2026-11-17] The independent review noted the audience sits outside PRODUCT.md and the SERP is saturated; the user approved it anyway, so expected value is unknown and Search Console data after launch is the test. Originating opportunity: OPP-029. Timestamps are out of scope; they live in OPP-027, built at `/date-calculators/`.

## 4. Target users and personas

- **Web developer** — pastes an API response, a colour or a small image while working; wants a quick result without sending data to a server and without sign-up.
- **Student or hobbyist** — needs an occasional UUID, hash or base64 string and does not want to install anything.

## 5. User stories

- As a web developer, I want to turn an image into a base64 data URL so that I can inline it in CSS or HTML.
- As a developer, I want to encode and decode base64 text so that I can read a token or payload.
- As a front-end developer, I want to convert hex to RGBA (and back) so that I can use the colour in CSS.
- As a developer, I want to format, minify and validate JSON so that I can read an API response.
- As a developer, I want to generate UUIDs and hashes so that I can use them as test ids or checksums.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide a single page (one workbench with a tab or section per converter, not one URL per converter) containing: base64 text encode and decode, base64 image to data URL, hex to RGBA, a JSON formatter, a UUID generator and a hash generator. | [Approved] |
| FR-2 | Each converter uses browser built-ins (Web Crypto, JSON, FileReader) or a tiny library; no network request carries user input. | [Approved] |
| FR-3 | Base64 text handles UTF-8 (non-ASCII text round-trips) and reports invalid base64 input with a plain message. | [Suggestion] |
| FR-4 | Image to base64 accepts one image file by choosing or dropping it, shows the data URL and the raw base64 with a copy button, and reports the encoded length; a decode direction (paste base64, preview and download the image) is included. | [Suggestion] |
| FR-5 | Hex to RGBA accepts 3, 4, 6 and 8 digit hex with or without `#`, outputs `rgb()`/`rgba()` and the channel values, and converts RGBA back to hex. | [Suggestion] |
| FR-6 | The JSON formatter offers format (2-space indent), minify and validate; on invalid JSON it shows the parser message and keeps the input unchanged. | [Suggestion] |
| FR-7 | The UUID generator makes version 4 UUIDs with `crypto.randomUUID()`, a count of 1 to 50, and a copy-all button. | [Suggestion] |
| FR-8 | The hash generator computes SHA-1, SHA-256, SHA-384 and SHA-512 of typed text with `crypto.subtle.digest`, as lowercase hex, with a copy button. | [Suggestion] |
| FR-9 | Add one entry to `TOOLS` in `src/data/tools.ts` and give the page its own title, description, H1, canonical, `webApplicationLd` JSON-LD, guide text and FAQ so it passes the near-duplicate gates. | [Approved] |
| FR-10 | Timestamp conversion is not included (covered by OPP-027). | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No upload and no storage: input stays in memory and is never sent, stored or logged. | Network tab shows no request after load; `verify-privacy` passes with no storage allowlist change |
| NFR-2 | Accessible: every control has a label, results are announced politely, tab order is logical, targets are at least 44 px high (`min-h-11` classes in `src/components/tool/ui.ts`). | Existing a11y and `verify` checks green |
| NFR-3 | Responsive on a 360 px wide screen without horizontal scroll. | Manual check at 360 px |
| NFR-4 | A 5 MB image encodes without freezing the page for more than 2 seconds on a mid-range laptop. | Manual timing |
| NFR-5 | No inline styles or external scripts (CSP). | `verify` green |

## 8. User journeys and expected UX

Visitor opens `/developer-converters/` (slug is a [Suggestion]), picks a tab, pastes or drops input and sees the result update at once with a copy button. States: empty (hint text and an example button), error (red message under the field, input kept), success (result plus copy confirmation). Follow the layout of the existing multi-section tool at `/text-tools/` (hero, island, Prose, RelatedTools).

## 9. Technical considerations

**Constraints from the existing system:**
- Pages are Astro files mounting a Preact island with `client:load`, plus `Hero`, `Prose`, `RelatedTools`, `webApplicationLd`. [E: fact; high; repo:src/pages/text-tools.astro; 2026-12-13]
- Shared Tailwind class strings live in `src/components/tool/ui.ts`; the code uses no inline styles because the CSP forbids them. [E: fact; high; repo:src/components/tool/ui.ts; 2026-12-13]
- Pure logic is kept in `src/lib/*.ts` and unit-tested without DOM (for example `src/lib/textcalc.ts` with `tests/textcalc.test.ts`). [E: fact; high; repo:src/lib/textcalc.ts; 2026-12-13]
- A single-workbench rule is tested (`tests/text-page.test.ts`), and the opportunity's acceptance gate forbids per-keyword pages. [E: fact; high; repo:tests/text-page.test.ts; 2026-12-13] [E: fact; medium; repo:.product/opportunities.md; 2026-12-13]
- `scripts/verify-privacy.mjs` scans built JS for cookies, web storage, IndexedDB and unaudited primitives, and the tests assert that app chunks contain no flagged primitive. [E: fact; high; repo:tests/verify-privacy.test.ts; 2026-12-13]
- The worker script CSP is `connect-src 'none'`; page headers set `frame-ancestors 'none'`. [E: fact; high; repo:public/_headers; 2026-12-13]
- The privacy page says the code sets no cookies and uses no web storage; this feature must not change that. [E: fact; high; repo:src/pages/privacy.astro; 2026-12-13]
- The hub reads `TOOLS`; `FamilyKey` currently has no developer family. [E: fact; high; repo:src/data/tools.ts; 2026-12-13]
- Dependencies in `package.json` are minimal (Preact, Astro, `qrcode-generator`). [E: fact; high; repo:package.json; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** One island `DevTools.tsx` with tabs, pure helpers in `src/lib/devconv.ts` (base64 UTF-8 via `TextEncoder`, hex parser, JSON wrapper, hash via `crypto.subtle`), and no new dependency. Add a `developer` family or use `generators`/`text` in `TOOLS` with `related` links to `/text-tools/`, `/qr-code-generator/` and `/date-calculators/`. Accept images with the existing intake (`src/components/tool/useIntake.ts`, `Dropzone.tsx`) or a plain file input.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-9 | **Given** the built site **When** the page is opened **Then** it has the six converters on one URL, a unique title, H1, description and canonical, and exactly one entry in `TOOLS` (checked by test). |
| AC-2 | FR-2, NFR-1 | **Given** the page is open **When** any converter is used **Then** no network request is made and `pnpm run verify` (privacy scan) passes with no new allowlisted primitive. |
| AC-3 | FR-3 | **Given** the text "héllo ✓" **When** it is base64-encoded then decoded **Then** the original text is returned; **and given** `!!!` **When** decoded **Then** a plain "not valid base64" message shows. |
| AC-4 | FR-4 | **Given** a PNG file **When** it is chosen **Then** a `data:image/png;base64,...` string and the length are shown and copy puts it on the clipboard; **and given** that string pasted in decode mode **Then** the image previews. |
| AC-5 | FR-5 | **Given** `#ff8800` **When** converted **Then** `rgb(255, 136, 0)` shows; **given** `#f80c` **Then** `rgba(255, 136, 0, 0.8)` shows; **given** `#12` **Then** an error shows. |
| AC-6 | FR-6 | **Given** `{"a":1,"b":[2]}` **When** Format is pressed **Then** it is shown with 2-space indent; **When** Minify is pressed **Then** no whitespace remains; **given** `{"a":` **Then** the parser message shows and the input is unchanged. |
| AC-7 | FR-7 | **Given** a count of 3 **When** Generate is pressed **Then** three distinct lowercase UUIDs matching `^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$` show; a count of 0 or 51 is rejected with a message. |
| AC-8 | FR-8 | **Given** the text `abc` **When** SHA-256 is chosen **Then** the result is `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`; SHA-1 of `abc` is `a9993e364706816aba3e25717850c26c9cd0d89d`. |
| AC-9 | FR-10 | **Given** the page **When** read **Then** it has no timestamp converter and links to `/date-calculators/` for timestamps. |

## 11. Edge cases

- Empty input → result area shows the empty hint, no error.
- Very large JSON (over 2 MB) → still formats, or shows "too large for this page" instead of freezing (limit is a [Suggestion]).
- JSON that is a bare string or number → valid, formatted as is.
- Image larger than 5 MB → warning about the long string, still encodes.
- Non-image file chosen for image mode → "That file is not an image."
- Base64 with line breaks or URL-safe characters (`-`, `_`) → accepted when decoding.

## 12. Error and failure scenarios

- `crypto.subtle` unavailable (non-secure context or old browser) → "This browser cannot make hashes" message; other tabs keep working.
- FileReader fails → "Could not read that file."
- Clipboard write denied → the text stays selected and the message says to copy it by hand.

## 13. Security and privacy considerations

No new data or trust boundary: input stays in browser memory, nothing is sent, stored or logged, and the privacy page claim of no web storage stays true. Users may paste secrets (tokens, keys); the page says so and does not keep them. Hashes of short or guessable text are not secure; the guide says SHA hashes here are for checksums, not password storage.

## 14. Out of scope

- Timestamp converter (OPP-027).
- One page per converter, per hash type or per image format (acceptance gate).
- Server-side processing, accounts, history or saved inputs.
- JWT, regex, SQL formatting and other developer tools beyond the list.
- Ad work (OPP-004) and AdSense decisions.

## 15. Dependencies

- OPP-005 multi-tool platform (hub, related tools).
- OPP-027 date calculators (link target only).
- No third-party service.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and clicks for the page after 28 days | 0 (page does not exist) | Unknown; set after first data | Search Console, per URL |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |
| Pages passing near-duplicate gate | n/a | 100% | Existing tests in CI |

## 17. Research references

- Originating opportunity: OPP-029
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=image+to+base64+converter+online; 2026-11-17] query exists.
- [E: fact; low; https://carbonads.net/blog/developer-advertising-guide-2026; 2026-11-17] developers block ads (vendor claim).
- [E: fact; high; repo:src/data/tools.ts; 2026-12-13] hub structure.
- [E: fact; high; repo:public/_headers; 2026-12-13] CSP headers.

## 18. Unresolved decisions

- Final URL slug and hub family: [Suggestion] `/developer-converters/` and a new `developer` family; the implementer may pick `generators` to avoid a new family.
- MD5 is not offered because Web Crypto does not support it; adding it needs a library and a licence check. [Suggestion] leave it out.
- The independent review recorded that this opportunity failed admission (audience outside PRODUCT.md); the user later approved it. Confirm the developer audience is wanted if PRODUCT.md is revised.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/pages/text-tools.astro`, `src/components/TextTools.tsx`, `src/lib/textcalc.ts`, `src/data/tools.ts`, `src/components/tool/ui.ts`, `public/_headers`, `tests/text-page.test.ts`, `tests/tools-data.test.ts`, `tests/verify-privacy.test.ts`, `src/pages/privacy.astro`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-3 to AC-8 as unit tests on `src/lib/devconv.ts`; AC-1 and AC-9 as a build or page test like `tests/text-page.test.ts`; AC-2 via `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-14 | feat/feature-069-developer-and-encoder-converters-base64- | AC-1 to AC-9 | none | `pi transition OPP-029 Implemented` (pi not run); Search Console impressions after 28 days; confirm developer audience is wanted if PRODUCT.md is revised | Tier T2, single agent plus an independent reviewer sub-agent (0 Critical or High; Mediums fixed: stale JSON result, 16+ digit integer warning, announced results, copy assertion). No new dependency. Slug `/developer-converters/`, family `developer` (reused). Pure logic in `src/lib/devconv.ts`, island `src/components/DevTools.tsx`. No `verify-lib` allowlist change. MD5 not offered. Duplicate JSON keys are not warned about. |
