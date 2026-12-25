---
type: feature-spec
id: FEATURE-049
opportunity: OPP-069
status: implemented
delivery: complete
product_revision: 3
created: 2026-11-29
---
# ZIP maker and unzip in the browser

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions".

## 1. Feature overview

One new page with a create mode (pick files, get a ZIP) and an extract mode (open a ZIP, list and download its files), built on fflate (MIT) and running entirely in the browser. It must stay safe against huge or malicious archives. Outcome: a useful companion for people who receive or must send zipped application packs.

## 2. Problem statement

People search for "unzip online free" and "zip files online free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=unzip+online+free; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=zip+files+online+free; 2026-11-29] People receive zipped application packs; this is an assumption. [E: assumption; low; search:autocomplete; 2026-11-29] No volume or user statement was gathered. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Same audience as the form-document tools; reuses a ZIP dependency already planned for bulk resize (OPP-006 / FEATURE-005, which names fflate as a suggestion). [E: fact; high; repo:.product/features/FEATURE-005.md; 2026-11-29] Effort S. Expected value is unknown; Search Console data after launch is the test. Originating opportunity: OPP-069 (score 61, Needs evidence, Low confidence). Owner approved on 2026-11-29 (user: "Approve my picks"). Competitive context was not assessed.

## 4. Target users and personas

- **Form applicant** — receives a zipped pack or must send several documents as one file; does not want to install software or upload private documents.
- **Phone user** — has no built-in unzip; wants to open an archive on a phone.

## 5. User stories

- As a user, I want to select several files and download one ZIP so that I can send them together.
- As a user, I want to open a ZIP and download one file or all files so that I can read what I received.
- As a user, I want to be warned and stopped if an archive is dangerously large so that my browser does not crash.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page with create and extract modes, no separate pages per mode or per archive type. | [Approved] |
| FR-2 | Create mode shall build a ZIP from the user's files with fflate and offer it for download. | [Approved] |
| FR-3 | Extract mode shall read a user's ZIP with fflate, list its entries, and let the user download an entry or all entries. | [Approved] |
| FR-4 | Extract mode shall enforce limits against zip bombs: a cap on the number of entries, on the size of each entry, on the total uncompressed size, and on the expansion ratio; an archive beyond a limit is refused with a message before inflating. | [Approved] |
| FR-5 | Large archives shall be handled within browser memory: create and extract shall refuse input above a stated total size with a clear message, not crash. | [Approved] |
| FR-6 | Everything runs client-side; no upload and no backend. | [Approved] |
| FR-7 | The page shall have its own guide and FAQ, and pass the near-duplicate gate and `STRICT=1` verifier. | [Approved] |
| FR-8 | Entry names shall be sanitised: path traversal (`..`, absolute paths, backslashes) neutralised; downloads use the last path segment; duplicate names get a suffix. | [Suggestion] |
| FR-9 | Initial limits (to be confirmed, see decisions): 1,000 entries, 100 MB per entry, 300 MB total uncompressed, ratio 100:1 per entry; create mode input at most 300 MB. | [Suggestion] |
| FR-10 | Stream inflation and count real output bytes (not the sizes declared in the headers, which can be forged), aborting at the cap; do the work in a Web Worker so the page stays responsive. | [Suggestion] |
| FR-11 | fflate code and the worker load only on this page, after a file is added. | [Suggestion] |
| FR-12 | Password-protected (encrypted) archives, and unsupported compression methods, shall be detected and reported, not attempted. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages. | `verify:html` size budget unchanged; ZIP code loads only on the new page. |
| NFR-2 | No third-party origins; nothing leaves the device. | `pnpm run verify:privacy` passes; network log clean. |
| NFR-3 | The page stays responsive during work. | Work in a worker; progress shown; cancel available; main-thread tasks are not blocked by inflate (check in e2e by input responsiveness). |
| NFR-4 | Accessible and keyboard operable. | Axe specs pass on desktop and mobile. |
| NFR-5 | Memory bounded. | A test archive that expands beyond the cap is refused with peak memory under the total cap plus overhead (measure on the target browsers; phones are untested, see BLOCKERS). |

## 8. User journeys and expected UX

Mode switch (Make a ZIP, Open a ZIP) and a privacy line ("your files stay on this device"). Create: drop files, see a list with sizes and a running total, name the archive, press Create, download. Extract: drop a .zip, see entries (name, size, and a flag for any refused entry), download one or "Download all" (as individual files or re-zipped; see decisions). States: empty, working (progress, cancel), done, refused (limit message with the limit values), error. Reuse the Dropzone, Progress and ResultPanel patterns and the `Hero`, `ToolGuide`, `proseClass` layout.

## 9. Technical considerations

**Constraints from the existing system:** fflate is currently only a devDependency (tests use it), and the shipped batch ZIP is a store-only writer of our own in `src/lib/zip.ts`, with name sanitising and a 65,535 file limit. [E: fact; high; repo:package.json; 2026-11-29] [E: fact; high; repo:src/lib/zip.ts; 2026-11-29] fflate is MIT. [E: fact; high; https://registry.npmjs.org/fflate/latest; 2026-11-29] CSP allows `worker-src 'self'` and `connect-src 'self'`; no inline scripts or styles. [E: fact; high; repo:scripts/verify-lib.mjs; 2026-11-29] The engine runs in a module worker with cancellation and a timeout; real phones are untested. [E: fact; high; repo:BLOCKERS.md; 2026-11-17] FEATURE-005 (bulk resize ZIP) is Ready for Implementation and may land first; share code, do not fork it. [E: fact; high; repo:.product/opportunities.md; 2026-11-29] The Dropzone accepts only images today, so this page needs its own accept list. [E: fact; high; repo:src/components/tool/Dropzone.tsx; 2026-11-17]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Move fflate to `dependencies` (only the needed functions imported so it tree-shakes). Use fflate's streaming `Unzip` in a worker, check each entry's declared size first as a cheap early refusal, then count bytes as they inflate and terminate at the caps (headers can lie). Build the output with `Zip` or `zipSync` using deflate for create mode (documents compress; images do not). Keep entry data as Uint8Array and revoke blob URLs after use. Extract each entry only when the user asks, instead of inflating everything up front.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the built site **When** its routes are listed **Then** exactly one new page exists with both modes. |
| AC-2 | FR-2 | **Given** three files added in create mode **When** Create is pressed **Then** a downloaded ZIP opens in a standard unzip tool and its entries match the inputs byte for byte. |
| AC-3 | FR-3 | **Given** a valid ZIP fixture **When** it is opened **Then** all entries are listed with name and size, and a single entry downloads with identical content. |
| AC-4 | FR-4 | **Given** a fixture whose expansion ratio exceeds the limit (a small deflate bomb) **When** it is opened and extracted **Then** it is refused with a message naming the limit, memory stays under the cap and the page stays usable. |
| AC-5 | FR-4 | **Given** a fixture whose headers declare small sizes but whose data inflates beyond the per-entry cap **When** extracted **Then** inflation is aborted at the cap and the entry is reported as refused. |
| AC-6 | FR-4 | **Given** a fixture above the entry-count cap **When** opened **Then** it is refused with a message. |
| AC-7 | FR-5 | **Given** input above the stated total size cap **When** added in either mode **Then** it is refused before processing with a message giving the cap. |
| AC-8 | FR-6, NFR-2 | **Given** a session creating and extracting **When** network requests are logged and `verify:privacy` runs **Then** no request carries file data and the gate passes. |
| AC-9 | FR-7 | **Given** the build **When** `verify:html` and `verify:html:strict` run **Then** both pass, including near-duplicate and unique-word checks. |
| AC-10 | FR-8 | **Given** a fixture with entries named `../evil.txt`, `/abs/x`, `a\b.txt` and duplicate names **When** listed and downloaded **Then** no name contains a path separator or `..`, duplicates get distinct suffixes. |
| AC-11 | FR-12 | **Given** an encrypted ZIP fixture **When** opened **Then** the page says the archive is password protected and unsupported, without a crash. |
| AC-12 | FR-10, NFR-3 | **Given** a large allowed archive **When** extracting **Then** progress updates, Cancel stops the work, and the page responds to input during the work. |
| AC-13 | FR-11, NFR-1 | **Given** other pages **When** loaded **Then** no fflate or worker file is requested; on the new page it loads only after a file is added. |
| AC-14 | NFR-4 | **Given** desktop and mobile viewports **When** axe e2e runs **Then** no violations. |

## 11. Edge cases

- Nested zip inside a zip → listed as a file; not auto-extracted.
- Zero-byte entries and directory entries → directories shown or skipped with a note; empty files extracted.
- Entry names with non-ASCII characters → shown as UTF-8; if the archive uses a legacy encoding, show names as decoded and do not fail.
- Duplicate entry names in one archive → distinct suffixes on download.
- A non-zip file with a .zip name → "not a valid ZIP".
- Truncated or corrupt archive → list what can be read if the central directory is intact, otherwise a clear error.
- Create mode with no files, or with a file over the per-file cap → button disabled or a message.
- ZIP64 or multi-part archives → if unsupported by the chosen approach, refuse with a message rather than misread.
- Unsupported compression method (not stored or deflate) → entry flagged as unsupported.

## 12. Error and failure scenarios

- Limit exceeded → refused with the limit named; no partial silent output.
- Worker fails or is blocked → message; offer a smaller input; do not hang.
- Out of memory → caught; message; page remains usable after reset.
- Download blocked by the browser → message with a retry button.
- CRC mismatch on an entry → entry flagged as damaged, other entries still downloadable.

## 13. Security and privacy considerations

Data handled: the user's files and archives, processed locally only, never sent, no retention (blob URLs revoked, buffers released on reset). Abuse cases: zip bomb (high compression ratio or forged sizes), zip slip (path traversal in names) and excessive entry counts; mitigated by FR-4, FR-8 and FR-10. Nothing is executed, previewed as HTML or opened inline; downloads use a safe file name and a generic type so that an extracted `.html` or `.svg` is never rendered in this origin. No new trust boundary: no network, no backend.

## 14. Out of scope

- Password-protected archives, creating encrypted ZIPs.
- 7z, RAR, TAR, GZ and other formats.
- Previewing extracted content in the page.
- Server-side processing, cloud save or sharing links.
- Per-format or per-use landing pages.
- Changing the existing batch-resize ZIP writer (FEATURE-005 owns it).

## 15. Dependencies

- fflate (MIT), to be moved from devDependencies to dependencies.
- OPP-006 / FEATURE-005: shared ZIP code and naming helpers (`src/lib/zip.ts`); coordinate so only one ZIP approach ships.
- Existing Progress, ResultPanel and ToolGuide patterns; a new file picker accept list.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Zip-bomb and limit fixtures refused | n/a | 100% refused without crash | e2e (AC-4 to AC-7) |
| Gates | n/a | `verify:html`, strict, privacy pass | CI |

## 17. Research references

- Originating opportunity: OPP-069
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=unzip+online+free; 2026-11-29] Query seen.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=zip+files+online+free; 2026-11-29] Query seen.
- [E: fact; high; https://registry.npmjs.org/fflate/latest; 2026-11-29] fflate is MIT.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] One workbench, no per-variant pages.

## 18. Unresolved decisions

- Exact limits (entries, per-entry size, total size, ratio): the Suggestion values in FR-9 are starting points; the owner confirms or changes them, and they must be tested on a phone (not blocking; implement with constants in one place).
- "Download all" in extract mode: individual files one after another, or re-zipped, or both (not blocking; default is a re-zip of the allowed entries plus per-entry download).
- Page name, slug and title wording (not blocking; implementer proposes, owner reviews at release).
- Whether to ship before or after FEATURE-005 and which of the two owns the shared ZIP helper (not blocking; coordinate at implementation time).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `src/lib/zip.ts`, `.product/features/FEATURE-005.md`, `src/components/tool/Dropzone.tsx`, `src/components/tool/Progress.tsx`, `src/components/tool/ResultPanel.tsx`, `src/components/ToolGuide.astro`, `src/pages/qr-code-generator.astro`, `docs/engine/ENGINE.md`, `BLOCKERS.md`, `scripts/verify-lib.mjs`, `scripts/verify-privacy.mjs`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2 to AC-6, AC-10, AC-11 by unit tests on generated fixtures (bomb, forged-size, traversal names, encrypted); AC-1, AC-9 by build and `verify:html(:strict)`; AC-7, AC-12, AC-13, AC-14 by Playwright e2e and axe; AC-8 by network log and `verify:privacy`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-26 | feat/feature-049-zip-maker-and-unzip-in-the-browser (commits 400fca1..db2efe5) | AC-1 to AC-14 | none | owner to confirm the limits and try them on real phones; owner copy review; Search Console data after launch | Page `/zip-and-unzip-files/`. **Decisions:** (1) limits are the FR-9 values, in one place (`ZIP_LIMITS` in `src/lib/archive.ts`), plus a 4 MB cap on the archive's file list and a time budget for crafted data; (2) too many entries, too large a total or overlapping entries refuse the whole archive, while a file over the per-file size or ratio limit is marked in the list and never unpacked; (3) "Download all" makes one new ZIP without folders, beside single downloads; (4) our own reader of the archive's file list with fflate's streaming decompressor, because fflate's `Unzip` checks neither checksums nor overlaps; new ZIPs are written by fflate; (5) ZIP64, split archives and archives with extra data at the end are refused with a message; (6) making a ZIP also has the 100 MB per file and 1,000 file limits; (7) the "PDF tools" group on the tools and home pages is now "PDF and ZIP tools"; (8) treated as T2 with an extra security review: no server, account or stored data. fflate moved to `dependencies`, no new package; `crc32` in `src/lib/zip.ts` can continue from an earlier part, the batch ZIP writer is unchanged. Reviewed by two separate reviewers (general and security): no Critical or High finding; the Medium findings were fixed or, for ZIP64 and extra data at the end, explained in the messages and the guide. The fixes were tested but not reviewed again. Checked in Chrome only; Firefox and WebKit run in CI. In Node, unpacking one 100 MB file held about 175 MB at its peak; memory in a browser or on a phone was not measured. |
| 2026-12-26 | PR 111, fix round 1 (commit 40a3bf8) | AC-1 to AC-14 (AC-2 and AC-10 corrected) | none | as above | **Fault:** some files that begin with zero bytes, such as fonts, were packed into a ZIP that could not be unpacked. fflate 0.8.3's streaming compressor also matches against its empty, all-zero window, so the data points to before the start of the file. **Fix:** each file is compressed in one call (`deflateSync`) and unpacked and compared before it is used; if that ever fails, plain blocks are written, and if those fail no ZIP is offered. Sweep of 6,394 synthetic inputs and 680 font, image and wasm files, decoded by zlib: 333 bad before, 0 after. Cost: one file (up to 100 MB) and its packed copy are in memory at once, the bar shows no percentage inside a single file, and the no-progress limit is 5 minutes for packing jobs; Cancel frees the page at once, and Chrome ends a worker that is busy inside one file about 2 seconds later. **Also decided:** macOS helper files (`__MACOSX/._*`, `.DS_Store`) are left out of the list, "Download all" and the 1,000 limit, with a note, while a cap of 3,000 raw entries and every size and overlap check still cover them; names without the UTF-8 flag that are not UTF-8 are read as CP437; a shortened name can no longer contain "..". The spec file also passes in Playwright's Firefox and WebKit on macOS. |
| 2026-12-26 | PR 111, fix round 2 | AC-1 to AC-14 | none | as above | From the second independent review. **(1) Pauses:** the unpacking time budget used wall-clock time, so a phone or laptop that slept during one step made a valid ZIP look harmful. One step now counts for at most 1 s (`maxStepMs`), and steps are 4 KB of packed data instead of 16 KB; crafted data is slow in every step and is still stopped (a 224 KB sample after 9.7 s in Node on the Mac used). The page's no-progress timer had the same fault and now counts ticks instead of time. **(2) Entries ending in a slash or backslash:** they are folders only when they hold no data; otherwise they are listed under their last name part. **(3) Zero padding:** a ZIP followed only by zeros, as `bsdtar` writes when streaming, opens, as long as the archive starts at the first byte, so a ZIP stored inside a cut-off one is still refused. Not accepted: padding beyond about 64 KB, and padded self-extracting files. Message and guide corrected. Merged with FEATURE-048: related links, group wording and the CI selection test checked, no change needed. |
