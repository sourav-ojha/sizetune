---
type: feature-spec
id: FEATURE-056
opportunity: OPP-083
status: ready
product_revision: 4
created: 2026-12-13
---
# LaTeX to image

## 1. Feature overview

Add a page that renders LaTeX maths to a downloadable PNG or SVG in the browser. [Approved]

## 2. Problem statement

Students and writers search for LaTeX to PNG; SizeTune has no maths renderer. [E: fact; medium; https://image.pi7.org/; 2026-12-13]

## 3. Business justification

Cheap niche page for the education audience; low score (48), narrow demand, kept small. Originating opportunity: OPP-083.

## 4. Target users and personas

- **Student or writer** — needs an equation as an image for slides or documents.

## 5. User stories

- As a student, I want to type LaTeX and download an image so that I can paste it into a document.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Text area for LaTeX with live preview. | [Approved] |
| FR-2 | Download as PNG and SVG. | [Approved] |
| FR-3 | Use a permissively licensed renderer (KaTeX or MathJax); licence confirmed before adding. | [Approved] |
| FR-4 | Renderer loads only on this page. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Client-side only. | No upload |
| NFR-2 | Renderer bundle not loaded on other pages. | Bundle check |

## 8. User journeys and expected UX

User types an expression, sees it render, picks format and scale, downloads.

## 9. Technical considerations

**Constraints from the existing system:** New tool; no existing maths code. [E: inference; low; repo:src/lib; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** KaTeX render to HTML then rasterise via canvas or foreignObject SVG; implementer may choose.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** `x^2` **When** typed **Then** a preview renders. |
| AC-2 | FR-2 | **Given** a rendered preview **When** Download PNG is pressed **Then** a PNG file downloads. |
| AC-3 | FR-4 | **Given** other pages **When** loaded **Then** the renderer script is not requested. |

## 11. Edge cases

- Invalid LaTeX: inline error, no crash.
- Very long expression: scroll or wrap.

## 12. Error and failure scenarios

- Render failure → message naming the problem.

## 13. Security and privacy considerations

Input is user text rendered locally; ensure the renderer's trust setting blocks `\\href`-style script URLs.

## 14. Out of scope

- Full LaTeX documents, packages, TikZ.

## 15. Dependencies

- None internal.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions on the page after 28 days | 0 | Unknown | Search Console |

## 17. Research references

- Originating opportunity: OPP-083
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] LaTeX to Image listed among most-used pi7 tools.

## 18. Unresolved decisions

- Choose KaTeX or MathJax after licence and size check.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/pages/text-to-handwriting.astro` as a page pattern, `src/pages/_seo.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 to AC-3 via unit and e2e; `CI=1 pnpm run verify`.
