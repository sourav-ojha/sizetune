---
type: feature-spec
id: FEATURE-068
opportunity: OPP-064
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Data converters and formatters (CSV, JSON, XML, YAML; SQL, HTML formatters; minifiers; URL encode; px to rem)

## 1. Feature overview

Add one converter page with from and to selectors (CSV, JSON, XML, YAML) and one formatter page with language tabs (SQL, HTML, plus minifiers, URL encode and decode, px to rem), extending the developer tools of OPP-029. [Approved] Only open-licence parsers are used (papaparse, MIT; avoid the old `xlsx` npm package). [Approved] Everything runs in the browser. [Approved]

## 2. Problem statement

People search for "csv to json converter", "yaml to json converter online", "sql formatter online free", "px to rem converter" and "url encoder decoder online". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=csv+to+json+converter; 2026-12-13] SizeTune has none of these. Demand size is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-12-13]

## 3. Business justification

Ahrefs names YAML to JSON (KD 1) and PSD to PNG (KD 4) as winnable converter terms, and TinyWow lists about ten data converters. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-12-13] [E: fact; low; https://tinywow.com/; 2026-12-13] Incumbents are convertcsv.com, jsonformatter.org and others (assumption). Risks: developer audience pays less per ad, SQL formatting needs a bundled library, regex and JWT tools are not proposed because of strong incumbents. Originating opportunity: OPP-064.

## 4. Target users and personas

- **Developer or analyst** — has data in one format and needs another, or messy SQL or HTML to tidy; dislikes uploading company data to a server.
- **Front-end developer or designer** — needs px to rem or an encoded URL fast.

## 5. User stories

- As an analyst, I want to convert a CSV file's content to JSON so that I can use it in code.
- As a developer, I want to convert YAML to JSON and back so that I can check a config.
- As a developer, I want to format SQL and HTML so that I can read them.
- As a designer, I want px to rem so that I can size type in CSS.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | A converter page shall convert between CSV, JSON, XML and YAML using from and to selectors. | [Approved] |
| FR-2 | A formatter page shall have language tabs for SQL and HTML formatting. | [Approved] |
| FR-3 | The feature shall include minifiers, URL encode and decode, and px to rem. | [Approved] |
| FR-4 | Only open-licence parsers shall be used (papaparse MIT); the old `xlsx` npm package shall not be used. | [Approved] |
| FR-5 | All processing shall run in the browser with no upload. | [Approved] |
| FR-6 | CSV parsing shall use papaparse with header-row option, delimiter auto-detect and quoted-field handling; JSON to CSV shall flatten an array of flat objects and reject or flatten nested values per a stated rule. | [Suggestion] |
| FR-7 | Output shall show a copy button and a download button (file named by format), and input may be loaded from a local file via the file picker, read in the browser. | [Suggestion] |
| FR-8 | Formatter output shall be adjustable by indent (2 or 4 spaces, tab) and SQL keyword case (upper or leave). | [Suggestion] |
| FR-9 | Minifiers shall cover JSON, HTML, CSS and JavaScript only if a safe open-licence minifier is chosen; otherwise JSON, HTML whitespace and CSS only. | [Suggestion] |
| FR-10 | URL tab shall offer encode and decode for component and full-URI modes and report malformed percent-sequences. | [Suggestion] |
| FR-11 | px to rem shall take a root font size (default 16) and convert both ways, with a table of common values. | [Suggestion] |
| FR-12 | Each page shall have a hub entry in `src/data/tools.ts`, a unique title, description, H1, canonical and `webApplicationLd`, and prose of 300 or more words. | [Suggestion] |
| FR-13 | The JSON formatter and Base64 tools of OPP-029 (FEATURE-069) shall be reused, not duplicated, if they exist when this is built. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No network request carries user data. | `pnpm run verify:privacy` passes |
| NFR-2 | A 1 MB CSV converts without freezing the page for more than 1 s, or work runs in a worker. | Timed test on CI or manual check; a size cap with a message otherwise |
| NFR-3 | Parser and formatter libraries are loaded only on the page that needs them. | Build output: no parser chunk in other pages |
| NFR-4 | Added libraries are MIT, ISC, BSD or Apache-2.0, with the licence recorded. | Review of `package.json` and registry |
| NFR-5 | Accessible labelled selectors, textareas and error messages linked to inputs. | Existing a11y checks pass |

## 8. User journeys and expected UX

Visitor opens the converter, pastes data or picks a file, chooses From and To, sees the output (live or on a Convert button), copies or downloads it. On the formatter page, picks a tab, pastes, sees formatted output. States: empty (hint), valid (output), parse error (message with line or position where the parser gives one, output cleared), oversize (cap message). Uses shared UI from `src/components/tool/ui`. [E: fact; high; repo:src/components/TextTools.tsx:1-4; 2026-12-13]

## 9. Technical considerations

**Constraints from the existing system:** Tools are Astro pages hosting Preact components with logic in `src/lib` and tested in `tests/`. [E: fact; high; repo:src/pages/text-tools.astro:1-15; 2026-12-13] No CSV, YAML, XML or SQL libraries are dependencies now (only preact, astro, qrcode-generator and fonts among others). [E: fact; high; repo:package.json:23-35; 2026-12-13] papaparse is MIT. [E: fact; high; https://registry.npmjs.org/papaparse/latest; 2026-12-13] The hub is `src/data/tools.ts` checked by `tests/tools-data.test.ts`, and a source-conventions test exists at `tests/source-conventions.test.ts`. [E: fact; high; repo:tests/tools-data.test.ts; 2026-12-13] `scripts/verify-privacy.mjs` scans built JS for network primitives, which new libraries must pass. [E: fact; high; repo:tests/verify-privacy.test.ts:1-10; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** `src/lib/dataconv.ts` with pure functions per pair routed through an intermediate JS value (parse to value, then serialise). Candidate libraries, each to be checked for licence, size and absence of network calls before adding: papaparse (CSV), a YAML parser, an XML parser and builder, a SQL formatter, and a hand-written or small HTML formatter. Lazy-load each with dynamic `import()`. Pages: `/data-converter/` and `/code-formatter/` (names open, see section 18); px to rem and URL tabs may live on the formatter page as additional tabs.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-6 | **Given** the CSV "name,age\nAsha,30\nRaj,25" with header on **When** converted to JSON **Then** the output parses to `[{"name":"Asha","age":"30"},{"name":"Raj","age":"25"}]` (or numbers if a type option is on and shown). |
| AC-2 | FR-6 | **Given** a CSV field with a quoted comma and a quoted newline **When** converted **Then** the field is kept as one value. |
| AC-3 | FR-1 | **Given** the YAML "a: 1\nb:\n  - x\n  - y" **When** converted to JSON **Then** the output is `{"a":1,"b":["x","y"]}` when parsed; **and when** converted back to YAML **Then** it parses to the same value. |
| AC-4 | FR-1 | **Given** `<r><i id="1">a</i></r>` **When** converted from XML to JSON **Then** attributes and text are both preserved in a documented shape, and JSON to XML round-trips that shape. |
| AC-5 | FR-1 | **Given** invalid input for the chosen From format **When** converted **Then** a message names the format and the position if available, the output is empty and the page does not throw. |
| AC-6 | FR-6 | **Given** JSON with a nested object **When** converted to CSV **Then** the stated rule applies (flattened keys such as "a.b", or a clear error) and the rule is shown on the page. |
| AC-7 | FR-2, FR-8 | **Given** `select a,b from t where x=1` **When** formatted as SQL with uppercase keywords and 2-space indent **Then** keywords are uppercase and clauses start on new lines, and formatting the output again returns the same text. |
| AC-8 | FR-2 | **Given** `<div><p>Hi</p></div>` **When** formatted as HTML **Then** the output is indented with child tags on separate lines and the text is unchanged. |
| AC-9 | FR-3, FR-9 | **Given** JSON with whitespace **When** minified **Then** the output has no insignificant whitespace and parses to the same value. |
| AC-10 | FR-10 | **Given** "a b&c" **When** URL-encoded in component mode **Then** the result is `a%20b%26c`; **and given** "%E0%A4%A" **When** decoded **Then** a malformed-sequence message shows. |
| AC-11 | FR-11 | **Given** root size 16 **When** 24 px is converted **Then** 1.5 rem shows; **and when** 0.75 rem is converted **Then** 12 px shows; a root size of 0 or less shows an error. |
| AC-12 | FR-4, NFR-4 | **Given** `package.json` after the change **When** reviewed **Then** the `xlsx` package is absent and each added library has a recorded permissive licence. |
| AC-13 | FR-5, NFR-1 | **Given** any conversion **When** it runs **Then** no network request carries the data and `pnpm run verify:privacy` passes. |
| AC-14 | FR-12 | **Given** `TOOLS` **When** tests run **Then** each new page has a hub entry, a real page file, at least two related tools, unique title and description, and 300 or more words of prose. |
| AC-15 | NFR-3 | **Given** the build **When** chunks are inspected **Then** converter and formatter libraries appear only in chunks loaded by their own pages. |

## 11. Edge cases

- CSV with a BOM, mixed line endings, empty trailing line, or duplicate header names: handled and noted; duplicates get a suffix.
- CSV values are strings by default; numeric typing is an option.
- Empty input: empty output, no error.
- YAML anchors, multi-document files and custom tags: unsupported ones produce a clear message; multi-document is rejected or the first is used, per decision in section 18.
- XML with namespaces, CDATA or comments: documented handling.
- Very wide or large input: size cap with message.
- URL decode of "+" signs: treated per mode and stated.

## 12. Error and failure scenarios

- Parse error → inline message with position, output cleared.
- Library chunk fails to load (offline) → message "Could not load the converter, reload and try again"; no partial output.
- File too large for the page cap → message with the cap; nothing is read further.
- File not text (binary) → message; no attempt to parse.

## 13. Security and privacy considerations

Pasted data may be sensitive (customer lists, configs); it stays in the browser and is not stored, logged or sent. Parsers must run on untrusted text without executing it: YAML must use a safe schema (no custom tag or function construction), and XML input must not resolve external entities. HTML formatting must not render or execute the input; show output as text only. Added libraries are checked by `verify:privacy` for network primitives.

## 14. Out of scope

- Excel (xlsx, xls) and other binary formats, and the old `xlsx` npm package.
- Regex tester, JWT decoder, cron generator (dropped for strong incumbents).
- Server-side conversion, accounts, saved history, API.
- One page per conversion pair (for example "csv-to-json" pages); the opportunity requires one workbench.
- The JSON formatter, Base64 and hash tools (OPP-029, FEATURE-069).

## 15. Dependencies

- OPP-029 (Approved, FEATURE-069, not yet built): shared JSON formatter and developer tools family. If it is not built first, this feature must not block on it; JSON parsing here uses `JSON.parse` directly.
- Third-party libraries to be chosen (section 18); papaparse is confirmed MIT.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions per new page after 28 days | 0 (pages do not exist) | Set after first data | Search Console, per URL |
| Total JS shipped to existing pages | Current build size | No increase | Build output comparison |

## 17. Research references

- Originating opportunity: OPP-064
- [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-12-13] YAML to JSON listed at KD 1 as a winnable term.
- [E: fact; high; https://registry.npmjs.org/papaparse/latest; 2026-12-13] papaparse is MIT.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=sql+formatter+online+free; 2026-12-13] a SQL formatter query exists.

## 18. Unresolved decisions

- Libraries for YAML, XML and SQL formatting: licence, size and no-network check needed before adding. [Suggestion] pick an MIT or ISC library per format and record it in the pull request; hand-write the HTML formatter and minifiers if no small safe option exists.
- Page URLs and number of pages: [Suggestion] `/data-converter/` and `/code-formatter/`, with URL encode and px to rem as tabs on the formatter page.
- Whether JS and CSS minifiers are included (FR-9). [Suggestion] JSON, HTML whitespace and CSS only.
- Nested JSON to CSV rule: flatten with dot keys or reject. [Suggestion] flatten with dot keys, arrays joined by index.
- XML to JSON shape for attributes and text. [Suggestion] `@attr` keys and `#text`.
- Multi-document YAML: first document only or reject. [Suggestion] reject with a message.
- Build order against OPP-029 and whether to reuse its JSON formatter (FR-13). [Suggestion] build independently if FEATURE-069 is not yet merged.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/TextTools.tsx`, `src/pages/text-tools.astro`, `src/pages/_seo.ts`, `src/data/tools.ts`, `tests/tools-data.test.ts`, `tests/verify-privacy.test.ts`, `tests/source-conventions.test.ts`, `package.json`, and `.product/features/FEATURE-069.md`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-11 as unit tests in `tests/dataconv.test.ts`; AC-12 by reviewing `package.json`; AC-13 via `pnpm run verify:privacy`; AC-14 via `tests/tools-data.test.ts`; AC-15 by build output check; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-14 | feat/feature-068-data-converters-and-formatters-csv-json- | AC-1 to AC-15 | none | `pi transition OPP-064 Implemented` (pi not run); Search Console impressions after 28 days; optional follow-up: a JS minifier (FR-9, left out per Suggestion) | Tier T2. New npm dependencies: papaparse 5.7.1 (MIT) and yaml 2.9.1 (ISC) at runtime, @types/papaparse 5.5.2 (MIT, dev only); no xlsx. XML reader, SQL and HTML formatters and minifiers are hand-written. Unresolved decisions took the spec Suggestions: `/data-converter/` and `/code-formatter/` (URL and px to rem as tabs), JSON, HTML and CSS minifiers only, dot-key flattening, `@attr` and `#text`, multi-document YAML rejected, built independently of FEATURE-069 (no JSON formatter reused). Added hub family `developer`. `scripts/verify-lib.mjs` pins the converter chunk's three literal `import()` calls and papaparse's unused XMLHttpRequest (URL downloader), proof-checked. Independent review by a reviewer sub-agent: 0 Critical or High, 6 Medium (XML built-in property names, namespace round trip, comment-only YAML, `href=/`, SQL Server brackets, blank line after a SQL comment) and several Low, all fixed with tests. |
