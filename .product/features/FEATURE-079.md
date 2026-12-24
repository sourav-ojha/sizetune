---
type: feature-spec
id: FEATURE-079
opportunity: OPP-095
status: implemented
delivery: complete
product_revision: 6
created: 2026-12-24
depends_on: FEATURE-043
---
# Fill content gaps on pages that already appear in search

## 1. Feature overview

Add the missing answers to two pages: a sourced size table on the icon guide, and megapixels, aspect ratio and print size on the image checker.

## 2. Problem statement

These pages appear in search and earn almost no clicks. [E: fact; high; https://github.com/sourav-ojha/seo-workflow-orchestrator/actions/runs/50527849042; 2026-12-24] The icon guide has no table and the checker shows no megapixels or aspect ratio. [E: fact; high; repo:src/content/guides/icon-sizes-and-sources.mdx; 2026-12-24] [E: fact; high; repo:src/components/check; 2026-12-24]

## 3. Business justification

Existing pages hold most non-brand impressions; the added clicks cannot be estimated.

## 4. Target users and personas

- **Developer** looking up icon sizes.
- **Applicant or seller** checking a picture before upload.

## 5. User stories

- As a developer, I want the icon sizes at the top with where each comes from.
- As a user, I want megapixels, ratio and print size for my picture.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The icon guide starts with a table of file, pixel size, use and source. Each row links a primary source or is labelled common practice. 180 x 180 is labelled common practice, matching the icon generator, with Apple's archived sample linked. | [Approved] |
| FR-2 | The guide title answers "favicon size" plainly, under 60 characters. | [Approved] |
| FR-3 | The checker result shows megapixels and aspect ratio. | [Approved] |
| FR-4 | The checker result shows print size in cm and inches using the existing `printSize` helper, at the recorded density, or at 300 DPI labelled as assumed when none is read. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file leaves the device; no third-party origin or new dependency. | `pnpm verify:privacy` passes; dependencies unchanged |
| NFR-2 | Existing quality gates hold on phone and desktop. | `pnpm test`, `verify:html`, `verify:html:strict` and the axe specs pass |

## 8. User journeys and expected UX

Icon guide: table first, explanation below. Checker: three more lines in the result.

## 9. Technical considerations

**Constraints from the existing system:** the checker already reads the recorded density (not for WebP, so 300 DPI is assumed there) and has a print-size helper. [E: fact; high; repo:src/components/check/dpi.ts; 2026-12-24] Preset sizes are listed only when the platform states them. [E: fact; high; repo:src/data/socialPresets.ts; 2026-12-24]

**Sources read on 2026-12-24:** [Google Search: larger than 48x48 recommended, 8x8 minimum](https://developers.google.com/search/docs/appearance/favicon-in-search); [web.dev: 192 and 512 for Chromium](https://web.dev/articles/add-manifest); [Chrome extensions: 128, also 48 and 16](https://developer.chrome.com/docs/extensions/reference/manifest/icons); [Apple archived guide: 180x180 sample](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html); [YouTube Help: 3840x2160, minimum width 640](https://support.google.com/youtube/answer/72431?hl=en).

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the built guide **When** read **Then** a table appears before the first section and every row has a source link or the label "common practice" |
| AC-2 | FR-2 | **Given** the built guide **When** its title is read **Then** it contains "favicon size" and is at most 60 characters |
| AC-3 | FR-3 | **Given** a 4000x3000 picture **When** checked **Then** it shows 12 MP and 4:3 |
| AC-4 | FR-4 | **Given** a picture recorded at 300 DPI and 1200x1800 **When** checked **Then** it shows 4 x 6 in and 10.2 x 15.2 cm; **given** no density read **Then** the 300 DPI assumption is stated |

## 11. Edge cases

- Odd ratios (for example 1365x768) → show the decimal ratio, such as 1.78:1.
- Very small pictures → megapixels below 0.1 shown with two decimals.
- A source that no longer loads → mark the row common practice or remove it.

## 12. Error and failure scenarios

- Unreadable file → existing message.

## 13. Security and privacy considerations

- No data change.

## 14. Out of scope

- Instagram Story preset (no readable official page states its size), new pages, the titles FEATURE-043 already covers, any YouTube change (1280 x 720 is already a preset).

## 15. Dependencies

- Build after FEATURE-043, which changes the checker title.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Search Console clicks and impressions for the changed pages | 28 days before release | none set; record | Search Console, 28 days after release |

## 17. Research references

- Originating opportunity: OPP-095 (includes OPP-088)
- [E: fact; high; https://developers.google.com/search/docs/appearance/favicon-in-search; 2026-12-24] Favicon guidance.
- [E: fact; high; https://support.google.com/youtube/answer/72431?hl=en; 2026-12-24] Thumbnail size (no change made).

## 18. Unresolved decisions

- Add a Story preset later if an Instagram help page stating the size can be read (not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/content/guides/icon-sizes-and-sources.mdx`, `src/pages/check-image-size.astro`, `src/components/check/`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** unit tests for AC-3 and AC-4; built-HTML tests for AC-1, AC-2

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 477487b, 6f265ed, 910e1e3), not pushed | AC-1 to AC-4 | none | Search Console: record the 28 days before release, compare 28 days after | none |
