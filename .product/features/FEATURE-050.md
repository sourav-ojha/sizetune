---
type: feature-spec
id: FEATURE-050
opportunity: OPP-058
status: ready
product_revision: 3
created: 2026-11-29
---
# Health calculators workbench (BMI, calorie and TDEE, body fat, water intake, ideal weight, due date, ovulation)

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions".

## 1. Feature overview

One "health calculators" page with tabs holds seven small calculators: BMI, calorie needs and TDEE, body fat (US Navy method), water intake, ideal weight, due date, and ovulation window with conception date. Everything is calculated in the browser from what the user types. Each tab shows its formula and names the public source it comes from, and a disclaimer says the results are general information and not medical advice. The pregnancy and cycle tabs cover only due date, ovulation window and conception date, and never predict the baby's gender.

## 2. Problem statement

People search for health calculators, including shapes tied to women, India and weight: Google autocomplete returns "bmi calculator for women", "tdee calculator india", "pregnancy due date calculator india" and "water intake calculator by weight". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=bmi+calculator+for+women; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tdee+calculator+india; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pregnancy+due+date+calculator+india; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=water+intake+calculator+by+weight; 2026-11-29] No search volume, SERP strength or user statement was gathered, so the size of the need is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: add a cheap, distinct workbench in line with the owner's breadth strategy for ad-supported tools (PRODUCT.md revision 3, approved 2026-11-17). Health is a good but not the best ad category, per one anonymous blog-level RPM guide with no cited data. [E: fact; low; https://basicfreetools.pages.dev/adsense-revenue-estimator; 2026-11-29] Calculator.net lists 9 health tools and Omni lists 440. [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29] Ahrefs rates the head term "calorie calculator" at KD 86, so head terms are out of reach for a new domain; long tails (India, women, with formulas shown) are the target. [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] Competitive context: Calculator.net, Omni, NHS and health publishers are likely strong on BMI (assumption); TDEE and water intake look weaker (inference). [E: inference; low; search:autocomplete lists; 2026-11-29] Owner approved on 2026-11-29 (user: "Approve both", reply to the decision sheet). The opportunity is Low confidence, tier Needs evidence, effort S; approval does not upgrade the evidence. Originating opportunity: OPP-058 (score 61). Expected value is unknown; Search Console data after launch is the test. One distinct workbench; no per-keyword, per-formula or per-country pages (scaled-content and doorway gate). [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29]

## 4. Target users and personas

- **Adult tracking weight or fitness** — wants BMI, daily calories and a healthy weight range. Frustration: calculators that hide the formula, or show only metric units. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Indian user** — searches with India in the query ("tdee calculator india", "pregnancy due date calculator india"). Goal: results with units and foods context that fit; frustration: US-centred wording. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Expectant parent or person planning a pregnancy** — wants a due date, the fertile window and the likely conception date from a last period date. Frustration: gender "predictors" and unclear sources. [E: assumption; low; search:autocomplete; 2026-11-29]

## 5. User stories

- As an adult, I want to enter height and weight so that I see my BMI and its WHO category, with the formula.
- As a person managing weight, I want to enter age, sex, height, weight and activity so that I see my daily calorie needs (BMR and TDEE) and the formula used.
- As a fitness user, I want to enter waist, neck (and hip for women) and height so that I see an estimated body fat percentage by the US Navy method.
- As a user, I want to enter my weight so that I see a suggested daily water amount and how it was worked out.
- As a user, I want to enter height and sex so that I see an ideal weight by a named formula.
- As an expectant parent, I want to enter the first day of my last period so that I see an estimated due date.
- As someone tracking a cycle, I want to enter my last period date and cycle length so that I see my ovulation day, fertile window and likely conception date.
- As any user, I want each result to name its source and show a disclaimer so that I do not mistake it for medical advice.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page with tabs holds the BMI, calorie and TDEE, body fat, water intake, ideal weight, due date, and ovulation calculators. | [Approved] |
| FR-2 | The page is one distinct workbench: no per-formula, per-keyword or per-country pages. | [Approved] |
| FR-3 | Every tab shows the formula it uses (with the user's numbers where an answer exists). | [Approved] |
| FR-4 | Everything runs client-side; nothing typed is sent anywhere. | [Approved] |
| FR-5 | Every formula is checked against a named public source before shipping, and the source is named on the tab where the formula is shown. | [Approved] |
| FR-6 | A medical disclaimer is shown on the page, and is visible on the due date and ovulation tabs before any result is displayed there. | [Approved] |
| FR-7 | Pregnancy and cycle modes are limited to due date, ovulation window and conception date. | [Approved] |
| FR-8 | No gender prediction of any kind is offered, in any mode or in copy. | [Approved] |
| FR-9 | Calculations are covered by accuracy tests with fixed input and expected-output vectors. | [Approved] |
| FR-10 | The page has its own guide and FAQ text and passes the near-duplicate, privacy and CSP gates. | [Approved] |
| FR-11 | BMI tab: from height and weight, show BMI to one decimal and the WHO adult category (underweight below 18.5, normal 18.5 to 24.9, overweight 25.0 to 29.9, obese 30.0 and above). | [Suggestion] |
| FR-12 | Calorie tab: show BMR by the Mifflin-St Jeor equation from sex, age, height and weight, and TDEE as BMR times an activity factor (sedentary 1.2, light 1.375, moderate 1.55, active 1.725, very active 1.9). | [Suggestion] |
| FR-13 | Body fat tab: estimate body fat percent by the US Navy circumference method (men: height, waist, neck; women: height, waist, neck, hip). | [Suggestion] |
| FR-14 | Water tab: show a daily water amount from body weight, labelled as a general guide. | [Suggestion] |
| FR-15 | Ideal weight tab: show an ideal body weight from height and sex by the Devine formula. | [Suggestion] |
| FR-16 | Due date tab: from the first day of the last menstrual period (and optional cycle length, default 28), show the estimated due date by Naegele's rule (last period plus 280 days, adjusted by cycle length minus 28). | [Suggestion] |
| FR-17 | Ovulation tab: from the last period start and cycle length, show the next period date, estimated ovulation day (next period minus 14 days), fertile window (ovulation minus 5 days to ovulation plus 1 day) and estimated conception date (the ovulation day). | [Suggestion] |
| FR-18 | Invalid or empty input shows a message beside the field, not a wrong or NaN result. | [Suggestion] |
| FR-19 | The page offers metric and imperial input for height and weight with a visible unit switch; results show in the chosen unit system. | [Suggestion] |
| FR-20 | The selected tab is reflected in the URL hash or kept in state without creating separate pages; each tab keeps its own inputs while the page is open. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages; calculator code loads only on its page. | `pnpm run verify:html` size budget unchanged for existing routes. |
| NFR-2 | No third-party origins; nothing typed leaves the device; no storage of values (health data is sensitive). | `pnpm run verify:privacy` passes; Playwright network log shows no request after load; no local or session storage writes. |
| NFR-3 | Strict tool-route CSP holds. | `verify:privacy` P2 and `verify:html` CSP checks pass; no `unsafe-*`. |
| NFR-4 | Near-duplicate gate passes against all existing pages, including the date workbench and the other new calculator pages. | `verify:html` reports no same-type page pair above Jaccard 0.35 for the new route. |
| NFR-5 | Accessible, keyboard-operable tabs and fields with live-region results; category and result are not conveyed by colour alone. | Axe specs pass on desktop and mobile; tabs reachable and operable by keyboard. |
| NFR-6 | Results update as the user types, with no button press, and equal the fixed vectors to the stated display precision. | Vectors in AC-2 to AC-9 pass; result updates within one input event. |
| NFR-7 | Dates are computed with no time zone or daylight-saving drift. | AC-8 and AC-9 vectors give the same dates when the test runs in two different time zones. |

## 8. User journeys and expected UX

Pattern: the same shape as the date workbench: `src/pages/date-calculators.astro` mounts one Preact island (`DateTools.tsx`) holding several calculators, with a Hero, a `noscript` notice, then prose guide and FAQ, then `RelatedTools`. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] Fields, labels, hints and errors reuse `src/components/tool/ui` classes and the `Field` pattern. [E: fact; high; repo:src/components/DateTools.tsx; 2026-11-29]

Happy path: open the page → the disclaimer is visible near the top and the first tab (BMI) shows its formula and an empty state → the user types height and weight → the BMI, category and worked formula update live in a `role="status"` region, with the source named under the formula → the user switches tab; each tab keeps its own inputs while the page is open.

Pregnancy and cycle tabs: the disclaimer is shown above the inputs, and also with the result. The due date result says it is an estimate and that only a clinician can confirm dates. The ovulation result presents the fertile window and conception date as estimates that assume a regular cycle. No gender, "baby sex", "boy or girl" or chart-based prediction appears.

States: empty (formula, source and hint shown, no result), invalid (message beside the field, no result), valid (result plus formula with the user's numbers). No loading state: calculation is synchronous.

Wording: plain, neutral, no diagnosis wording ("your BMI is in the WHO overweight range", not "you are overweight"). The guide explains each formula in words, that BMI and body-fat estimates are screening figures, and when to see a clinician. [E: assumption; low; search:none run; 2026-11-29]

## 9. Technical considerations

**Constraints from the existing system:** Astro static pages with Preact islands; one island per workbench. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] Calculation logic lives in a pure module under `src/lib/` (for example `datecalc.ts`, `textcalc.ts`) with Vitest tests under `tests/`. [E: fact; high; repo:src/lib/datecalc.ts; 2026-11-29] A one-page guard test exists for the date workbench. [E: fact; high; repo:tests/date-page.test.ts; 2026-11-29] Registry entries for navigation and related tools are in `src/data/tools.ts`, where calculators use family `calculators`. [E: fact; high; repo:src/data/tools.ts; 2026-11-29] Tool-route CSP and no-third-party rules are enforced by `verify-privacy` and `verify-lib`; `verify-html` enforces near-duplicate (Jaccard 0.35), word floors (tool pages: 80 words in development, 300 unique words at launch) and a visible FAQ heading; FAQPage JSON-LD is banned. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] The existing date workbench already holds age and date calculators; the due date and ovulation tabs must not duplicate its wording (NFR-4). [E: fact; high; repo:src/components/DateTools.tsx; 2026-11-29] No new dependency is needed. [E: inference; medium; ref:formulas below; 2026-11-29]

Formulas and the named public source for each (the implementer must re-check each against its source and record the check in the tests; see section 18):
- BMI = weight (kg) / height (m)². Categories: WHO adult classification. Source: WHO, "Body mass index - BMI" (who.int). [E: assumption; medium; ref:WHO BMI classification, to be re-checked by implementer; 2026-11-29]
- BMR (Mifflin-St Jeor): men 10 × kg + 6.25 × cm − 5 × age + 5; women 10 × kg + 6.25 × cm − 5 × age − 161. TDEE = BMR × activity factor. Source: Mifflin MD et al., Am J Clin Nutr 1990;51:241-247. Activity multipliers 1.2, 1.375, 1.55, 1.725, 1.9 are a widely used convention (Harris-Benedict-style); they are not a single clinical standard, so the page labels them as estimates. [E: assumption; medium; ref:Mifflin 1990, to be re-checked by implementer; 2026-11-29]
- Body fat, US Navy, centimetres: men = 495 / (1.0324 − 0.19077 × log10(waist − neck) + 0.15456 × log10(height)) − 450; women = 495 / (1.29579 − 0.35004 × log10(waist + hip − neck) + 0.22100 × log10(height)) − 450. Source: Hodgdon and Beckett, Naval Health Research Center reports (1984), as used in US Navy/DoD body-composition standards. [E: assumption; medium; ref:Hodgdon & Beckett 1984, to be re-checked by implementer; 2026-11-29]
- Ideal weight (Devine 1974): men 50 kg + 2.3 kg per inch over 60 inches; women 45.5 kg + 2.3 kg per inch over 60 inches. Source: Devine BJ, Drug Intell Clin Pharm 1974;8:650-655. [E: assumption; medium; ref:Devine 1974, to be re-checked by implementer; 2026-11-29]
- Due date (Naegele's rule): last period start + 280 days, plus (cycle length − 28) days. Source: NHS / ACOG pregnancy-dating guidance. [E: assumption; medium; ref:NHS and ACOG dating guidance, to be re-checked by implementer; 2026-11-29]
- Ovulation: ovulation day = next period start − 14 days; fertile window = ovulation − 5 days to ovulation + 1 day. Source: Wilcox AJ et al., N Engl J Med 1995;333:1517-1521 (fertile window), and NHS guidance on ovulation. [E: assumption; medium; ref:Wilcox 1995 and NHS guidance, to be re-checked by implementer; 2026-11-29]
- Water intake: no single clinical per-kilogram formula was found for this spec. Suggested: 35 mL per kg of body weight per day as a rule of thumb, shown beside the European Food Safety Authority adequate total water intake reference (2.0 L per day for adult women, 2.5 L per day for adult men, from all drinks and food). [E: assumption; low; ref:EFSA 2010 dietary reference values for water, to be re-checked by implementer; 2026-11-29] See section 18 on whether the weight-based rule meets the source gate.

**Suggested approach [Suggestion — implementer may choose otherwise]:** A pure `src/lib/healthcalc.ts` with one function per formula returning numbers, dates or `null` on invalid input, with the source name kept as data beside each formula so the page and tests read the same text; formatting at the edge. One `HealthTools.tsx` island with seven sections; route such as `/health-calculators/`; add the route to the axe PAGES list, `src/data/tools.ts` and a one-page guard test. Round only for display, never between steps. Do all date math in UTC from year/month/day parts (for example `Date.UTC`) and format with `toISOString().slice(0, 10)`-style output. Keep imperial conversions at the input edge (1 in = 2.54 cm, 1 lb = 0.45359237 kg) so formulas run in metric only.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-2 | **Given** the built site **When** pages are listed **Then** exactly one page mounts the health workbench, it holds seven tabs (BMI, calorie and TDEE, body fat, water intake, ideal weight, due date, ovulation), and no page exists per formula, keyword or country. |
| AC-2 | FR-11, FR-9 | **Given** height 175 cm and weight 70 kg **When** the BMI tab calculates **Then** BMI is 22.9 and the category is "normal"; **and Given** height 160 cm and weight 95 kg **Then** BMI is 37.1 and the category is "obese"; **and Given** BMI values 18.4, 18.5, 24.9, 25.0, 29.9 and 30.0 **Then** categories are underweight, normal, normal, overweight, overweight and obese. |
| AC-3 | FR-12, FR-9 | **Given** male, age 30, height 175 cm, weight 70 kg **When** the calorie tab calculates **Then** BMR is 1648.75 (shown as 1,649 kcal) and TDEE at "moderate" (1.55) is 2555.5625 (shown as 2,556 kcal); **and Given** female, age 28, height 165 cm, weight 60 kg **Then** BMR is 1330.25 (shown as 1,330 kcal) and TDEE at "sedentary" (1.2) is 1596.3 (shown as 1,596 kcal). |
| AC-4 | FR-13, FR-9 | **Given** male, height 180 cm, waist 90 cm, neck 38 cm **When** the body fat tab calculates **Then** body fat is 19.8%; **and Given** female, height 165 cm, waist 80 cm, neck 32 cm, hip 98 cm **Then** body fat is 31.4%. |
| AC-5 | FR-14, FR-9 | **Given** weight 70 kg **When** the water tab calculates with the 35 mL per kg rule **Then** the amount is 2,450 mL (2.45 L) per day and the page labels it a general guide. |
| AC-6 | FR-15, FR-9 | **Given** male, height 175 cm **When** the ideal weight tab calculates **Then** the Devine result is 70.5 kg (70.46 before rounding); **and Given** female, height 165 cm **Then** it is 56.9 kg (56.91 before rounding). |
| AC-7 | FR-16, FR-9, NFR-7 | **Given** last period start 2026-01-01 and cycle length 28 **When** the due date tab calculates **Then** the due date is 2026-10-08; **and Given** the same start and cycle length 32 **Then** the due date is 2026-10-12. |
| AC-8 | FR-17, FR-9, NFR-7 | **Given** last period start 2026-01-01 and cycle length 28 **When** the ovulation tab calculates **Then** the next period is 2026-01-29, ovulation is 2026-01-15, the fertile window is 2026-01-10 to 2026-01-16 and the estimated conception date is 2026-01-15. |
| AC-9 | NFR-7 | **Given** AC-7 and AC-8 inputs **When** the tests run under two different time zones (for example UTC and Asia/Kolkata) **Then** the dates are identical. |
| AC-10 | FR-19 | **Given** the imperial unit switch with height 69 in and weight 154 lb **When** the BMI tab calculates **Then** BMI is 22.7 (22.74 before rounding), and switching back to metric keeps a consistent value after conversion within rounding. |
| AC-11 | FR-3, FR-5 | **Given** any tab **When** it is viewed **Then** the formula is shown (with the user's numbers substituted when a result exists, general form otherwise) and the named public source for that formula is shown on the same tab. |
| AC-12 | FR-6 | **Given** the page **When** it loads **Then** a disclaimer is visible near the top; **and Given** the due date or ovulation tab **When** it is opened and again when a result shows **Then** the disclaimer is visible on that tab without scrolling past the result. |
| AC-13 | FR-7, FR-8 | **Given** the finished page **When** its UI and copy are reviewed and searched for "gender", "boy", "girl" and "baby sex" **Then** no gender-prediction input, result or chart exists, and the pregnancy and cycle tabs offer only due date, ovulation window and conception date. |
| AC-14 | FR-18 | **Given** empty, zero, negative, non-numeric, out-of-range (see section 11), a body-fat waist not larger than neck, a future last-period date beyond the allowed range, or an impossible date such as 2026-02-30 **When** the tab calculates **Then** a message appears beside the field and no NaN, Infinity or stale result is shown. |
| AC-15 | FR-9 | **Given** the unit test suite **When** run **Then** a test file holds the AC-2 to AC-10 vectors and the invalid-input cases, and all pass. |
| AC-16 | FR-4, NFR-2 | **Given** a session of typing in all seven tabs **When** network requests are logged and storage is inspected **Then** no request is made after load, no third-party origin is contacted, and nothing is written to cookies, local storage or session storage. |
| AC-17 | FR-10, NFR-4 | **Given** the build **When** `verify:html` runs **Then** the route has its own guide and FAQ text and no near-duplicate pair above 0.35 is reported. |
| AC-18 | NFR-3 | **Given** the build **When** `verify:privacy` runs **Then** it passes with the exact tool-route CSP values. |
| AC-19 | NFR-5 | **Given** the page **When** axe runs on desktop and mobile and the page is used by keyboard only **Then** no violations are reported, each tab is operable, and the BMI category is shown as text. |
| AC-20 | NFR-1 | **Given** the build **When** `verify:html` runs **Then** the size budget of existing pages is unchanged. |
| AC-21 | NFR-6 | **Given** a valid input **When** the user edits any field **Then** the result updates without pressing a button, and displayed values equal the vectors above. |
| AC-22 | FR-20 | **Given** the user switches tabs **When** the page stays open **Then** no new page loads and each tab keeps the values entered in it. |

## 11. Edge cases

- Height, weight or age of 0 or negative → invalid message. Suggested allowed ranges: height 50 to 272 cm, weight 2 to 650 kg, age 15 to 100 for the calorie tab; outside them a message, not a result. [Suggestion]
- Children and teenagers: BMI categories and the Mifflin-St Jeor equation are for adults; for age under 18 (or 15 for the calorie tab) show a message that the result does not apply. Exact age cut-off is a decision (section 18, non-blocking; default 18 for BMI, below 15 invalid for calories).
- BMI exactly on a boundary (18.5, 25.0, 30.0) → falls into the higher category per the WHO ranges; test the six boundary values in AC-2. Categories use the unrounded BMI.
- Body fat: waist not larger than neck (men) or waist + hip not larger than neck (women) → invalid message (log of zero or a negative); a result below 2% or above 60% is shown with a note that the method is unreliable there, not hidden. [Suggestion]
- Body fat or ideal weight formula yielding a negative ideal weight for very short heights (Devine below 60 inches goes under the base) → show the value only for heights 150 cm and above or show a message; implementer picks one and tests it. [Suggestion]
- Cycle length outside 21 to 45 days → invalid message for ovulation; due date accepts the same range. [Suggestion]
- Last period date in the future, or more than about 300 days ago for the due date tab → message instead of a result. [Suggestion]
- Irregular or uncertain cycles → the page states that dates are estimates that assume a regular cycle and that a clinician confirms dating.
- Leap years and month ends (for example last period 2024-02-29 or 2026-12-31) → dates roll correctly; test both.
- Decimal comma, pasted text with units or spaces → strip obvious unit text, or show an invalid message; never guess silently.
- Imperial feet-and-inches input → two fields (feet, inches) with inches 0 to 11.99; out of range gives a message.
- Very large or very small numbers → message beyond the ranges above.

## 12. Error and failure scenarios

- Invalid input → message beside the field (AC-14); other tabs keep working.
- JavaScript disabled → the `noscript` notice tells the user the calculators need JavaScript, and the guide, sources and disclaimer text remain readable.
- Arithmetic yielding NaN or Infinity → treated as invalid input; never displayed.
- Date parsing failure or an invalid calendar date → message beside the field; no result.
- Floating-point rounding → results are rounded once for display only; tests include a boundary vector (BMI 24.95 vs 25.0 style) so rounding cannot move a value into another category.
- A source check fails during implementation (a formula in this spec disagrees with its named source) → stop and ask the owner; do not ship that tab with an unverified formula.

## 13. Security and privacy considerations

Health data is sensitive, and this feature keeps it on the device: values are typed by the user, calculated in the browser and kept in page state only. Nothing is sent, stored or logged; no cookies, local storage or analytics events carry the values (NFR-2, AC-16). Menstrual and pregnancy dates are especially sensitive, so no analytics event may include dates, cycle length or any result. Abuse cases: none material (no file or URL input); the main risk is misuse of results, handled by the disclaimer, the source labels and the ban on gender prediction. The tool is not a medical device and gives no diagnosis; the disclaimer says so (OPP-058 risk: medical content, YMYL). Privacy claims on the page rest on the no-request test in AC-16. The page carries ads only if OPP-004 is live; ad personalisation and consent are governed by that opportunity, and AdSense treatment of health content is unchecked (OPP-058 risk).

## 14. Out of scope

- Gender prediction of any kind (Chinese gender chart, ramzi method, Mayan chart, baby name or "boy or girl" features).
- Diagnosis, treatment, medication dosing, or any clinical decision support; pregnancy week-by-week content, due-date ultrasound correction, IVF or embryo-transfer dating.
- Contraception or "safe day" advice; the page does not claim to prevent pregnancy.
- Separate pages for each calculator, formula, country or audience (for example "BMI calculator for women" as its own page).
- Calculators beyond the seven named (for example macros, pace, heart-rate zones, blood-pressure or glucose tools), unless separately approved.
- Saved histories, accounts, sharing links, charts that persist data, exports.
- Food databases, diet plans or meal suggestions.
- Academic or education calculators (see FEATURE-051).

## 15. Dependencies

- OPP-004 for ads. The calculators do not depend on it, only the ad slot does. [E: fact; high; repo:.product/opportunities.md; 2026-11-29]
- Medical-content gate from the opportunity: formulas checked against a named public source and a disclaimer shown before any ovulation or pregnancy mode ships (FR-5, FR-6, AC-11, AC-12).
- Reuses the shared UI classes and the page pattern of the date workbench (FEATURE-016).
- OPP-005 platform note applies once another tool page is committed; check it before adding navigation or shared layout.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Fixed-vector accuracy tests passing | not applicable | 100% of vectors in AC-2 to AC-10 and the invalid-input cases | unit tests |
| Requests carrying typed values | not applicable | zero | Playwright network log (AC-16) |
| Gender-prediction features or copy | not applicable | zero | copy review (AC-13) |

No traffic target is set because demand is unmeasured. [E: unknown; low; search:no Search Console data for this tool; 2026-11-29]

## 17. Research references

- Originating opportunity: OPP-058
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=bmi+calculator+for+women; 2026-11-29] BMI query exists (not its volume).
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=tdee+calculator+india; 2026-11-29] TDEE and India query exists.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pregnancy+due+date+calculator+india; 2026-11-29] Due date and India query exists.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=water+intake+calculator+by+weight; 2026-11-29] Water by weight query exists; supports a weight-based mode.
- [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29] Omni lists 440 health calculators; crowded field.
- [E: fact; medium; https://ahrefs.com/blog/the-free-tools-seo-strategy/; 2026-11-29] Head terms such as calorie calculator are KD 86; long tails are the target.
- [E: fact; low; https://basicfreetools.pages.dev/adsense-revenue-estimator; 2026-11-29] Health is a good but not the best ad category (rough, uncited guide).
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content policy basis for the one-workbench gate.
- Formula sources named in section 9 (WHO, Mifflin 1990, Hodgdon and Beckett 1984, Devine 1974, NHS and ACOG dating guidance, Wilcox 1995, EFSA 2010) were not fetched in this pass; each is tagged assumption until the implementer re-checks it.

## 18. Unresolved decisions

- None blocking. The named-source choice is grounded in section 9 (WHO for BMI categories, Mifflin-St Jeor for BMR, US Navy for body fat, Devine for ideal weight, Naegele and Wilcox/NHS for dates), and the disclaimer wording below is a ready default, so implementation can start. The medical-content gate still applies at ship time: each source must be re-checked by the implementer (FR-5), and a mismatch is a stop-and-ask (section 12).
- Disclaimer wording (not blocking; owner may edit): "These calculators give general estimates for information only. They are not medical advice, a diagnosis or a treatment plan, and they do not replace a doctor, midwife or dietitian. Dates for pregnancy and ovulation are estimates that assume a regular cycle; a clinician confirms real dates. If you are worried about your health or a pregnancy, speak to a qualified professional."
- Water intake source (not blocking for other tabs): the 35 mL per kg rule is a common rule of thumb, not a cited clinical formula. The owner decides whether to (a) ship the rule labelled as a guide beside the EFSA adequate intakes, (b) show only the EFSA adequate intakes by sex, or (c) omit the water tab until a source is chosen. Default if no answer: (a). If the owner treats the source gate as strict, water is the one tab that may not ship; the other six are unaffected.
- Units: metric only, or metric and imperial with a switch (not blocking; default is a switch, FR-19). Default unit for India-first users is metric.
- India-friendly options (not blocking; default none beyond metric units and neutral wording): whether to offer Asian BMI cut-offs (WHO Expert Consultation, Lancet 2004: overweight from 23.0, obese from 27.5) as an optional second row beside the WHO standard categories, and whether to show example foods or Indian household measures (glasses, katori). Not built unless the owner asks. [E: assumption; low; ref:WHO Expert Consultation Lancet 2004 363 157-163, to be re-checked by implementer; 2026-11-29]
- Ideal weight: Devine only, or also Robinson, Miller and Hamwi side by side (not blocking; default Devine only).
- Age limits for the BMI and calorie tabs and the exact message wording for under-18 users (not blocking; default in section 11).
- Whether conception date is shown as the estimated ovulation day, or as a range of ovulation day to ovulation plus 1 day (not blocking; default the ovulation day, as in FR-17).
- Whether to measure usage per tab, without sending any entered value (not blocking; default none).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `src/pages/date-calculators.astro`, `src/components/DateTools.tsx`, `src/components/tool/ui`, `src/lib/datecalc.ts`, `tests/datecalc.test.ts`, `tests/date-page.test.ts`, `src/data/tools.ts`, `e2e/date-tools.spec.ts`, `e2e/ui/axe.spec.ts`, `scripts/verify-html.mjs`, `scripts/verify-privacy.mjs`, `scripts/verify-lib.mjs`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented; each formula re-checked against its named source and the check noted in the test file.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements. Ask before shipping a tab whose formula disagrees with its source.
- **Suggested verification:** AC-2 to AC-10, AC-14, AC-15 and AC-21 via Vitest with the fixed vectors (run the date vectors under two `TZ` values); AC-1 via a one-page guard test like `tests/date-page.test.ts`; AC-11, AC-12, AC-22 via a Playwright spec like `e2e/date-tools.spec.ts`; AC-13 by copy review and a text search for gender terms; AC-16 via the network log and a storage check; AC-17 to AC-20 via `pnpm run verify:html`, `pnpm run verify:privacy` and the axe spec (add the route to PAGES).
