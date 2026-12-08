---
type: feature-spec
id: FEATURE-052
opportunity: OPP-079
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-08
---
# YouTube thumbnail tool: add a 1280x720 preset beside the 3840x2160 recommendation

> Written for an implementation agent that must not need to invent product requirements.
> Requirements marked **[Approved]** come from the user-approved opportunity (approved in chat 2026-12-08: "Approve 79, defer 78"). Anything else is a **[Suggestion]**.

## 1. Feature overview

Add a second YouTube video-thumbnail preset, 1280 by 720 px (16:9), to the existing YouTube thumbnail resizer. It is labelled as a common size, not YouTube's recommendation, and the existing 3840x2160 preset stays the default. The 2 MB starting limit stays and is still described as SizeTune's own.

## 2. Problem statement

Ranking pages quote 1280x720 with a 640 px minimum and under 2 MB, while YouTube Help now recommends 3840x2160 with a 50 MB limit. People who search with the older numbers land on a tool whose only video preset is the larger size. [E: fact; medium; https://vidiq.com/youtube-thumbnail-resizer/; 2026-12-07] [E: fact; high; https://support.google.com/youtube/answer/72431; 2026-12-07]

## 3. Business justification

Objective: organic reach for the biggest non-brand cluster (`youtube thumbnail resizer`, 42 impressions at position 34 in 90 days). [E: fact; medium; user:SizeTune SEO Handoff.md (Search Console export, 2026-12-06); 2026-12-07] Expected value unknown; Search Console movement on the cluster is the test. Link: OPP-079 (score 62, confidence Low, effort S).

## 4. Target users and personas

- **YouTube creator** — resizes a thumbnail before upload; has seen 1280x720 in older guides and wants that exact size without being told it is wrong.

## 5. User stories

- As a creator, I want a 1280x720 option so that I can export the size I already know, with a small file.
- As a creator, I want the copy to say which size YouTube recommends so that I am not misled.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The YouTube preset list shall include a `Video thumbnail, common size` preset of 1280 x 720 px, `platform: 'youtube'`, listed after `yt-video-thumb`. | [Approved] |
| FR-2 | The preset note shall state that YouTube Help recommends 3840 x 2160 and that 1280 x 720 is a common older size, above the 640 px minimum; it shall not call 1280x720 the recommended or official size. | [Approved] |
| FR-3 | The preset shall keep the 2000 KB starting limit and its note shall say the limit is SizeTune's own, not a YouTube rule (YouTube Help gives 50 MB). | [Approved] |
| FR-4 | `yt-video-thumb` (3840x2160) shall remain the first and default YouTube preset. | [Suggestion] |
| FR-5 | The YouTube page copy ("What size is a YouTube thumbnail?", the 1280 by 720 FAQ and the at-a-glance list) shall mention the new preset consistently with FR-2. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No new third-party URL on the tool route; no new runtime dependency. | `tests/social-presets.test.ts` privacy test and `verify-privacy` pass |
| NFR-2 | Title of the page stays at most 60 characters. | `verify-html` passes |

## 8. User journeys and expected UX

Happy path: open `/youtube-thumbnail-resizer/`, the size list shows "Video thumbnail" (3840x2160, selected), "Video thumbnail, common size" (1280x720), Shorts, banner. Choosing the new one sets 1280x720 and 2000 KB and shows its note. Existing preset UI, states and errors are unchanged.

## 9. Technical considerations

**Constraints from the existing system:** presets live in `src/data/socialPresets.ts`; each needs an integer size, a `source` whose URL is a support.google.com page, a `checkedOn` ISO date and a note over 10 characters. [E: fact; high; repo:tests/social-presets.test.ts; 2026-12-08] A `maxKb` is only allowed for `youtube`. The module may not contain any `http(s)://` URL. The page cap of 5 social pages is unaffected.

**Suggested approach [Suggestion]:** add one object after `yt-video-thumb` with `id: 'yt-video-thumb-1280'`, `source: YT`, `checkedOn: '2026-12-08'`, `maxKb: 2000`; update the at-a-glance list and FAQ copy on the page; add a preset assertion to the tests.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the YouTube resizer **When** the size list is read **Then** a preset 1280 x 720 with platform youtube and 2000 KB exists, after the 3840x2160 one. |
| AC-2 | FR-2 | **Given** that preset **When** its note is read **Then** it names 3840 x 2160 as YouTube's recommendation, 640 px as the minimum, and contains no claim that 1280 x 720 is recommended or required. |
| AC-3 | FR-3 | **Given** that preset **When** it is selected **Then** the size box shows 2000 KB and the note says the limit is SizeTune's own. |
| AC-4 | FR-4 | **Given** the page loads **When** nothing is chosen **Then** 3840 x 2160 is selected. |
| AC-5 | FR-5, NFR-1/2 | **Given** the change **When** `CI=1 pnpm run verify` runs **Then** unit, e2e and the HTML and privacy gates pass. |

## 11. Edge cases

- Source image smaller than 1280x720: existing upscale/size handling applies unchanged.
- Preset ids stay unique (existing test).

## 12. Error and failure scenarios

- No new failure paths; existing resize and compress errors apply.

## 13. Security and privacy considerations

No new data or trust boundary. The image is processed in the browser as before.

## 14. Out of scope

- Changing the 3840x2160 default, the Shorts or banner presets.
- Per-exam or other platform presets; OPP-078 (deferred).
- Adding GIF support.

## 15. Dependencies

- OPP-016 and OPP-047 (existing social preset work, implemented).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and position for `youtube thumbnail resizer` cluster | 42 impr., position 34 (90 days to 2026-12-04) | Position improves; no numeric target (evidence is thin) | Search Console re-run after deploy |

## 17. Research references

- Originating opportunity: OPP-079
- [E: fact; high; https://support.google.com/youtube/answer/72431; 2026-12-07] 3840x2160 recommended, 640 px minimum, 50 MB.
- [E: fact; medium; https://vidiq.com/youtube-thumbnail-resizer/; 2026-12-07] Competitor quotes 1280x720.
- [E: fact; high; https://buffer.com/free-tools/image-resizer/youtube; 2026-12-07] Buffer offers 1280x720 only, 5 free images.

## 18. Unresolved decisions

- None. (Wording of the preset label is the implementer's choice within FR-2.)

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/data/socialPresets.ts`, `tests/social-presets.test.ts`, `src/pages/youtube-thumbnail-resizer.astro`, `e2e/social.spec.ts`
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1..4 as unit assertions in `tests/social-presets.test.ts`; AC-3/4 in `e2e/social.spec.ts`; AC-5 via `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-08 | feat/feature-052-youtube-thumbnail-tool-add-a-1280x720-pr | AC-1 to AC-5 (preset `yt-video-thumb-1280`, note, page copy, unit and e2e tests) | none | Search Console re-run after deploy (success metric) | unit 1139 pass, e2e pass, verify pass; CI cross-browser jobs hit runner browser-install and dpkg-lock failures and passed on re-run (no code change) |
