---
type: feature-spec
id: FEATURE-074
opportunity: OPP-089
status: implemented
delivery: complete
product_revision: 6
created: 2026-12-24
---
# Signature clean-up, step 1: point signature visitors to the clean-up and drawing tools that already exist

## 1. Feature overview

The signature resizer pages tell people to retake a photo when the paper looks grey, and say SizeTune has no drawing pad. Both answers miss tools the site already has. This step adds clear, honest links and corrects the outdated answer. It changes page copy only. A real shadow-removal control is step 2 and needs its own spec.

## 2. Problem statement

A phone photo of a signature often has a grey or shadowed background. `/resize-signature/` offers only advice for taking a better photo. [E: fact; high; repo:src/pages/resize-signature.astro; 2026-12-24] `/photo-effects/` has a black-and-white effect with a cut-off slider that suits scans of signatures, and nothing on the signature page links to it. [E: fact; high; repo:src/pages/photo-effects.astro; 2026-12-24] The same page says SizeTune "does not provide a drawing pad", which is wrong since `/signature-maker/` shipped. [E: fact; high; repo:src/pages/signature-maker.astro; 2026-12-24] No direct user statement was found. [E: unknown; low; search:Hacker News signature transparent background; Reddit archive down]

## 3. Business justification

OPP-089, approved by the owner on 2026-12-24 with the recommendation to start with links. It helps visitors to an existing page finish a core signature job at very low cost. Several rivals offer signature clean-up. [E: fact; high; https://imageonline.io/resize-signature/; 2026-12-24] Demand volume is unknown.

## 4. Target users and personas

- **Form applicant on a phone** — has a photographed signature on grey-looking paper and a form that wants dark ink on white under a KB limit.
- **Applicant without a usable photo** — would rather draw or type a signature.

## 5. User stories

- As an applicant with a grey photo, I want to know which SizeTune tool can whiten it, so that I do not have to retake it or leave the site.
- As an applicant without a photo, I want a link to the signature maker, so that I can draw or type one.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | `/resize-signature/` and `/resize-signature-to-10kb/` each link to `/photo-effects/` where the page discusses grey, yellow or shadowed paper. | [Approved] |
| FR-2 | The text beside that link gives the steps: open the photo, choose "Black and white", move the cut-off slider until the paper is white and the strokes are whole, download, then return to the signature page to crop and set the KB limit. | [Approved] |
| FR-3 | The text states the limits: ink becomes pure black, one cut-off applies to the whole picture so an uneven shadow can stay as a dark patch, and some forms ask for blue ink or an unedited scan. | [Approved] |
| FR-4 | `/resize-signature/` no longer says there is no drawing pad. That answer links to `/signature-maker/` and says a form may require a signature made on paper. | [Approved] |
| FR-5 | `/resize-signature-to-10kb/` also links to `/signature-maker/`. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No new script, dependency, URL or tool behaviour. | The diff touches only the two page files and tests |
| NFR-2 | Existing page quality gates hold, including page similarity limits. | `pnpm verify:html` and `pnpm verify:html:strict` pass |
| NFR-3 | Link text makes sense on its own. | No "click here"; the link text names the tool |

## 8. User journeys and expected UX

1. A visitor reads the section on grey paper or the "faint or grey" question and finds the steps with a link.
2. They whiten the picture on `/photo-effects/`, download it, return and load it in the signature resizer.
3. A visitor asking about drawing a signature follows the link to `/signature-maker/`, which has its own resizer.

The links are plain links inside existing prose, in the current style. No banner, button or new section heading is needed. There are no loading or error states.

## 9. Technical considerations

**Constraints from the existing system:** `/photo-effects/` opens with no effect selected, so the copy must name the effect to choose. [E: fact; high; repo:src/components/EffectsTool.tsx; 2026-12-24] The cut-off is one global threshold. [E: fact; high; repo:src/lib/effects.ts; 2026-12-24] The page cannot save a transparent background, so no copy may promise that.

**Suggested approach [Suggestion — implementer may choose otherwise]:** edit the paragraph about grey or yellow paper and the questions "Can I draw my signature on screen?" and "The result looks faint or grey" in `resize-signature.astro`, with shorter, differently worded copy on the 10 KB page.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the built site **When** the main content of `/resize-signature/` and `/resize-signature-to-10kb/` is read **Then** each contains a link to `/photo-effects/` in text about grey or shadowed paper |
| AC-2 | FR-2 | **Given** either page **When** that text is read **Then** it names the "Black and white" effect and the cut-off slider and says to return to crop and set the size |
| AC-3 | FR-3 | **Given** either page **When** that text is read **Then** it says the ink turns black, uneven shadows may remain, and the form's rules should be checked |
| AC-4 | FR-4 | **Given** `/resize-signature/` **When** the built HTML is searched **Then** "does not provide a drawing pad" is absent and the drawing answer links to `/signature-maker/` |
| AC-5 | FR-5 | **Given** `/resize-signature-to-10kb/` **When** its main content is read **Then** it links to `/signature-maker/` |
| AC-6 | FR-2 | **Given** a test picture of dark strokes on evenly grey paper **When** the steps are followed on `/photo-effects/` **Then** the downloaded picture has white paper and black strokes, and it loads in the signature resizer |

## 11. Edge cases

- Coloured ink: the effect makes it black; the copy says so.
- Uneven shadow: part of the paper may turn black; the copy advises retaking the photo in that case.
- Visitors without JavaScript: the links are ordinary HTML and still work.

## 12. Error and failure scenarios

- A linked page is renamed or removed → the site's link checks or the new test must fail the build.
- The effect loses thin strokes → the copy tells the visitor to move the cut-off or retake the photo.

## 13. Security and privacy considerations

- No new data or trust boundary: only static copy and same-site links. Both linked tools already process pictures in the browser.

## 14. Out of scope

- Step 2 of OPP-089: a "clean up paper" control for uneven shadows, a strength setting, a before and after view, and transparent PNG export. It needs a separate spec and owner go-ahead.
- Preselecting an effect through the URL, or passing a picture between pages.
- Titles, headings and Hinglish wording, which belong to FEATURE-043.
- Changes to `/photo-effects/`, `/signature-maker/` or any component.

## 15. Dependencies

- `/photo-effects/` and `/signature-maker/`, both live.
- FEATURE-043 edits the same two signature pages. Build one after the other, not in parallel.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Signature pages with a working clean-up link | 0 of 2 | 2 of 2 | Built HTML test |
| Search clicks and impressions for the two pages | Record the last 28 days before release | No target set; volume is very low | Search Console, 28 days after release |

Link clicks are not measured, because the site has no analytics.

## 17. Research references

- Originating opportunity: OPP-089
- [E: fact; high; https://resizer.exammint.in/signature-resizer/; 2026-12-24] A rival offers clean-up inside its signature resizer.
- [E: fact; high; https://onlineresult.in/tools/signature-background-remover; 2026-12-24] A rival has a dedicated page with shadow removal and ink colour choices.

## 18. Unresolved decisions

- When to specify step 2 (not blocking).

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/pages/resize-signature.astro`, `src/pages/resize-signature-to-10kb.astro`, `src/pages/photo-effects.astro`, `src/components/EffectsTool.tsx`, `src/pages/signature-maker.astro`, `.product/features/FEATURE-043.md`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** a built-HTML test for AC-1 to AC-5; one browser test or recorded manual check for AC-6; then `pnpm test`, `pnpm verify:html`, `pnpm verify:html:strict` and `pnpm verify:privacy`.

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 7997b29, 0b8dbac, 910e1e3), not pushed | AC-1 to AC-6 | none | Search Console: record the 28 days before release, compare 28 days after | the cleaned picture is saved from photo effects and resized in the AC-6 browser test |
