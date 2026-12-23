---
type: feature-spec
id: FEATURE-063
opportunity: OPP-077
status: superseded
product_revision: 4
created: 2026-12-13
---
# Embeddable widget with an attribution link (KB checker or QR)

## 1. Feature overview

Offer a copy-paste iframe snippet for one small tool, with a "Powered by SizeTune" link, served from a static page with its own header rules. [Approved] The aim is to earn links; it ships as one workbench, not one page per variant. [Approved]

## 2. Problem statement

The owner needs backlinks: links, not on-page edits, are the bottleneck at 10 clicks in 90 days. [E: fact; medium; user:SizeTune SEO Handoff.md (Search Console export, 2026-12-06); 2026-12-07] One tool-site author reports a Domain Rating of 4.1 after 8 months, a single self-reported case. [E: fact; low; https://dev.to/ezytoolz/i-built-200-free-online-tools-heres-everything-i-learned-in-8-months-4c4h; 2026-11-29]

## 3. Business justification

Keywords Everywhere offers a free embed that requires a "Powered by" link. [E: fact; low; https://keywordseverywhere.com/tools/embed/; 2026-11-29] That embeds earn useful links is untested, iframe links may be nofollowed, and no quantified case study was found. [E: hypothesis; low; https://keywordseverywhere.com/tools/embed/; 2026-11-29] Value is unknown; referring domains and Search Console are the test. Originating opportunity: OPP-077.

## 4. Target users and personas

- **Site owner or blogger** — writes about forms, photos or QR codes and wants a working tool on their page without building it.
- **Visitor on the host site** — uses the widget in place; may follow the attribution link.

## 5. User stories

- As a site owner, I want a snippet I can paste so that my page gets a working tool.
- As the SizeTune owner, I want each embed to carry a visible link back so that the site earns referral links.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide a copy-paste iframe snippet for one small tool. | [Approved] |
| FR-2 | The embedded view shows a "Powered by SizeTune" link to the site. | [Approved] |
| FR-3 | The embed is served from a static page with its own CSP rules, a deliberately loosened path that does not weaken the rest of the site. | [Approved] |
| FR-4 | The privacy gate (`scripts/verify-privacy.mjs`) and its tests change first, so they allow framing on the embed path only and still fail on any other route. | [Approved] |
| FR-5 | Ship as one distinct workbench, not one page per variant. | [Approved] |
| FR-6 | A host-facing page explains the embed, shows the snippet with a copy button and a live preview, and is listed in `src/data/tools.ts`. | [Suggestion] |
| FR-7 | The embed page is `noindex` so it does not compete with the tool page. | [Suggestion] |
| FR-8 | The widget runs client-side only, with no upload and no cookie. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Every route other than the embed path still sends `frame-ancestors 'none'` and `X-Frame-Options: DENY`. | `tests/headers.test.ts` and `verify-privacy` assert it per route |
| NFR-2 | The embed path sets no cookie and makes no third-party request. | `verify-privacy` passes |
| NFR-3 | The iframe snippet is accessible (title attribute) and the widget works at 320 px width. | UI test at 320 px; axe 0 violations |

## 8. User journeys and expected UX

Host owner opens the embed page, sees the widget preview and the snippet, copies it and pastes it into their page. Their visitor sees the widget, uses it, sees the attribution link. States: copy success message, widget states as in the chosen tool.

## 9. Technical considerations

**Constraints from the existing system:**
- Every route sends `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'`. [E: fact; high; repo:public/_headers:3-5; 2026-12-13]
- The privacy verifier fails the build if `X-Frame-Options` is not DENY or `frame-ancestors` is not `'none'`. [E: fact; high; repo:scripts/verify-privacy.mjs:100-101; 2026-12-13]
- `frame-ancestors` cannot be set through a `<meta>` CSP, so the embed needs a `_headers` rule. [E: fact; high; repo:astro.config.mjs:24; 2026-12-13]
- `_headers` is split into per-path blocks, and `tests/headers.test.ts` already parses blocks by path. [E: fact; high; repo:tests/headers.test.ts; 2026-12-13]
- `Base.astro` sets `frame-src 'none'` unless ads are on; the widget itself needs no frames. [E: fact; high; repo:src/layouts/Base.astro:29; 2026-12-13]
- Candidate tools exist: `CheckerTool` and `QrTool`. [E: fact; high; repo:src/components/QrTool.tsx; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Path `/embed/<tool>/` with its own `_headers` block (`frame-ancestors *` or a stated list, no `X-Frame-Options`), a minimal layout without site chrome, and a change to `verify-privacy` that allows the loosened rule only for `/embed/*`. Test the negative: a non-embed route with a loosened header must still fail.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-6 | **Given** the embed page **When** the user presses copy **Then** the clipboard holds an iframe snippet pointing at the embed path, with a title attribute. |
| AC-2 | FR-2 | **Given** the embed view **When** it renders **Then** a visible link to the SizeTune site is present and reachable by keyboard. |
| AC-3 | FR-3 | **Given** the built `_headers` **When** the embed path block is read **Then** it allows framing and every other path block still has `frame-ancestors 'none'` and `X-Frame-Options: DENY` (test). |
| AC-4 | FR-4 | **Given** `verify-privacy` **When** a non-embed route is given a loosened header in a fixture **Then** the verifier fails; **When** the embed path is loosened **Then** it passes. |
| AC-5 | FR-7 | **Given** the embed route **When** built **Then** it has a `noindex` robots meta and is absent from the sitemap. |
| AC-6 | FR-8, NFR-2 | **Given** the embed page **When** `verify-privacy` runs **Then** it passes, with no fetch, cookie or external URL. |
| AC-7 | FR-5 | **Given** the repo **When** the feature ships **Then** exactly one embed workbench exists, not one page per variant. |
| AC-8 | NFR-3 | **Given** a 320 px wide frame **When** the widget loads **Then** it has no horizontal scroll. |

## 11. Edge cases

- Host page on http: framing still works; the widget needs no secure-context API beyond what the tool already uses (clipboard copy only on the host-facing page).
- Host strips the attribution link: not detectable client-side; not enforced.
- Browser blocks third-party storage: the widget stores nothing, so no effect.

## 12. Error and failure scenarios

- Copy blocked by the browser → the snippet stays selectable and a message says to copy it by hand.
- Widget tool error (bad file or input) → the existing tool message inside the frame.
- Host page forbids framing by its own CSP → nothing on our side; documented in the host-facing text.

## 13. Security and privacy considerations

This is the main risk: the site deliberately gives up `frame-ancestors 'none'` on one path, which allows clickjacking on that path. Mitigations: the embed path holds no account, no secret and no state-changing action; the loosened rule applies to the embed path only and is pinned by tests and the privacy gate; no cookies. Files used in the widget stay in the visitor's browser. The embed page must not read the parent page or `document.referrer`.

## 14. Out of scope

- A second embed tool or per-variant embed pages.
- Tracking or counting embeds, analytics, or API keys.
- Enforcing that the attribution link stays.
- Script-based (non-iframe) embeds.

## 15. Dependencies

- OPP-034 tool hub (listing), `scripts/verify-privacy.mjs` and `tests/headers.test.ts` (must change first), the chosen tool's component.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Referring domains from embeds | 0 | Unknown; set after launch | Search Console links report or referrer logs the owner has |
| Total site clicks | 10 clicks in 90 days (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-077
- [E: fact; high; repo:public/_headers:3-5; 2026-12-13] framing is denied site-wide.
- [E: fact; low; https://keywordseverywhere.com/tools/embed/; 2026-11-29] a free embed with a required link exists.
- [E: unknown; low; search:embeddable free tool backlinks case study; 2026-11-29] no quantified result found.

## 18. Unresolved decisions

- [BLOCKING] Which tool is embedded: KB checker (`CheckerTool`) or QR (`QrTool`)? The opportunity says "KB checker or QR" and the component, route and tests depend on it.
- [BLOCKING] Framing policy for the embed path: any origin (`frame-ancestors *`) or an allow-list? This weakens a security control the owner set, so the owner must choose.
- Embed path name. [Suggestion] `/embed/<tool>/`.
- Whether the `Powered by` link is `nofollow`. [Suggestion] plain link, so it can pass value.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `public/_headers`, `scripts/verify-privacy.mjs`, `tests/headers.test.ts`, `tests/verify-privacy.test.ts`, `astro.config.mjs`, `src/layouts/Base.astro`, `src/components/CheckerTool.tsx`, `src/components/QrTool.tsx`, `src/data/tools.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-3 and AC-4 header and privacy-gate tests first; AC-1, AC-2, AC-8 UI tests; AC-5, AC-6 build tests; `CI=1 pnpm run verify`.
