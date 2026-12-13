---
type: feature-spec
id: FEATURE-057
opportunity: OPP-084
status: ready
product_revision: 4
created: 2026-12-13
---
# Image adjust and fun filters: contrast, brightness, motion blur, deep fry

## 1. Feature overview

Extend the photo-effects workbench with contrast, brightness, motion blur and deep fry, each also exposed as a landing page. [Approved] Beautify is excluded (OPP-057).

## 2. Problem statement

No SizeTune page for contrast, brightness, motion blur or deep fry; photo effects (OPP-043) cover only black and white, pixel art and borders. [E: fact; medium; https://image.pi7.org/; 2026-12-13]

## 3. Business justification

More entry pages from the existing canvas pipeline; low score (61), unclear demand. Originating opportunity: OPP-084.

## 4. Target users and personas

- **Casual editor** — wants a quick tweak without installing an app.

## 5. User stories

- As an editor, I want to adjust contrast or add an effect so that my picture looks right.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Add contrast and brightness sliders and motion blur and deep fry effects to `EffectsTool`. | [Approved] |
| FR-2 | One landing page per effect with at least 300 words of unique copy; at least 300 words of unique, size-specific copy (a real use case, a measured result at that size, an FAQ), its own title, description, H1 and canonical, JSON-LD via `webApplicationLd`, and links to its neighbouring sizes. | [Approved] |
| FR-3 | Preview before download. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Client-side only. | No upload |
| NFR-2 | Responsive preview for large images. | No main-thread freeze over 100 ms on a 12 MP image (suggested) |

## 8. User journeys and expected UX

User opens an effect page, uploads, moves a slider, sees preview, downloads.

## 9. Technical considerations

**Constraints from the existing system:** `src/lib/effects.ts` and `EffectsTool.tsx` hold current effects. [E: fact; high; repo:src/lib/effects.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Add pure pixel functions in `effects.ts` with unit tests; pages data-driven.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a test image **When** contrast is raised **Then** the pixel result matches the expected function output. |
| AC-2 | FR-2 | **Given** each page **When** tested **Then** unique title and 300 or more words. |

## 11. Edge cases

- Transparent PNG: alpha preserved.
- Max slider values: clamped.

## 12. Error and failure scenarios

- Decode failure → existing error.

## 13. Security and privacy considerations

No new data or trust boundary.

## 14. Out of scope

- Beautify and face retouching (OPP-057), AI effects.

## 15. Dependencies

- OPP-043.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions per page after 28 days | 0 | Unknown | Search Console |

## 17. Research references

- Originating opportunity: OPP-084
- [E: fact; medium; https://image.pi7.org/; 2026-12-13] pi7 effect pages.

## 18. Unresolved decisions

None.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/lib/effects.ts`, `src/components/EffectsTool.tsx`, `tests/effects.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1 unit tests; AC-2 build check; `CI=1 pnpm run verify`.
