---
type: feature-spec
id: FEATURE-077
opportunity: OPP-093
status: implemented
delivery: complete
product_revision: 6
created: 2026-12-24
depends_on: FEATURE-074, FEATURE-075
---
# Clean shaded paper and trim correctly on the signature page

## 1. Feature overview

On `/resize-signature/` and `/resize-signature-to-10kb/`, trimming finds the strokes even when the paper is unevenly lit, and an optional switch makes the paper white.

## 2. Problem statement

With strong side shading the trim kept a wide shaded area and the paper stayed grey; observed on a generated test picture. [E: fact; low; ref:visitor test of the live page; 2026-12-24] One paper level is computed for the whole picture. [E: fact; high; repo:src/components/tool/trim.ts; 2026-12-24]

## 3. Business justification

Step 2 of OPP-089, which the owner approved with full shadow removal to follow. The same clean-up module serves FEATURE-075.

## 4. Target users and personas

- **Form applicant on a phone** — photographs a signature indoors, with a shadow across the paper.

## 5. User stories

- As an applicant, I want the crop to hug my signature and the paper to look white.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Ink detection judges each pixel against the paper around it, not one level for the whole picture. | [Approved] |
| FR-2 | A "Make paper white" switch, off by default, whitens the background and keeps the strokes dark. It appears on the two resize-signature pages only, not inside the signature maker. | [Approved] |
| FR-3 | With the switch on, the user can see before and after, and switch it off. | [Approved] |
| FR-4 | Clean-up uses the module created by FEATURE-075; extend it rather than write a second one. | [Approved] |
| FR-5 | The success message claims a crop to the ink only when a box was found from ink; otherwise it asks the user to set the box. | [Suggestion] |
| FR-6 | Page copy adds the switch beside the grey-paper text from FEATURE-074 and says what clean-up cannot fix. The `/photo-effects/` links and steps required by FEATURE-074 AC-1 to AC-3 stay. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file leaves the device; no third-party origin or new dependency. | `pnpm verify:privacy` passes; dependencies unchanged |
| NFR-2 | Existing quality gates hold on phone and desktop. | `pnpm test`, `verify:html`, `verify:html:strict` and the axe specs pass |

## 8. User journeys and expected UX

Choose picture, press Auto-trim, optionally switch on "Make paper white", compare, resize, download.

## 9. Technical considerations

**Constraints from the existing system:** `findInkBounds` is pure and unit tested. [E: fact; high; repo:src/components/tool/trim.ts; 2026-12-24]

**Suggested approach [Suggestion — implementer may choose otherwise]:** divide each pixel by a heavily blurred or block-wise background estimate, then threshold.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** dark strokes on paper whose brightness falls 25 to 40 percent left to right, trim margin set to None **When** Auto-trim runs **Then** each edge of the box is within 5 percent of the picture width or height of the strokes' true bounds |
| AC-2 | FR-1 | **Given** evenly lit and transparent test pictures that pass today **When** trimmed **Then** results are unchanged within 2 pixels |
| AC-3 | FR-2 | **Given** the shaded picture, with black, blue and faint (60 levels darker than the paper) strokes **When** the switch is on **Then** at least 99 percent of background pixels have luminance 245 or more, and each connected stroke in the input is still one connected stroke in the output |
| AC-4 | FR-2 | **Given** the switch off **When** the file is made **Then** pixels are processed as today |
| AC-5 | FR-3 | **Given** the switch on **When** the preview is shown **Then** both the original and cleaned picture can be viewed and the switch turned off |
| AC-6 | FR-4 | **Given** the built code **When** reviewed **Then** this page and the UPSC page import the same clean-up module |
| AC-7 | FR-5 | **Given** a blank picture **When** Auto-trim runs **Then** no success message appears |
| AC-8 | FR-6 | **Given** either built page **When** read **Then** it names the switch and still passes FEATURE-074 AC-1 to AC-3 |

## 11. Edge cases

- Blue or faint ink → must survive clean-up.
- Ruled or printed paper → lines may remain; say so.
- Hard shadow edge → may remain; the user can draw the box by hand.
- Already transparent PNG → unchanged.

## 12. Error and failure scenarios

- Clean-up fails or runs out of memory → keep the original picture and show a plain message.

## 13. Security and privacy considerations

- Local processing only. The tool cleans a signature; it never creates or copies one.

## 14. Out of scope

- Transparent PNG export, automatic rotation, AI models, the UPSC page itself.

## 15. Dependencies

- FEATURE-075 (creates the clean-up module) and FEATURE-074 (text on the same pages) are built first.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Search Console clicks and impressions for the changed pages | 28 days before release | none set; record | Search Console, 28 days after release |

## 17. Research references

- Originating opportunity: OPP-093 (step 2 of OPP-089)

## 18. Unresolved decisions

- Whether to switch whitening on automatically for grey pictures (not blocking; default off).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/components/tool/trim.ts`, `src/components/SignatureTool.tsx`, `src/lib/effects.ts`, FEATURE-074, FEATURE-075 and the module it adds
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** unit tests with generated shaded pictures for AC-1 to AC-3; Playwright for AC-4 and AC-5

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 0b8dbac, 910e1e3), not pushed | AC-1 to AC-8 | none | try the switch on real phone photos of signatures | tested with generated paper, shadows and ink |
