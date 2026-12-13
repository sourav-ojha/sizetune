---
type: feature-spec
id: FEATURE-064
opportunity: OPP-025
status: draft
product_revision: 4
created: 2026-12-13
---
# Academic grade calculators (CGPA to percentage, SGPA to CGPA, marks percentage, attendance, GPA)

## 1. Feature overview

Add one calculator workbench with a handful of distinct tools, each showing its formula, the formula's official source and a worked example. [Approved] No page exists only to swap a university name. [Approved]

## 2. Problem statement

Students convert grades for forms and applications; autocomplete shows "cgpa to percentage vtu", "sgpa to cgpa calculator vtu" and "attendance percentage calculator for college students". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=cgpa+to+percentage; 2026-11-17] Formulas differ by source: one page gives (CGPA minus 0.75) times 10 as Amrita's formula, and a 9.5 multiplier appears only as a hypothetical example. [E: fact; low; https://onlineamrita.com/blog/cgpa-to-percentage-calculator/; 2026-11-17]

## 3. Business justification

Probably the same audience as the exam-form traffic (inference, no source) and an easy build; the SERP showed college pages and free-hosted clones, no clear giant. [E: inference; low; search:cgpa to percentage calculator; 2026-11-17] RPM is probably low and unbenchmarked. Risks: doorway pages if per university, and wrong formulas create trust and liability problems. Originating opportunity: OPP-025 (reopened and approved 2026-12-13).

## 4. Target users and personas

- **College student** — needs a percentage or CGPA on a form or application; unsure which formula the form accepts.

## 5. User stories

- As a student, I want to convert CGPA to a percentage using a stated, sourced formula so that I can fill a form with confidence.
- As a student, I want to see the formula and worked example so that I can check the answer.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One calculator shell on one page, with distinct tools for CGPA to percentage, SGPA to CGPA, marks percentage, attendance and GPA. | [Approved] |
| FR-2 | Each tool shows its formula, the official source of that formula (named, linked, with the date read) and a worked example. | [Approved] |
| FR-3 | No page exists only to swap a university, currency or other variant. | [Approved] |
| FR-4 | The page is listed in `src/data/tools.ts` and appears in the hub and sitemap. | [Approved] |
| FR-5 | All calculation runs in the browser; nothing typed is sent anywhere. | [Approved] |
| FR-6 | Inputs are validated (range, empty, non-numeric) with a clear message and no result shown on invalid input. | [Suggestion] |
| FR-7 | Results are rounded to a stated number of decimals and the rounding rule is shown. | [Suggestion] |
| FR-8 | Calculation lives in a pure module `src/lib/grades.ts`, as `datecalc.ts` does for dates. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No upload, no third-party request, nothing stored. | `verify-privacy` passes |
| NFR-2 | Accessible: labelled inputs, error text linked to its input, 44 px targets. | axe 0 violations |
| NFR-3 | Correct arithmetic. | Unit tests with the worked examples; float error does not alter the displayed rounded result |

## 8. User journeys and expected UX

Student opens the page, picks a tool tab, enters values, sees the result with the formula and source beside it. States: empty, invalid input (inline message), result. Pattern follows `DateTools`: several small calculators on one page.

## 9. Technical considerations

**Constraints from the existing system:**
- `DateTools` already hosts three calculators on one page, with pure logic in `src/lib/datecalc.ts`. [E: fact; high; repo:src/lib/datecalc.ts; 2026-12-13]
- The hub already has a `calculators` family labelled "Date and time calculators". [E: fact; high; repo:src/data/tools.ts; 2026-12-13]
- Tests cover pure logic (`tests/datecalc.test.ts`) and the page build (`tests/date-page.test.ts`). [E: fact; high; repo:tests/date-page.test.ts; 2026-12-13]
- The site privacy copy says nothing typed leaves the browser for calculators. [E: fact; medium; repo:src/pages/date-calculators.astro; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** `src/components/GradeTools.tsx` modelled on `DateTools`, `src/lib/grades.ts`, page `/grade-calculators/`; rename the `calculators` family label to cover both (a data change plus test update).

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-3 | **Given** the page **When** it loads **Then** it offers the five tools and no per-university page exists. |
| AC-2 | FR-2 | **Given** each tool **When** shown **Then** it displays a formula, a named source with link and date, and a worked example whose numbers equal the calculator output for the same input. |
| AC-3 | FR-1 | **Given** each approved formula **When** the unit test runs its worked example **Then** the output equals the stated result (cases to be filled after the formula decision). |
| AC-4 | FR-6 | **Given** a CGPA above the scale maximum, a negative value or empty field **When** the user calculates **Then** an inline error appears and no result is shown. |
| AC-5 | FR-7 | **Given** a result **When** shown **Then** it is rounded to the stated decimals and the rule is visible. |
| AC-6 | FR-4 | **Given** `src/data/tools.ts` **When** `tests/tools-data.test.ts` runs **Then** it passes and the sitemap lists the page once. |
| AC-7 | FR-5, NFR-1 | **Given** the built site **When** `verify-privacy` runs **Then** it passes. |

## 11. Edge cases

- Boundary values (0, scale maximum): accepted and calculated.
- More decimals than the rule rounds to: input accepted, output rounded.
- Attendance with zero classes held: error, no division by zero.
- Comma decimal separator: [Suggestion] accepted and normalised.

## 12. Error and failure scenarios

- Non-numeric input → inline message naming the field; no result.
- Result outside a sensible range (for example below 0 or above 100 percent) → shown as an error, not as a number.
- Source link later dies → the page keeps the source name and read date; fixed by a content edit.

## 13. Security and privacy considerations

No new data or trust boundary: values stay in the browser and are not stored. The main risk is wrong or ambiguous formulas: each result must say which formula and source it used, and the page must say that the user's own institution decides which conversion it accepts.

## 14. Out of scope

- Per-university, per-board or per-country pages.
- Finance calculators (OPP-026) and other calculators.
- Saving results, accounts, PDF reports.
- Any formula without an official source.

## 15. Dependencies

- OPP-005 platform, OPP-034 hub; an owner decision on scope and formulas (below).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions for the page after 28 days | 0 (page does not exist) | Unknown; set after launch | Search Console, per URL |
| Total site clicks | 10 clicks in 90 days (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-025
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=cgpa+to+percentage; 2026-11-17] demand is autocomplete only.
- [E: fact; low; https://onlineamrita.com/blog/cgpa-to-percentage-calculator/; 2026-11-17] formulas vary by source.
- [E: unknown; low; search:AdSense RPM utility tools; 2026-11-17] no RPM benchmark.

## 18. Unresolved decisions

- [BLOCKING] Which formula and official source for each of the five tools (for example the CGPA to percentage multiplier or offset, the SGPA to CGPA method, the GPA scale)? Sources disagree and the spec does not invent them; the owner must name the formulas or approve a rule such as "only the formula printed by the university or board that issues the grade".
- [BLOCKING] Which universities or boards are covered, given that no page may exist only to swap a name? Choose a selector inside one tool or a single generic formula per tool.
- Page slug and whether the `calculators` family label changes. [Suggestion] `/grade-calculators/`, label "Calculators".
- Rounding. [Suggestion] two decimals for percentages.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/DateTools.tsx`, `src/lib/datecalc.ts`, `src/pages/date-calculators.astro`, `src/data/tools.ts`, `tests/datecalc.test.ts`, `tests/date-page.test.ts`, `tests/tools-data.test.ts`, `tests/seo-build.test.ts`, `tests/content-spacing.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-3 to AC-5 unit tests on `grades.ts`; AC-1, AC-2 page tests; AC-6, AC-7 build tests; `CI=1 pnpm run verify`.
