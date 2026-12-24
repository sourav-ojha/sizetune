---
type: feature-spec
id: FEATURE-080
opportunity: OPP-096
status: implemented
delivery: complete
product_revision: 6
created: 2026-12-24
depends_on: FEATURE-078
---
# Next step after download and help for HEIC photos

## 1. Feature overview

After a result, show two related tools and a share control; when a HEIC file is refused, say how to get a JPEG.

## 2. Problem statement

Nothing follows a download and a HEIC refusal gives no way forward at the point of failure (the home FAQ does give iPhone steps). [E: fact; low; ref:visitor test of the live site; 2026-12-24] [E: fact; high; repo:src/components/tool/errors.ts; 2026-12-24]

## 3. Business justification

Cheap; may help return visits and sharing, which is unproven. [E: assumption; low; ref:judgement; 2026-12-24]

## 4. Target users and personas

- **Visitor with a finished file.**
- **iPhone owner with a HEIC file.**

## 5. User stories

- As a visitor, I want the next likely step offered.
- As an iPhone owner, I want to know what to do when my file is refused.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | After a result on the home, KB-size, signature, Instagram, YouTube and LinkedIn pages, a small block offers two related tools from the existing data. | [Approved] |
| FR-2 | A share button in that block uses the device share sheet where present, otherwise copies the page address. | [Approved] |
| FR-3 | Only the page address and title are shared, never the file, its name or settings. | [Approved] |
| FR-4 | On tools that use `tool/errors.ts`, a file detected as HEIC by its first bytes gets a message saying how to get a JPEG, reusing the home FAQ's iPhone steps; other unsupported types keep today's message. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No file leaves the device; no third-party origin or new dependency. | `pnpm verify:privacy` passes; dependencies unchanged |
| NFR-2 | Existing quality gates hold on phone and desktop. | `pnpm test`, `verify:html`, `verify:html:strict` and the axe specs pass |

## 8. User journeys and expected UX

Download, see "Next: ..." with two links and Share. Or: choose a HEIC file, read how to get a JPEG.

## 9. Technical considerations

**Constraints from the existing system:** file kinds are already told apart by their first bytes, including HEIC. [E: fact; high; repo:src/lib/avif.ts; 2026-12-24]

**Suggested approach [Suggestion — implementer may choose otherwise]:** add the block to the shared result panel.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** a result on each page listed in FR-1 **When** shown **Then** two links to other tools appear after the download control |
| AC-2 | FR-2 | **Given** no share sheet **When** Share is pressed **Then** the page address is copied and confirmed in text |
| AC-3 | FR-3 | **Given** a share sheet **When** Share is pressed **Then** it receives only title and canonical address |
| AC-4 | FR-4 | **Given** a HEIC file **When** chosen **Then** the message mentions JPEG and iPhone steps |

## 11. Edge cases

- Clipboard refused → show the address to copy by hand.
- Page with no related tools → show Share only.

## 12. Error and failure scenarios

- Share cancelled → nothing happens, no error.

## 13. Security and privacy considerations

- No data leaves the device except what the visitor shares.

## 14. Out of scope

- Decoding HEIC (OPP-002 stays deferred), social network buttons, the settings link (OPP-092), prompts before download.

## 15. Dependencies

- Build after FEATURE-078, which reorders the same panel.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Search Console clicks and impressions for the changed pages | 28 days before release | none set; record | Search Console, 28 days after release |

## 17. Research references

- Originating opportunity: OPP-096

## 18. Unresolved decisions

- None blocking.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 6
- **Read first:** `src/components/tool/ResultPanel.tsx`, `src/components/SocialTool.tsx`, `src/components/tool/errors.ts`, `src/lib/avif.ts`, `src/data/tools.ts`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** Playwright for AC-1 to AC-4; unit test for the message choice

## Delivery log

| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-25 | feat/improve-existing-pages-wt (commits 3153d56, 910e1e3), not pushed | AC-1 to AC-4 | none | none | copying uses a text selection because verify:privacy bars the clipboard API |
