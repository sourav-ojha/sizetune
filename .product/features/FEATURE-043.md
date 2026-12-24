---
type: feature-spec
id: FEATURE-043
opportunity: OPP-075
status: implemented
delivery: complete
product_revision: 3
created: 2026-11-29
---
# Query-led titles and Hinglish phrasing on existing tool pages (SEO edit, not a new tool)

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions".

## 1. Feature overview

Rewrite the titles, meta descriptions and H1s of existing tool pages so they lead with the wording people type, and add romanised Hinglish (Hindi written in English letters) phrasing to those pages' intro and FAQ copy. No new URLs, no new tool, no new page. The outcome is better query-to-page match for Indian form-photo searches, measured later in Search Console.

## 2. Problem statement

Searches about shrinking a photo for a form come back mostly in romanised Hinglish ("photo size kam kare to 100kb", "photo ka size kaise kam kare 20 kb"), not Devanagari. [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+size+kam+kare+to+100kb; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+ka+size+kaise+kam+kare+20+kb; 2026-11-29] A Devanagari translation would miss most of that demand. [E: inference; medium; https://suggestqueries.google.com/complete/search?client=firefox&hl=hi&q=फोटो+साइज़+कम+करें; 2026-11-29] Existing titles are plain tool names ("Resize Image to 100 KB Online | SizeTune"). [E: fact; high; repo:src/pages/resize-image-to-100kb.astro; 2026-11-29] No search volume or user statement was gathered. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: more organic entry from India for pages that already exist, with no new surface to maintain. Effort is S and strategic alignment is rated 5. One tool-site operator reports that rewriting titles and metas to lead with the exact query moved traffic 2 to 5 times at about 10k monthly users; this is self-reported, one source, and is not a forecast for this site. [E: fact; low; https://freetoolonline.com/guides/en/what-we-learned-running-free-in-browser-image-tools-for-100k-monthly-users.html; 2026-11-29] Competitors: many small exam-resizer sites already rank in India. [E: fact; low; search:Indian exam form photo signature size requirements 2026; 2026-11-29] Originating opportunity: OPP-075 (score 72, Needs evidence, Low confidence, effort S). Owner approved on 2026-11-29 (user: "Approve my picks"). Approval does not upgrade the evidence.

## 4. Target users and personas

- **Indian form applicant searching in romanised Hinglish** — has a photo that is too big for a form portal; types the problem the way they speak; wants to recognise at once that the page does exactly that.
- **Site owner** — wants the edit to be cheap, reversible and measurable.

## 5. User stories

- As a form applicant, I want the search result title to say what I typed so that I know the page solves my problem.
- As a Hinglish speaker, I want the page to use the words I use (for example "photo ka size kam kare") so that I trust it is for me.
- As the site owner, I want no new URLs and no new tool so that nothing new needs to be built or kept distinct.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The titles, meta descriptions and H1s of existing tool pages shall be rewritten to lead with the exact query wording. | [Approved] |
| FR-2 | Hinglish phrasing in English script shall be added to existing pages (intro text and FAQs). | [Approved] |
| FR-3 | No new URLs shall be created; no Devanagari-script translated pages. | [Approved] |
| FR-4 | The edited pages shall pass the existing near-duplicate gates and the `STRICT=1` HTML verifier. | [Approved] |
| FR-5 | The edited copy shall not contradict the approved FEATURE-001 text (limit-specific preset pages with their own guidance and FAQ, distinct from each other). | [Approved] |
| FR-6 | The copy shall not stuff keywords: each page's Hinglish phrases appear in natural sentences, and no phrase is repeated to inflate density. | [Approved] |
| FR-7 | The pages edited in this wave are Group A and Group B. Group A: the three KB-size pages (20, 50, 100 KB) and the two signature pages (20 KB, 10 KB). Group B (added 2026-12-24 on the owner's decision): `/instagram-image-resizer/`, `/linkedin-image-resizer/` and `/check-image-size/`. The home page and other tools are not edited in this wave. | [Approved] |
| FR-8 | Titles within 60 characters and descriptions within 70 to 160 characters (the verifier limits), each unique across the site. | [Approved] |
| FR-10 | Group B titles, descriptions and H1s shall use the wording in the Group B query table below, in natural phrasing, and promise only what the page already does. | [Approved] |
| FR-11 | Hinglish phrasing (FR-2) applies to Group A only; Group B is edited in English, because the searches recorded for those pages are in English. | [Suggestion] |
| FR-9 | Tool names and links in `src/data/tools.ts`, breadcrumbs and JSON-LD names stay consistent with each edited title. | [Suggestion] |

**Group B queries** (Search Console, 90 days to 2026-12-17). [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]

| Page | Queries (impressions) | Words missing from the title and H1 |
|---|---|---|
| `/instagram-image-resizer/` | resize photo for instagram (29), resize image for instagram (26), resize photos for instagram (18), image resizer for instagram (10) | "photo" |
| `/linkedin-image-resizer/` | resize photo for linkedin (36) | "photo" |
| `/check-image-size/` | photo pixel checker (14), check photo resolution (5) | "photo", "resolution" |

"Without cropping" may be used on the Instagram page, whose tool already keeps the whole picture. [E: fact; high; repo:src/pages/instagram-image-resizer.astro; 2026-12-24] No Search Console query with that wording was recorded, so it comes second to "photo".

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of page weight or first-load JS. | `verify:html` size budget unchanged; no new scripts. |
| NFR-2 | Privacy and CSP gates stay intact. | `pnpm run verify:privacy` passes; no new origins. |
| NFR-3 | Accessibility unchanged. | Existing axe e2e specs pass on every edited page. |
| NFR-4 | Hinglish text remains readable. | Plain Latin script, no markup tricks, hidden text or off-screen text; visible to users. |

## 8. User journeys and expected UX

A visitor searches "photo size kam kare to 100kb", sees a title that leads with that wording, lands on `/resize-image-to-100kb/`, reads an H1 and short intro that echo it, uses the unchanged tool, and finds a Hinglish FAQ entry (for example how to reduce a photo to the KB limit) below. Page layout, tool island and visual patterns do not change. States: this is copy only; the no-JS notice stays valid and may carry one Hinglish sentence.

## 9. Technical considerations

**Constraints from the existing system:** Each preset page sets `title`, `description`, `Hero title` and prose in its own `.astro` file. [E: fact; high; repo:src/pages/resize-image-to-100kb.astro; 2026-11-29] The verifier fails a title over 60 characters, a description outside 70 to 160 characters, a duplicate title or description, and pages of the same type whose 5-word shingle Jaccard similarity exceeds 0.35. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] `<html lang="en">` is set in the base layout. [E: fact; high; repo:src/layouts/Base.astro; 2026-11-29] FEATURE-001 requires each size page to keep a distinct preset, 300 or more unique words and its own FAQ. [E: fact; high; repo:.product/features/FEATURE-001.md; 2026-11-29] Existing copy explains that the tool aims below the limit counted as 1,000 bytes per KB; edits must keep that explanation true. [E: fact; high; repo:src/pages/resize-image-to-100kb.astro; 2026-11-29]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Write the Hinglish lines by hand per page, with different sentences on each page (never a shared template string) so that near-duplicate similarity does not rise. Run `pnpm run build` and `verify:html` after each page. Optionally mark Hinglish passages with `lang="hi-Latn"` on the element; check the HTML verifier accepts it. Keep the brand suffix `| SizeTune` only when the title stays within 60 characters.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-8 | **Given** each edited page **When** its built HTML is read **Then** the title, description and H1 differ from the previous text and from every other page, the title is at most 60 characters and the description is 70 to 160 characters. |
| AC-2 | FR-2, FR-11 | **Given** each Group A page **When** its main text is read **Then** it contains at least one romanised Hinglish sentence in the intro and at least one Hinglish FAQ question, in Latin script. |
| AC-3 | FR-3 | **Given** the built site **When** the sitemap and `dist/` routes are compared with the state before the change **Then** the list of URLs is identical and no Devanagari-only page exists. |
| AC-4 | FR-4, FR-6 | **Given** the build **When** `pnpm run verify:html` and `pnpm run verify:html:strict` run **Then** both pass, with no near-duplicate failure (similarity at most 0.35). |
| AC-5 | FR-5 | **Given** the edited size pages **When** reviewed against FEATURE-001 **Then** each still has its own preset, its own FAQ, 300 or more unique words, and no statement that conflicts with FEATURE-001's text. |
| AC-6 | FR-6 | **Given** an edited page **When** any single Hinglish or query phrase is counted in its main text **Then** it appears at most twice, and the reviewer finds no list of repeated variants. |
| AC-7 | FR-9 | **Given** the edited pages **When** the tools list, breadcrumbs and JSON-LD names are read **Then** none contradicts the new titles, and the tests `tools-data` and `seo-breadcrumbs` pass. |
| AC-8 | NFR-1, NFR-2, NFR-3 | **Given** the build **When** `pnpm run verify:privacy`, the size checks and the existing axe e2e specs run **Then** all pass unchanged. |
| AC-10 | FR-10 | **Given** each Group B page **When** its built HTML is read **Then** the title and H1 both contain "photo", the Instagram and LinkedIn titles still name the platform, the title or H1 of `/check-image-size/` also contains "resolution", and nothing names a size or feature the page does not offer. |
| AC-9 | FR-7 | **Given** the diff **When** it is reviewed **Then** only the pages named in the owner's list for this wave are touched, with no source change outside copy and its tests. |

## 11. Edge cases

- A query-led title exceeds 60 characters → shorten, drop the brand suffix or reword; do not truncate mid-word.
- Two pages' new Hinglish text becomes similar → rewrite one; the near-duplicate gate must pass without relaxing it.
- A Hinglish sentence sounds like a form's official limit → state only what the tool does, and keep "check your own form for the exact maximum".
- Hinglish spelling varies (kam/kum, kare/karen) → pick one natural spelling per sentence; do not list spelling variants.
- A LinkedIn title suggests a profile photo size → check `src/data/socialPresets.ts` first; do not promise a preset the tool lacks.
- "Photo" replaces "image" everywhere on a Group B page → keep both words in natural use, since both are searched.
- JavaScript off → existing noscript notice stays accurate.

## 12. Error and failure scenarios

- Verifier fails on title, description or similarity → build fails; fix the copy; do not weaken the gate.
- Reviewer finds keyword stuffing or contradiction with FEATURE-001 → revert that page's copy.
- Search Console shows impressions or clicks falling after the edit → revert is a copy-only change; decision rests with the owner.

## 13. Security and privacy considerations

No new data or trust boundary: static copy on existing pages; no uploads, no scripts, no third-party origins. No cloaking: text shown to crawlers and users is identical.

## 14. Out of scope

- New URLs, new pages or per-keyword landing pages.
- Devanagari or other-script translations (that is OPP-010).
- Edits to the tool code, engine or compression behaviour.
- Exam-named or exam-specific limits and claims.
- Pages not named for this wave (including the home page title, a decision for the owner).

## 15. Dependencies

- OPP-001 (implemented as FEATURE-001): copy must stay consistent with it.
- OPP-010 (Discovered): not a build dependency; this feature is the English-script step of that direction.
- `verify:html` thresholds and the near-duplicate gate.
- Search Console, to judge the result afterwards.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and clicks per edited page | unknown (record the 28 days before release first) | none set until a baseline exists | Search Console performance, compare before and after, by page |
| Average position of the Group B queries | photo pixel checker 13.3, check photo resolution 20.4; per-query positions for the Instagram and LinkedIn queries not recorded | none set; core updates make short-term trends unreliable | Search Console, 28 days before against 28 days after |
| Queries shown containing Hinglish wording | unknown | none set | Search Console queries report |
| Near-duplicate and strict gates | pass | pass | `verify:html`, `verify:html:strict` |

## 17. Research references

- Originating opportunity: OPP-075
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+size+kam+kare+to+100kb; 2026-11-29] Hinglish query seen.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=photo+ka+size+kaise+kam+kare+20+kb; 2026-11-29] Hinglish query seen.
- [E: inference; medium; https://suggestqueries.google.com/complete/search?client=firefox&hl=hi&q=फोटो+साइज़+कम+करें; 2026-11-29] Devanagari prefixes mostly return romanised text.
- [E: fact; low; https://freetoolonline.com/guides/en/what-we-learned-running-free-in-browser-image-tools-for-100k-monthly-users.html; 2026-11-29] Self-reported title-rewrite result, one source.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content gate: no near-duplicate variants.

## 18. Unresolved decisions

- Resolved 2026-12-24: the owner extended the page list to eight pages (Group A and Group B in FR-7). The home page title is still left to the owner (not blocking; flag it).
- Whether Group B should also carry Hinglish (FR-11 suggests not; not blocking).
- Final Hinglish wording and tone: the implementer drafts; the owner or a Hinglish speaker reviews before release (not blocking for implementation; blocking for publish).
- Whether to record a Search Console baseline before release (recommended; not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `.product/features/FEATURE-001.md`, `src/pages/resize-image-to-{20,50,100}kb.astro`, `src/pages/resize-signature.astro`, `src/pages/resize-signature-to-10kb.astro`, `src/pages/{instagram,linkedin}-image-resizer.astro`, `src/pages/check-image-size.astro`, `src/data/socialPresets.ts`, `src/data/tools.ts`, `scripts/verify-html.mjs`, `tests/tools-data.test.ts`, `tests/seo-breadcrumbs.test.ts`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-4, AC-6 and AC-10 via a build then `verify:html` and `verify:html:strict` plus a script reading `dist/`; AC-3 by diffing the sitemap; AC-5 and AC-9 by reviewer read of the diff; AC-7 via unit tests; AC-8 via `verify:privacy` and the axe e2e specs.

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits ded4d65, 910e1e3), not pushed | AC-1 to AC-8, AC-10; AC-9 for its own commit | none | Hinglish wording review by a speaker, required before publishing; Search Console: record the 28 days before release, compare 28 days after | later commits on the branch touch other pages for other specs |
