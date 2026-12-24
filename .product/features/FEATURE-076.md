---
type: feature-spec
id: FEATURE-076
opportunity: OPP-091
status: implemented
delivery: complete
product_revision: 6
created: 2026-12-24
---
# Discovery and trust basics (search-engine notification, links, icons, guide sources and byline)

## 1. Feature overview

Several small fixes that help search engines find pages and readers trust them: an IndexNow key and ping, links into the guides and weak pages, the missing icons, and sources and a named author on guides. Bing import and the `www` address are owner tasks listed here.

## 2. Problem statement

No PDF tool links to the PDF guides. [E: fact; high; repo:src/pages/merge-pdf.astro; 2026-12-24] There is no IndexNow key. [E: fact; high; repo:public; 2026-12-24] `/favicon.ico` returns 404. [E: fact; high; https://sizetune.com/favicon.ico; 2026-12-24] The photo and PDF guides cite no outside source and guides name "SizeTune" as author. [E: fact; high; repo:src/pages/guides; 2026-12-24] One guide was crawled but not indexed. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24]

## 3. Business justification

OPP-091, approved by the owner on 2026-12-24. Cheap, supports every page; no single item is proven to raise traffic. [E: unknown; low; search:no controlled result found; 2026-12-24] IndexNow tells participating engines about changes but does not guarantee indexing. [E: fact; high; https://www.indexnow.org/faq; 2026-12-24]

## 4. Target users and personas

- **Searcher** — reaches a guide or tool through a link that fits.
- **Owner** — wants new pages noticed sooner.

## 5. User stories

- As a PDF tool user with a file that is too big, I want a link to the guide on shrinking it.
- As the owner, I want one command that tells Bing and others which pages changed.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Publish an IndexNow key file and a script that submits the sitemap's URLs, run by hand after a release. | [Approved] |
| FR-2 | Each PDF tool page links, where it fits, to one of the two PDF size guides. | [Approved] |
| FR-3 | Photo resize pages link to the photo-size guide. | [Approved] |
| FR-4 | Pages with only one or two content links in (meme maker, guides hub, fancy text, LaTeX, developer converters, DPI checker, 2 MB and dimension signature pages) each get at least one more from a related page. | [Approved] |
| FR-5 | Add `/favicon.ico` and an apple-touch-icon, linked in the page head. | [Approved] |
| FR-6 | The photo and PDF guides cite at least one primary source for their factual claims. | [Approved] |
| FR-7 | Guides show a named author that links to `/about/`, using the name already published there, in the text and structured data. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No third-party requests from any page. | `pnpm verify:privacy` passes |
| NFR-2 | Links are honest: the text says what the target does. | No link claims the site compresses PDFs |
| NFR-3 | Existing quality gates hold. | `pnpm verify:html` and `verify:html:strict` pass |

## 8. User journeys and expected UX

Readers see ordinary links in body text. Guides show the author under the title. No banners or pop-ups. The owner runs one command after a release and reads its result line.

## 9. Technical considerations

**Constraints from the existing system:** production deploys when the release PR merges to `main`, so a ping from CI would be a CI change that the delivery run holds for a person. [E: fact; high; repo:.github/workflows/ci.yml; 2026-12-24] A hand-run script avoids that. The PDF guides describe shrinking PDFs, which SizeTune does not do. [E: fact; high; repo:src/content/guides/reduce-pdf-to-100kb.mdx; 2026-12-24]

**Suggested approach [Suggestion — implementer may choose otherwise]:** `public/<key>.txt` (the key is public by design), `scripts/indexnow.mjs` with a dry-run flag, icons generated once from `favicon.svg` with existing tooling.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the built site **When** the key file URL is requested **Then** it returns the key; **and** a dry run of the script lists every sitemap URL without sending |
| AC-2 | FR-2 | **Given** each PDF tool page **When** its main content is read **Then** it links to a PDF size guide |
| AC-3 | FR-3, FR-4 | **Given** the built site **When** content links are counted **Then** the named pages each gain at least one and the photo guide is linked from the KB resize pages |
| AC-4 | FR-5 | **Given** the built site **When** `/favicon.ico` and the touch icon are requested **Then** both return images |
| AC-5 | FR-6 | **Given** the three guides **When** read **Then** each has a link to a primary source that supports a claim beside it |
| AC-6 | FR-7 | **Given** a guide page **When** read **Then** the author name links to `/about/` and structured data names the same person |

## 11. Edge cases

- A guide claim with no primary source → soften or remove the claim rather than cite a weak page.
- Sitemap has a new URL format → the script reads the sitemap, not a hand list.

## 12. Error and failure scenarios

- IndexNow endpoint refuses or times out → the script prints the status and exits non-zero; nothing else is affected.

## 13. Security and privacy considerations

- The IndexNow key is public and grants only submission for this host. No user data.

## 14. Out of scope

- Importing the site into Bing Webmaster Tools and adding the `www` DNS record and redirect (owner tasks, below).
- Running the ping from CI; a web app manifest; directory submissions; Show HN.
- Title changes (FEATURE-043) and signature copy (FEATURE-074).

## 15. Dependencies

- Owner: DNS and Bing access. Edits `resize-signature*` pages may overlap FEATURE-043 and FEATURE-074; build one after another.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Indexed pages among those inspected | 15 of 50 on 2026-12-19 | Record; no target | Search Console or the SEO audit, 28 days after release |

## 17. Research references

- Originating opportunity: OPP-091
- [E: fact; high; https://www.indexnow.org/faq; 2026-12-24] IndexNow behaviour.

## 18. Unresolved decisions

- Author name defaults to the one on the About page; the owner can change it before release (not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/pages/about.astro`, `src/pages/guides/[...slug].astro`, `src/content/guides/`, `src/layouts/Base.astro`, `src/data/tools.ts`, `public/`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** built-HTML tests for AC-2, AC-3, AC-6; a dry run for AC-1; `pnpm test`, `verify:html`, `verify:html:strict`, `verify:privacy`.
- **Owner tasks:** import into Bing Webmaster Tools; point `www.sizetune.com` at the site with a 301; run the ping after the release.

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 5be54f1, 910e1e3), not pushed | AC-1 to AC-6 | none | run node scripts/indexnow.mjs after release; import the site into Bing Webmaster Tools; www DNS record; owner look at the redrawn favicon | the script has only been run dry |
