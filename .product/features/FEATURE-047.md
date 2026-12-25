---
type: feature-spec
id: FEATURE-047
opportunity: OPP-060
status: implemented
delivery: complete
product_revision: 3
created: 2026-11-29
---
# Everyday money calculators (discount, profit margin and markup, tip split, fuel cost and mileage)

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions".

## 1. Feature overview

One "price and cost" page with tabs holding four small calculators: discount, profit margin and markup, tip split, and fuel cost with mileage (one tab). Everything is calculated in the browser from what the user types. Wording and defaults are India-aware (rupees), and each tab shows the formula it uses. GST is not included.

## 2. Problem statement

People search for calculators for everyday price and cost questions, including India-specific forms; Google autocomplete returns suggestions such as "discount calculator in rupees", "profit margin calculator with gst", "fuel cost calculator km india" and "tip calculator formula". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=discount+calculator+in+rupees; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fuel+cost+calculator+km+india; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tip+calculator+formula; 2026-11-29] No search volume, SERP strength or user statement was gathered, so the size of the need is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: add a cheap, distinct workbench to the same site, in line with the owner's breadth strategy. India-specific fuel and margin queries may have thinner pages than generic calculator sites; this is an unverified inference. [E: inference; low; search:autocomplete suggestions; 2026-11-29] Competitive context was not assessed; generic calculator sites exist and large calculator sites own head terms. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] Owner approved on 2026-11-29 (user: "Approve my picks", reply to the decision sheet). The opportunity is Low confidence, tier Needs evidence, effort S; approval does not upgrade the evidence. Originating opportunity: OPP-060 (score 64). Expected value is unknown; Search Console data after launch is the test. One distinct workbench; no per-keyword, per-formula or per-variant pages (scaled-content and doorway gate). [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29]

## 4. Target users and personas

- **Indian shopper or small seller** — checks a sale price or works out margin versus markup on goods priced in rupees. Frustration: calculators that default to dollars or mix up margin and markup. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Group diner** — splits a bill with a tip between people.
- **Driver or vehicle owner** — works out trip fuel cost, cost per km and km per litre.

## 5. User stories

- As a shopper, I want to enter a price and a discount so that I see the final price and how much I save.
- As a seller, I want to enter cost and selling price so that I see margin and markup, and the formula, side by side.
- As a diner, I want to enter a bill, a tip percentage and the number of people so that I see each person's share.
- As a driver, I want to enter distance, mileage and fuel price so that I see the trip cost, or enter distance and fuel used to see my mileage.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page with tabs holds the discount, profit margin and markup, tip split, and fuel cost and mileage calculators. | [Approved] |
| FR-2 | Fuel cost and mileage are one tab (not two). | [Approved] |
| FR-3 | Wording is India-aware: amounts default to rupees (₹) and fuel to litres and kilometres. | [Approved] |
| FR-4 | GST is not calculated anywhere on the page; GST stays under deferred OPP-026. | [Approved] |
| FR-5 | The page is one distinct workbench: no per-keyword, per-formula or per-variant pages. | [Approved] |
| FR-6 | Every tab shows the formula it uses, with the user's numbers where an answer exists. | [Approved] |
| FR-7 | Calculations are covered by accuracy tests with fixed input and expected-output vectors. | [Approved] |
| FR-8 | The page has its own guide and FAQ text and passes the near-duplicate, privacy and CSP gates; calculations run in the browser and nothing typed is sent anywhere. | [Approved] |
| FR-9 | Discount tab: from original price and discount percent, show the final price and the amount saved; from original and sale price, show the discount percent. | [Suggestion] |
| FR-10 | Margin and markup tab: from cost and selling price, show profit, margin percent (profit divided by price) and markup percent (profit divided by cost); from cost and a target margin or markup, show the selling price. | [Suggestion] |
| FR-11 | Tip tab: from bill, tip percent and number of people, show tip, total and per-person share. | [Suggestion] |
| FR-12 | Fuel and mileage tab: from distance, mileage (km per litre) and price per litre, show litres needed, trip cost and cost per km; from distance and fuel used, show mileage. | [Suggestion] |
| FR-13 | Rupee amounts use Indian digit grouping (for example 1,50,000) and two decimals; a currency selector is not required. | [Suggestion] |
| FR-14 | Invalid or empty input shows a message beside the field, not a wrong or NaN result. | [Suggestion] |
| FR-15 | The selected tab is reflected in the URL hash or kept in state without creating separate pages. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages; calculator code loads only on its page. | `pnpm run verify:html` size budget unchanged for existing routes. |
| NFR-2 | No third-party origins; nothing typed leaves the device; no storage of values. | `pnpm run verify:privacy` passes; Playwright network log shows no request after load carrying input. |
| NFR-3 | Strict tool-route CSP holds. | `verify:privacy` P2 and `verify:html` CSP checks pass; no `unsafe-*`. |
| NFR-4 | Near-duplicate gate passes. | `verify:html` reports no same-type page pair above Jaccard 0.35 for the new route. |
| NFR-5 | Accessible, keyboard-operable tabs and fields with live-region results. | Axe specs pass on desktop and mobile; tabs reachable and operable by keyboard. |
| NFR-6 | Results are exact to the display precision and update as the user types. | Fixed vectors in AC-2 to AC-5 pass to two decimal places; result updates within one input event with no button press required. |

## 8. User journeys and expected UX

Pattern: the same shape as the date workbench: `src/pages/date-calculators.astro` mounts one Preact island (`DateTools.tsx`) holding several calculators, with a Hero, a `noscript` notice, then prose guide and FAQ, then `RelatedTools`. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] Fields, labels, hints and errors reuse `src/components/tool/ui` classes and the `Field` pattern. [E: fact; high; repo:src/components/DateTools.tsx; 2026-11-29]

Happy path: open the page → the first tab is visible with sensible empty state and a one-line formula → the user types numbers → results and the worked formula update live in a `role="status"` region → the user switches tab; each tab keeps its own inputs while the page is open.

States: empty (formula and hint shown, no result), invalid (message beside the field, no result), valid (result plus formula with the user's numbers). No loading state: calculation is synchronous.

Wording: label money fields in rupees (₹), for example "Original price (₹)"; the guide explains margin versus markup in plain words and gives rupee examples; the fuel tab uses km, litres and ₹ per litre. A note states that the page does not calculate GST and that prices should be entered as the user's chosen basis (with or without GST). [E: assumption; low; search:none run; 2026-11-29]

## 9. Technical considerations

**Constraints from the existing system:** Astro static pages with Preact islands; one island per workbench. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] Calculation logic lives in a pure module under `src/lib/` (for example `datecalc.ts`, `textcalc.ts`) with Vitest tests under `tests/`. [E: fact; high; repo:src/lib/datecalc.ts; 2026-11-29] A one-page guard test exists for the date workbench. [E: fact; high; repo:tests/date-page.test.ts; 2026-11-29] Registry entries for navigation and related tools are in `src/data/tools.ts`, where calculators use family `calculators`. [E: fact; high; repo:src/data/tools.ts; 2026-11-29] Tool-route CSP and no-third-party rules are enforced by `verify-privacy` and `verify-lib`; `verify-html` enforces near-duplicate (Jaccard 0.35), word floors and a FAQ heading. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] No new dependency is needed. [E: inference; medium; ref:formulas below; 2026-11-29]

Formulas (standard arithmetic; shown on the page):
- Discount: final = price × (1 − d/100); saved = price − final; discount % = (price − sale) / price × 100.
- Margin %: (price − cost) / price × 100. Markup %: (price − cost) / cost × 100. Price from cost and margin m: cost / (1 − m/100). Price from cost and markup k: cost × (1 + k/100).
- Tip: tip = bill × t/100; total = bill + tip; per person = total / people.
- Fuel: litres = distance / mileage; cost = litres × price per litre; cost per km = cost / distance; mileage = distance / litres used.

**Suggested approach [Suggestion — implementer may choose otherwise]:** A pure `src/lib/money.ts` with one function per formula returning numbers or `null` on invalid input, formatted at the edge with `Intl.NumberFormat('en-IN')`; one `PriceTools.tsx` island with four sections; route such as `/price-and-cost-calculators/`; add the route to the axe PAGES list and a one-page guard test. Round only for display, never between steps. Treat margin of 100% or more as invalid for the "price from margin" direction.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-2, FR-5 | **Given** the built site **When** pages are listed **Then** exactly one page mounts the price workbench, it holds four tabs (discount, margin and markup, tip split, fuel and mileage), and no page exists per formula or keyword. |
| AC-2 | FR-9, FR-7 | **Given** price 2000 and discount 15% **When** the discount tab calculates **Then** the final price is ₹1,700.00 and the amount saved is ₹300.00; **and Given** original 2000 and sale 1700 **Then** the discount is 15.00%. |
| AC-3 | FR-10, FR-7 | **Given** cost 80 and selling price 100 **When** the margin tab calculates **Then** profit is ₹20.00, margin is 20.00% and markup is 25.00%; **and Given** cost 80 and target margin 20% **Then** the selling price is ₹100.00; **and Given** cost 80 and target markup 25% **Then** the selling price is ₹100.00. |
| AC-4 | FR-11, FR-7 | **Given** bill 1200, tip 10% and 4 people **When** the tip tab calculates **Then** tip is ₹120.00, total is ₹1,320.00 and each person pays ₹330.00. |
| AC-5 | FR-12, FR-7 | **Given** distance 450 km, mileage 15 km/L and price ₹100 per litre **When** the fuel tab calculates **Then** litres are 30.00, trip cost is ₹3,000.00 and cost per km is ₹6.67; **and Given** distance 300 km and 20 L used **Then** mileage is 15.00 km/L. |
| AC-6 | FR-2 | **Given** the fuel tab **When** the user views it **Then** both trip cost from mileage and mileage from fuel used are available on that one tab, and no separate mileage tab exists. |
| AC-7 | FR-3, FR-13 | **Given** the page loaded with no changes **When** a money field and a result are viewed **Then** labels show ₹ and a result of 150000 displays as ₹1,50,000.00. |
| AC-8 | FR-4 | **Given** the finished page **When** its UI and copy are reviewed **Then** no GST field, rate or result is offered and the note says GST is not calculated. |
| AC-9 | FR-6 | **Given** a valid input on any tab **When** a result shows **Then** the formula is displayed with the user's numbers substituted, and with no input the general formula is shown. |
| AC-10 | FR-14 | **Given** empty, negative, non-numeric, zero-divisor (people = 0, mileage = 0, distance = 0 for cost per km) or margin 100% or above **When** the tab calculates **Then** a message appears beside the field and no NaN, Infinity or stale result is shown. |
| AC-11 | FR-7 | **Given** the unit test suite **When** run **Then** a test file holds fixed vectors for every formula in section 9, including the AC-2 to AC-5 vectors and the invalid-input cases, and all pass. |
| AC-12 | FR-8, NFR-2 | **Given** a session of typing in all four tabs **When** network requests are logged **Then** no request is made after load and no third-party origin is contacted. |
| AC-13 | FR-8, NFR-4 | **Given** the build **When** `verify:html` runs **Then** the route has its own guide and FAQ text and no near-duplicate pair above 0.35 is reported. |
| AC-14 | NFR-3 | **Given** the build **When** `verify:privacy` runs **Then** it passes with the exact tool-route CSP values. |
| AC-15 | NFR-5 | **Given** the page **When** axe runs on desktop and mobile and the page is used by keyboard only **Then** no violations are reported and each tab and calculator is operable. |
| AC-16 | NFR-1 | **Given** the build **When** `verify:html` runs **Then** the size budget of existing pages is unchanged. |
| AC-17 | NFR-6 | **Given** a valid input **When** the user edits any field **Then** the result updates without pressing a button, and the displayed values equal the vectors above to two decimals. |
| AC-18 | FR-15 | **Given** the user switches tabs **When** the page stays open **Then** no new page loads and each tab keeps the values entered in it. |

## 11. Edge cases

- Discount of 0% → final equals original; saved is ₹0.00. Discount of 100% → final ₹0.00. Discount above 100% or below 0 → invalid message.
- Sale price above original → show a negative discount (price increase) with a plain note, or refuse; implementer picks one and tests it (see section 18).
- Cost above price → negative profit shown as a loss, with margin and markup negative, not an error.
- Cost of 0 → markup is undefined; message instead of Infinity.
- Margin of 100% or more when finding the price from margin → invalid message (price would be infinite or negative).
- Tip of 0% → tip ₹0.00; people = 1 → per-person share equals total; people not a whole number → invalid.
- Very large or very small numbers → formatted without exponent notation up to a stated limit; beyond it a message.
- Per-person amount that does not divide evenly → shown rounded to two decimals, with a note that shares may differ by a paisa.
- Decimal comma or pasted text with currency symbols or spaces → strip a leading ₹ and thousands separators, or show an invalid message; never guess silently.

## 12. Error and failure scenarios

- Invalid input → message beside the field (AC-10); other tabs keep working.
- JavaScript disabled → the `noscript` notice tells the user the calculators need JavaScript and the guide text remains readable.
- Arithmetic yielding NaN or Infinity → treated as invalid input; never displayed.
- Floating-point rounding → results are rounded once for display only; the tests include a vector that exposes double rounding (for example price 19.99 at 15%: final 16.9915 shows as ₹16.99).

## 13. Security and privacy considerations

No new data or trust boundary: values are typed by the user, calculated in the browser and kept in page state only. Nothing is sent, stored or logged; no cookies, local storage or analytics events carry the values. Abuse cases: none material (no file or URL input). The formulas are ordinary arithmetic, not financial, tax or legal advice; the page says results are for guidance, and GST and tax rules are not covered because they change (OPP-060 risk). Privacy claims on the page rest on the no-request test in AC-12.

## 14. Out of scope

- GST, income tax and any tax calculation (deferred OPP-026; reopening it is a separate owner decision).
- Currency conversion and live rates (no rate API; dropped in the pass).
- EMI, SIP, compound interest and other finance calculators (OPP-026).
- Separate pages for each calculator, formula, currency or city fuel price.
- Live fuel prices, saved histories, accounts, sharing links.
- Other everyday calculators (percentage, unit converter OPP-061 and others) unless separately approved.

## 15. Dependencies

- None for the opportunity (OPP-060 lists none). [E: fact; high; repo:.product/opportunities.md; 2026-11-29]
- Reuses the shared UI classes and the page pattern of the date workbench (FEATURE-016).
- OPP-005 platform note applies once another tool page is committed; check it before adding navigation or shared layout.
- Deferred OPP-026 is the home for any later GST work.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Fixed-vector accuracy tests passing | not applicable | 100% of vectors in AC-2 to AC-5 and AC-10 | unit tests |
| Requests carrying typed values | not applicable | zero | Playwright network log (AC-12) |

No traffic target is set because demand is unmeasured. [E: unknown; low; search:no Search Console data for this tool; 2026-11-29]

## 17. Research references

- Originating opportunity: OPP-060
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=discount+calculator+in+rupees; 2026-11-29] Discount query exists (not its volume).
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=profit+margin+calculator+with+gst; 2026-11-29] Margin and GST query exists; GST is excluded here.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fuel+cost+calculator+km+india; 2026-11-29] Fuel cost query exists.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tip+calculator+formula; 2026-11-29] Tip query exists; the "formula" wording supports FR-6.
- [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] Head terms are owned by big brands; narrow terms are winnable (Ahrefs marketing article).
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content policy basis for the one-workbench gate.

## 18. Unresolved decisions

- None blocking.
- GST scope: the opportunity's proposed solution mentions "GST-inclusive margin", while its risks section says to keep GST itself under deferred OPP-026. This spec follows the owner's instruction and the risk line: no GST calculation (FR-4). Not blocking; the owner can ask to reopen OPP-026 separately.
- Sale price above original price in the discount tab: show a negative discount or refuse (not blocking; implementer picks, tests the choice).
- Default tip percentages offered as quick buttons (not blocking; suggest 5, 10, 15 and a custom field).
- Fuel units beyond km per litre (litres per 100 km, miles per gallon) (not blocking; default is km and litres; extra units only if the owner asks).
- Whether to measure usage per tab (not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `src/pages/date-calculators.astro`, `src/components/DateTools.tsx`, `src/components/tool/ui`, `src/lib/datecalc.ts`, `tests/datecalc.test.ts`, `tests/date-page.test.ts`, `src/data/tools.ts`, `e2e/date-tools.spec.ts`, `e2e/ui/axe.spec.ts`, `scripts/verify-html.mjs`, `scripts/verify-privacy.mjs`, `scripts/verify-lib.mjs`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2 to AC-5, AC-10, AC-11 and AC-17 via Vitest with the fixed vectors; AC-1 via a one-page guard test like `tests/date-page.test.ts`; AC-6, AC-7, AC-9 and AC-18 via a Playwright spec like `e2e/date-tools.spec.ts`; AC-8 by copy review and a text search for "GST" fields; AC-12 via the network log; AC-13 to AC-16 via `pnpm run verify:html`, `pnpm run verify:privacy` and the axe spec (add the route to PAGES).

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-26 | feat/feature-047-everyday-money-calculators-discount-prof (commit 003e87e) | AC-1 to AC-18 | none | owner copy review; Search Console data after launch | Page `/price-and-cost-calculators/`. **Decisions:** (1) a sale price above the original shows a negative discount with a note; (2) the open tab is kept in page state, not in the URL hash; (3) tip buttons 5, 10 and 15%, nothing filled in by default; (4) an untouched calculator shows neutral hints, and once one field is filled each empty field asks for its value; (5) fields accept up to ₹10,000 crore and 6 decimals, larger answers show a message; a comma that cannot be a thousands separator is refused; (6) prices, cost, bill, distance and fuel must be above 0; (7) the calculators group on the tools and home pages is renamed "Calculators and timers", because it is no longer only dates. Independent review by a separate reviewer: no critical finding; its High (a mistake in the new browser test) and Medium findings were fixed, and the fixes were tested but not reviewed again. Checked in Chrome only; Firefox and WebKit run in CI. |
