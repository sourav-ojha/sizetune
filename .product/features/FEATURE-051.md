---
type: feature-spec
id: FEATURE-051
opportunity: OPP-059
status: ready
product_revision: 3
created: 2026-11-29
---
# Maths and education calculators workbench (percentage, fraction, average, standard deviation, quadratic, ratio)

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity. Anything else is a **[Suggestion]**
> or goes under "Unresolved decisions".

## 1. Feature overview

One "maths calculators" page with mode tabs holds six calculators: percentage (including marks and attendance forms), fraction, average, standard deviation, quadratic equation and ratio. Every mode shows its working step by step, with the user's numbers, because "with steps" is in the searches that motivate it. Everything is calculated in the browser from what the user types. Grade-scale tools (CGPA, SGPA, GPA, university conversions) are not part of this page.

## 2. Problem statement

Students search for these calculators with specific shapes: Google autocomplete returns "percentage calculator of marks of 6 subjects", "standard deviation calculator with steps", "quadratic equation solver with steps" and "fraction calculator simplify". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=percentage+calculator+of+marks+of+6+subjects; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=standard+deviation+calculator+with+steps; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=quadratic+equation+solver+with+steps; 2026-11-29] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fraction+calculator+simplify; 2026-11-29] No search volume, SERP strength or user statement was gathered, so the size of the need is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: add a distinct workbench in line with the owner's breadth strategy for ad-supported tools (PRODUCT.md revision 3, approved 2026-11-17). Omni lists 687 maths calculators and its popular list is led by percentage, p-value, confidence interval and log, so the field is crowded. [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29] Competitive context: Calculator.net, Omni and Symbolab-style sites (assumption); step-by-step output is the only differentiator seen. [E: assumption; low; search:autocomplete; 2026-11-29] Owner approved on 2026-11-29 (user: "Approve both", reply to the decision sheet). The opportunity is Low confidence, tier Needs evidence, effort M; approval does not upgrade the evidence. Originating opportunity: OPP-059 (score 61). Expected value is unknown; Search Console data after launch is the test. One distinct workbench; no per-formula or per-variant pages (scaled-content and doorway gate: several modes must not become many near-identical pages). [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29]

## 4. Target users and personas

- **School or college student** — checks homework or exam working. Goal: the answer and the steps to copy into a notebook. Frustration: answers with no working, or sites that hide steps. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Student or parent working out marks** — wants a percentage over several subjects, or attendance as a percentage. [E: assumption; low; search:autocomplete; 2026-11-29]
- **Adult with an everyday sum** — percentages, ratios and averages for work or recipes.

## 5. User stories

- As a student, I want to enter a part and a whole so that I see the percentage and the working.
- As a student, I want to enter marks for several subjects so that I see my total percentage.
- As a student, I want to add, subtract, multiply or divide two fractions so that I see the simplified result and each step.
- As a student, I want to enter a list of numbers so that I see mean, median, mode and range, with the working.
- As a student, I want to enter a list of numbers so that I see standard deviation (population and sample) with the variance steps.
- As a student, I want to enter a, b and c so that I see the roots, including complex ones, with the discriminant steps.
- As a user, I want to simplify a ratio, solve a missing term in a proportion, or split a total in a ratio so that I see each step.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page with mode tabs holds the percentage, fraction, average, standard deviation, quadratic and ratio calculators. | [Approved] |
| FR-2 | The page is one distinct workbench: no per-formula, per-keyword or per-variant pages. | [Approved] |
| FR-3 | Every mode shows its working step by step, with the user's numbers substituted. | [Approved] |
| FR-4 | Everything runs client-side; nothing typed is sent anywhere. | [Approved] |
| FR-5 | CGPA, SGPA, GPA and grade-scale conversions are not part of this page; deferred OPP-025 stays deferred. | [Approved] |
| FR-6 | Calculations are covered by accuracy tests with fixed input and expected-output vectors. | [Approved] |
| FR-7 | The page has its own guide and FAQ text and passes the near-duplicate, privacy and CSP gates. | [Approved] |
| FR-8 | Percentage mode: show "X% of Y", "X is what percent of Y", and percentage increase or decrease from one value to another. | [Suggestion] |
| FR-9 | Percentage mode also offers a marks form (obtained and maximum marks for several subjects, total percentage) and an attendance form (classes attended of classes held, as a percentage), as plain part-over-whole arithmetic with no grade scale. See section 18: this overlaps deferred OPP-025. | [Suggestion] |
| FR-10 | Fraction mode: add, subtract, multiply and divide two fractions, simplify one fraction, and convert a result to a mixed number and a decimal. | [Suggestion] |
| FR-11 | Average mode: from a list of numbers show count, sum, mean, median, mode (or "no mode"), minimum, maximum and range. | [Suggestion] |
| FR-12 | Standard deviation mode: from a list of numbers show mean, population variance and standard deviation, and sample variance and standard deviation, with the squared-deviation steps. | [Suggestion] |
| FR-13 | Quadratic mode: from a, b and c show the discriminant and the roots, including complex roots as a ± bi and a repeated root, with steps. | [Suggestion] |
| FR-14 | Ratio mode: simplify a ratio of two or three terms, solve a missing term in a proportion (a : b = c : x), and split a total in a given ratio. | [Suggestion] |
| FR-15 | Division by zero and other undefined cases show a plain message, not NaN, Infinity or a wrong number. | [Suggestion] |
| FR-16 | Large numbers are never silently rounded: integer fraction input is exact (arbitrary precision) or refused with a message beyond a stated limit; decimal results are rounded for display only. | [Suggestion] |
| FR-17 | The selected mode is reflected in the URL hash or kept in state without creating separate pages; each mode keeps its own inputs while the page is open. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression of first-load size on existing pages; calculator code loads only on its page. | `pnpm run verify:html` size budget unchanged for existing routes. |
| NFR-2 | No third-party origins (no maths library from a CDN); nothing typed leaves the device; no storage of values. | `pnpm run verify:privacy` passes; Playwright network log shows no request after load carrying input. |
| NFR-3 | Strict tool-route CSP holds. | `verify:privacy` P2 and `verify:html` CSP checks pass; no `unsafe-*`; no `eval` or `new Function` for parsing expressions. |
| NFR-4 | Near-duplicate gate passes against all existing pages, including the date workbench and the other calculator workbenches. | `verify:html` reports no same-type page pair above Jaccard 0.35 for the new route. |
| NFR-5 | Accessible, keyboard-operable tabs, fields and step lists with live-region results. | Axe specs pass on desktop and mobile; tabs reachable and operable by keyboard; steps are a semantic ordered list. |
| NFR-6 | Results update as the user types, with no button press, and equal the fixed vectors to the stated precision. | Vectors in AC-2 to AC-8 pass; result updates within one input event. |
| NFR-7 | A list of up to 1,000 numbers is handled without a visible delay. | A 1,000-number mean and standard deviation compute and render in under 100 ms in the unit test. |

## 8. User journeys and expected UX

Pattern: the same shape as the date workbench: `src/pages/date-calculators.astro` mounts one Preact island (`DateTools.tsx`) holding several calculators, with a Hero, a `noscript` notice, then prose guide and FAQ, then `RelatedTools`. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] Fields, labels, hints and errors reuse `src/components/tool/ui` classes and the `Field` pattern. [E: fact; high; repo:src/components/DateTools.tsx; 2026-11-29]

Happy path: open the page → the first mode (percentage) is visible with an empty state and a one-line formula → the user types numbers → the answer and an ordered "Steps" list update live in a `role="status"` region → the user switches mode; each mode keeps its own inputs while the page is open.

Mode details: percentage has a small selector for its forms (of, what percent, change, marks, attendance); average and standard deviation take a list separated by commas, spaces or new lines; the marks form has rows for subject marks with add and remove row; fraction takes two fractions and an operator; quadratic takes a, b, c; ratio has a selector for simplify, find missing term, and split.

States: empty (formula and hint shown, no result), invalid (message beside the field, no result), valid (answer plus steps). No loading state: calculation is synchronous.

Wording: neutral and plain, steps written in short sentences ("Square each difference from the mean"). The guide explains each method in words, and notes that the page does no grade or CGPA conversion. [E: assumption; low; search:none run; 2026-11-29]

## 9. Technical considerations

**Constraints from the existing system:** Astro static pages with Preact islands; one island per workbench. [E: fact; high; repo:src/pages/date-calculators.astro; 2026-11-29] Calculation logic lives in a pure module under `src/lib/` (for example `datecalc.ts`, `textcalc.ts`) with Vitest tests under `tests/`. [E: fact; high; repo:src/lib/datecalc.ts; 2026-11-29] A one-page guard test exists for the date workbench. [E: fact; high; repo:tests/date-page.test.ts; 2026-11-29] Registry entries for navigation and related tools are in `src/data/tools.ts`, where calculators use family `calculators`. [E: fact; high; repo:src/data/tools.ts; 2026-11-29] Tool-route CSP and no-third-party rules are enforced by `verify-privacy` and `verify-lib`; `verify-html` enforces near-duplicate (Jaccard 0.35), word floors (tool pages: 80 words in development, 300 unique words at launch) and a visible FAQ heading; FAQPage JSON-LD is banned. [E: fact; high; repo:scripts/verify-html.mjs; 2026-11-29] Step-by-step text adds many repeated words across modes, so the guide text for each mode must be distinct to keep Jaccard under 0.35 (NFR-4). [E: inference; medium; repo:scripts/verify-html.mjs; 2026-11-29] No new dependency is needed. [E: inference; medium; ref:formulas below; 2026-11-29]

Formulas (standard school mathematics; shown on the page):
- Percentage: X% of Y = X × Y / 100; part as percent of whole = part / whole × 100; change % = (new − old) / old × 100; marks % = sum(obtained) / sum(maximum) × 100; attendance % = attended / held × 100.
- Fractions: a/b + c/d = (ad + cb) / bd; a/b − c/d = (ad − cb) / bd; a/b × c/d = ac / bd; a/b ÷ c/d = ad / bc; simplify by dividing numerator and denominator by their greatest common divisor; mixed number = whole part and remainder.
- Average: mean = sum / n; median = middle value (mean of the two middle values when n is even); mode = most frequent value(s).
- Standard deviation: population variance = sum((x − mean)²) / n; sample variance = sum((x − mean)²) / (n − 1); standard deviation = square root of variance.
- Quadratic ax² + bx + c = 0 (a ≠ 0): D = b² − 4ac; roots = (−b ± √D) / 2a; if D < 0 roots are −b/2a ± (√−D / 2a)i.
- Ratio: simplify by the greatest common divisor; proportion a : b = c : x gives x = b × c / a; splitting a total T in ratio p : q gives T × p / (p + q) and T × q / (p + q).

**Suggested approach [Suggestion — implementer may choose otherwise]:** A pure `src/lib/mathcalc.ts` with one function per mode returning a result object with an `answer` and a `steps` array (strings or small structures) or `null` or an error code on invalid input; formatting at the edge. One `MathTools.tsx` island with six sections; route such as `/maths-calculators/`; add the route to the axe PAGES list, `src/data/tools.ts` and a one-page guard test. Use `BigInt` for integer fraction arithmetic and gcd so results are exact. For the quadratic, avoid catastrophic cancellation: compute `q = −(b + sign(b)·√D) / 2`, then roots `q / a` and `c / q`, with `sign(0)` treated as 1; a root of exactly 0 when `c = 0`. Round only for display (for example up to 10 significant digits, trimming trailing zeros), never between steps; to hide float noise such as 0.30000000000000004, display with 10 significant digits, and compute sums with a compensated method or on scaled decimals if tests show drift. No expression parser or `eval`.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-2 | **Given** the built site **When** pages are listed **Then** exactly one page mounts the maths workbench, it holds six modes (percentage, fraction, average, standard deviation, quadratic, ratio), and no page exists per formula or keyword. |
| AC-2 | FR-8, FR-9, FR-6 | **Given** X = 20 and Y = 150 **When** "X% of Y" runs **Then** the answer is 30; **and Given** part 30 and whole 150 **Then** the answer is 20%; **and Given** old 80 and new 100 **Then** the change is +25%; **and Given** old 100 and new 80 **Then** the change is −20%; **and Given** marks 78, 85, 92, 67, 74, 88, each out of 100 **Then** total 484 of 600 gives 80.67%; **and Given** marks 45 of 50 and 38 of 40 **Then** 83 of 90 gives 92.22%; **and Given** attended 45 of 60 classes **Then** attendance is 75.00%. |
| AC-3 | FR-10, FR-6 | **Given** 3/4 + 5/6 **When** the fraction mode calculates **Then** the result is 19/12, shown as the mixed number 1 7/12 and the decimal 1.583333 (to six places); **and Given** 1/2 − 3/4 **Then** −1/4; **and Given** 2/3 × 9/10 **Then** 3/5; **and Given** 1/2 ÷ 3/4 **Then** 2/3; **and Given** simplify 18/24 **Then** 3/4 with the greatest common divisor 6 in the steps. |
| AC-4 | FR-11, FR-6 | **Given** the list 4, 8, 15, 16, 23, 42 **When** the average mode calculates **Then** count 6, sum 108, mean 18, median 15.5, no mode, minimum 4, maximum 42 and range 38; **and Given** the list 3, 5, 5, 7, 7, 9 **Then** the mode is 5 and 7 (both listed), median 6 and mean 6. |
| AC-5 | FR-12, FR-6 | **Given** the list 2, 4, 4, 4, 5, 5, 7, 9 **When** the standard deviation mode calculates **Then** mean 5, sum of squared deviations 32, population variance 4, population standard deviation 2, sample variance 4.571429 (32/7) and sample standard deviation 2.138090 (both to six places). |
| AC-6 | FR-13, FR-6 | **Given** a=1, b=−5, c=6 **When** the quadratic mode calculates **Then** D = 1 and roots 3 and 2; **and Given** a=1, b=2, c=1 **Then** D = 0 and one repeated root −1; **and Given** a=1, b=2, c=5 **Then** D = −16 and roots −1 + 2i and −1 − 2i; **and Given** a=2, b=−4, c=−6 **Then** D = 64 and roots 3 and −1. |
| AC-7 | FR-14, FR-6 | **Given** the ratio 12 : 18 **When** simplify runs **Then** 2 : 3; **and Given** 2 : 3 = 10 : x **Then** x = 15; **and Given** a total of 100 in the ratio 2 : 3 **Then** 40 and 60; **and Given** a total of 10 in the ratio 1 : 3 **Then** 2.5 and 7.5; **and Given** the three-term ratio 6 : 9 : 15 **Then** 2 : 3 : 5. |
| AC-8 | FR-3 | **Given** a valid input in any mode **When** the result shows **Then** an ordered list of steps is shown that uses the user's numbers (for the quadratic: the discriminant line and the root lines; for standard deviation: each squared deviation; for fractions: the common denominator and the gcd) and ends at the same answer as the result. |
| AC-9 | FR-15 | **Given** a fraction with denominator 0, a division by a fraction equal to 0 (1/2 ÷ 0/5), percent change with old = 0, "part of whole" with whole = 0, attendance with 0 classes held, a proportion 0 : 5 = 10 : x, a ratio total with p + q = 0, or sample standard deviation of a single number **When** the mode calculates **Then** a plain message names the problem (for example "The denominator cannot be 0") and no NaN, Infinity or stale result is shown. |
| AC-10 | FR-13, FR-15 | **Given** a=0, b=2, c=4 **When** the quadratic mode calculates **Then** a message says this is not a quadratic because a is 0 (the linear solution x = −2 may be offered as a note, per section 18) and no division-by-zero result appears. |
| AC-11 | FR-16 | **Given** a=1, b=−100000000, c=1 **When** the quadratic mode calculates **Then** the roots shown are 100000000 and 0.00000001 (1e-8) to six significant digits, not the cancelled value from the naive formula (about 7.45e-9). |
| AC-12 | FR-16 | **Given** the fraction 9007199254740993/3 (a numerator above 2^53) **When** simplify runs **Then** the exact result 3002399751580331 is shown, or a message states the limit; a rounded value such as 3002399751580330.67 or 3002399751580331 computed from a rounded input is never shown. |
| AC-13 | FR-16 | **Given** the list 0.1, 0.2 **When** the average mode calculates **Then** the mean is shown as 0.15, and **Given** 0.1, 0.2, 0.3 **Then** it is 0.2; no trailing float noise (such as 0.15000000000000002) appears. |
| AC-14 | FR-15, FR-16 | **Given** empty input, a non-numeric token (for example "4, x, 9"), a negative number of classes, marks obtained above the maximum, or more than 1,000 numbers **When** the mode calculates **Then** a message appears beside the field naming the problem and no result is shown (marks above maximum: see section 11). |
| AC-15 | FR-5 | **Given** the finished page **When** its UI and copy are reviewed and searched for "CGPA", "SGPA", "GPA", "grade point" and university names **Then** no such input, result or conversion exists, and the guide states that grade conversions are not offered. |
| AC-16 | FR-6 | **Given** the unit test suite **When** run **Then** a test file holds the AC-2 to AC-13 vectors and the invalid-input cases, and all pass. |
| AC-17 | FR-4, NFR-2 | **Given** a session of typing in all six modes **When** network requests are logged and storage is inspected **Then** no request is made after load, no third-party origin is contacted, and nothing is written to cookies, local storage or session storage. |
| AC-18 | FR-7, NFR-4 | **Given** the build **When** `verify:html` runs **Then** the route has its own guide and FAQ text and no near-duplicate pair above 0.35 is reported. |
| AC-19 | NFR-3 | **Given** the build and the source **When** `verify:privacy` runs and the source is searched for `eval(` and `new Function` **Then** it passes with the exact tool-route CSP values and no such call exists. |
| AC-20 | NFR-5 | **Given** the page **When** axe runs on desktop and mobile and the page is used by keyboard only **Then** no violations are reported, every mode is operable, and steps are an ordered list. |
| AC-21 | NFR-1 | **Given** the build **When** `verify:html` runs **Then** the size budget of existing pages is unchanged. |
| AC-22 | NFR-6 | **Given** a valid input **When** the user edits any field **Then** the answer and steps update without pressing a button, and displayed values equal the vectors above. |
| AC-23 | NFR-7 | **Given** a list of 1,000 numbers **When** the average and standard deviation modes calculate in the unit test **Then** each finishes in under 100 ms and the mean of 1 to 1000 is 500.5 and the population standard deviation is 288.674990 (to six places). |
| AC-24 | FR-17 | **Given** the user switches modes **When** the page stays open **Then** no new page loads and each mode keeps the values entered in it. |

## 11. Edge cases

- Percentage "change" with old = 0 → undefined; message. Change to or from a negative number → shown with sign and a note that the percentage is relative to the absolute old value, or refused; implementer picks one and tests it (section 18).
- Marks obtained above the maximum (for example 105 of 100) → invalid message beside that row by default (extra credit is possible, so the owner may allow it; section 18). Maximum of 0 → invalid. Blank subject rows are ignored; at least one complete row is needed. Attendance attended above held → invalid.
- Fractions: negative numerators allowed; a negative denominator is normalised to the numerator; a result of 0 is shown as 0, not 0/5; an integer result such as 6/3 is shown as 2; mixed-number input is not required (accept a/b only unless the owner asks).
- Fraction operands that are decimals (0.5/3) → invalid message, since fractions take whole numbers.
- Average: one number → mean equals that number, median equals it, mode "no mode"; all numbers equal → mode is that number; ties for the mode list every tied value; an empty list or a list with a stray separator ("4,,9") → trailing or double separators are ignored, a non-number is an error naming the bad token.
- Standard deviation: one number → population standard deviation 0 and sample standard deviation undefined (message); identical numbers → 0.
- Quadratic: b = 0 (for example x² − 9 = 0 → 3 and −3), c = 0 (x² − 4x = 0 → 0 and 4), negative a, decimal coefficients (floating results shown to 10 significant digits), and very large or very small coefficients (AC-11). Roots of −0 are shown as 0.
- Ratio: terms must be non-negative and not all 0; decimals allowed in ratios (1.5 : 2.5 → 3 : 5 by scaling, within 6 decimal places, otherwise shown as given); a total split with decimals shows two or more decimals as needed.
- Pasted text with commas as thousands separators ("1,200") → ambiguous with list commas; use the rule in section 18, never guess silently.
- Very large or very small numbers → no exponent notation up to a stated limit; beyond it a message or exponent form, chosen once and tested.

## 12. Error and failure scenarios

- Invalid input → message beside the field (AC-9, AC-14); other modes keep working.
- JavaScript disabled → the `noscript` notice tells the user the calculators need JavaScript, and the guide text remains readable.
- Arithmetic yielding NaN or Infinity → treated as invalid input; never displayed.
- Exceeding the exact-integer limit (if BigInt is not used) → message naming the limit (AC-12); no rounded answer.
- Floating-point noise → results rounded once for display only; steps show the same rounded values as the answer (for example the mean in a standard-deviation step list is the same as the answer line).
- A step list that disagrees with its answer is a defect; AC-8 requires them to end at the same value.

## 13. Security and privacy considerations

No new data or trust boundary: values are typed by the user, calculated in the browser and kept in page state only. Nothing is sent, stored or logged; no cookies, local storage or analytics events carry the values. Marks and attendance figures are personal but are never transmitted (AC-17). Abuse cases: very long lists or very large numbers could freeze the tab, so inputs are capped (1,000 numbers; digit limit on fraction input) with a message. No expression evaluation, so there is no code-injection surface (AC-19). The page says results are for learning and checking work and that exam answers should be checked against the course method; it is not an academic-integrity or grading authority. Privacy claims on the page rest on the no-request test in AC-17.

## 14. Out of scope

- CGPA, SGPA, GPA, percentage-to-grade or CGPA-to-percentage conversions and any university-specific formula (deferred OPP-025; reopening it is a separate owner decision).
- Separate pages for each calculator, formula, subject, exam or class level.
- A general expression or equation solver, graphing, calculus, matrices, statistics beyond mean, median, mode, range, variance and standard deviation (no p-value, confidence interval, regression or log calculators, although Omni's popular list leads with them).
- Equations beyond the quadratic (cubic, systems), and symbolic algebra.
- Handwriting, photo or camera input; saved histories, accounts, sharing links, exports.
- Per-subject weighting, grade boundaries, "marks needed in the final exam", or target-attendance planning, unless separately approved.

## 15. Dependencies

- None for the opportunity (OPP-059 lists none). [E: fact; high; repo:.product/opportunities.md; 2026-11-29]
- Reuses the shared UI classes and the page pattern of the date workbench (FEATURE-016).
- Deferred OPP-025 is the home for any later grade, CGPA or GPA work; it does not block this feature.
- OPP-005 platform note applies once another tool page is committed; check it before adding navigation or shared layout.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Page indexed and receiving impressions | none (new page) | none set until a baseline exists | Search Console |
| Fixed-vector accuracy tests passing | not applicable | 100% of vectors in AC-2 to AC-13 and the invalid-input cases | unit tests |
| Requests carrying typed values | not applicable | zero | Playwright network log (AC-17) |
| Steps shown for a valid input in every mode | not applicable | 6 of 6 modes | AC-8 test |

No traffic target is set because demand is unmeasured. [E: unknown; low; search:no Search Console data for this tool; 2026-11-29]

## 17. Research references

- Originating opportunity: OPP-059
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=percentage+calculator+of+marks+of+6+subjects; 2026-11-29] Marks percentage query exists; this is why a marks form is suggested, and it is the overlap with OPP-025.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=standard+deviation+calculator+with+steps; 2026-11-29] "With steps" query for standard deviation (supports FR-3).
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=quadratic+equation+solver+with+steps; 2026-11-29] "With steps" query for the quadratic (supports FR-3).
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=fraction+calculator+simplify; 2026-11-29] Fraction simplify query exists.
- [E: fact; medium; https://www.omnicalculator.com/; 2026-11-29] Omni lists 687 maths calculators; crowded field.
- [E: inference; medium; https://developers.google.com/search/docs/essentials/spam-policies; 2026-11-29] Doorway and scaled-content policy basis for the one-workbench gate.
- [E: fact; low; https://onlineamrita.com/blog/cgpa-to-percentage-calculator/; 2026-11-17] CGPA conversion formulas differ by source (from OPP-025); one reason grade conversions stay out of this page.

## 18. Unresolved decisions

- None blocking.
- Marks and attendance percentage versus deferred OPP-025 (not blocking; owner confirms). The opportunity text says these forms "would be folded in only if OPP-025 is reopened", yet its own evidence includes the query "percentage calculator of marks of 6 subjects", and "Approve both" did not reopen OPP-025. This spec reads the safe middle: the percentage mode may include plain part-over-whole marks and attendance forms (FR-9, marked [Suggestion]), and nothing from OPP-025's grade-scale scope (CGPA, SGPA, GPA, university formulas; FR-5, AC-15). If the owner wants OPP-025 kept fully separate, drop FR-9 and AC-2's last two marks and attendance vectors; the rest is unaffected.
- Marks above the maximum (for example 105 of 100): refuse (default) or allow (not blocking).
- Percent change when the old value is negative: show relative to the absolute old value with a note, or refuse (not blocking; implementer picks and tests).
- Linear case in the quadratic mode (a = 0): message only (default) or also show the linear solution (not blocking).
- Fraction input: whole numbers only (default) or also mixed numbers and decimals (not blocking).
- Number-list separators and thousands commas: accept commas, spaces and new lines and treat commas as list separators, so "1,200" is two numbers (default, with a hint), or detect thousands grouping (not blocking).
- Whether to add an Indian digit grouping option for large results (not blocking; default plain grouping off).
- Whether to measure usage per mode, without sending any entered value (not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 3
- **Read first:** `src/pages/date-calculators.astro`, `src/components/DateTools.tsx`, `src/components/tool/ui`, `src/lib/datecalc.ts`, `tests/datecalc.test.ts`, `tests/date-page.test.ts`, `src/data/tools.ts`, `e2e/date-tools.spec.ts`, `e2e/ui/axe.spec.ts`, `scripts/verify-html.mjs`, `scripts/verify-privacy.mjs`, `scripts/verify-lib.mjs`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work (no CGPA or GPA features); no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2 to AC-7, AC-9 to AC-14, AC-16 and AC-23 via Vitest with the fixed vectors; AC-1 via a one-page guard test like `tests/date-page.test.ts`; AC-8, AC-22 and AC-24 via a Playwright spec like `e2e/date-tools.spec.ts`; AC-15 by copy review and a text search; AC-17 via the network log and a storage check; AC-18 to AC-21 via `pnpm run verify:html`, `pnpm run verify:privacy`, a source search for `eval(` and the axe spec (add the route to PAGES).
