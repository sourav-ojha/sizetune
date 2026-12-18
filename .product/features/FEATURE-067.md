---
type: feature-spec
id: FEATURE-067
opportunity: OPP-063
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Fancy text and social bio generators (Unicode fonts, text to emoji letters, username and bio ideas)

## 1. Feature overview

Add one page that maps typed text into Unicode "fancy" styles (bold, italic, script, gothic, circled, small caps and similar) with a copy button per style, plus text-to-emoji-letters, username ideas and bio ideas as modes on the same page, not separate pages. [Approved] It is pure client-side Unicode mapping. [Approved]

## 2. Problem statement

People look for "fancy text generator whatsapp", "instagram fonts for bio", "text to emoji letters" and "username generator for instagram"; existing copy-paste sites are ad-heavy and cluttered (inference). [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=instagram+fonts+for+bio; 2026-12-13] [E: inference; low; search:fancy text generator copy paste instagram fonts; 2026-12-13] Demand size is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-12-13]

## 3. Business justification

Very low build effort, no dependency, and it widens the generators and text families. Competitors include Lingojam and textfancy; strength unassessed. Risks named in the opportunity: Unicode styles can break accessibility and some platforms, username and bio pages drift toward doorway risk, ad value is low, and the tie to the core is weak. Originating opportunity: OPP-063.

## 4. Target users and personas

- **Social media user** — wants a styled name or bio for Instagram, WhatsApp or similar; frustrated by cluttered sites.
- **Small creator or seller** — wants a handle or short bio idea quickly.

## 5. User stories

- As a social media user, I want my text shown in many Unicode styles so that I can copy one into my bio.
- As a chat user, I want text turned into emoji letters so that I can send it as a message.
- As a new account owner, I want username and bio ideas so that I have a starting point.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | One page shall map input text to several Unicode styles, each with its own copy button. | [Approved] |
| FR-2 | Username ideas and bio ideas shall be modes of the same page, not separate pages. | [Approved] |
| FR-3 | A text-to-emoji-letters mode shall be included. | [Approved] |
| FR-4 | Everything shall run in the browser, with no upload and no AI or server call. | [Approved] |
| FR-5 | Styles (starting set): bold, italic, bold italic, script, bold script, fraktur, double-struck, monospace, sans bold, circled, squared, small caps, upside down, strikethrough and underline via combining marks. | [Suggestion] |
| FR-6 | Characters with no mapping (digits in some styles, accents, other scripts) shall pass through unchanged, and the output shall never drop characters. | [Suggestion] |
| FR-7 | Emoji letters mode shall turn A-Z into regional-indicator letters or the "squared" or "circled" forms, and digits into keycap digits; other characters pass through. | [Suggestion] |
| FR-8 | Username mode shall build suggestions from user-entered keywords with fixed word lists, separators, numbers and a length cap; no network or AI; the result shall be labelled as ideas and availability shall not be implied. | [Suggestion] |
| FR-9 | Bio mode shall offer short template lines the user fills with their own words, with a character count against a chosen platform limit (for example 150 for Instagram). | [Suggestion] |
| FR-10 | The page shall carry a visible accessibility note: styled text may be unreadable by screen readers and may show as empty boxes on some devices; use it sparingly and not for essential information. | [Suggestion] |
| FR-11 | A hub entry in `src/data/tools.ts` (family `text`) shall list the page, with a unique title, description, H1, canonical and `webApplicationLd`. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No network request carries typed text. | `pnpm run verify:privacy` passes |
| NFR-2 | Interface itself is accessible: labelled input, copy buttons with accessible names stating the style, status message via `aria-live` after copy. | Existing a11y checks pass; manual screen-reader spot check |
| NFR-3 | Styled output is marked so assistive technology is not forced to read it as garbled text where practical (for example the preview rendered with a plain-text label and the styled text in a clearly identified element). | Review in test or manual check |
| NFR-4 | Mapping is deterministic, unit-tested and handles 5,000 characters in under 100 ms. | Unit tests |

## 8. User journeys and expected UX

Visitor opens `/fancy-text-generator/`, types a word, sees a list of styled versions, presses Copy next to one and pastes it elsewhere. Alternate modes via tabs: Emoji letters, Usernames, Bios. States: empty (example shown or hint), result list, copied (live message), clipboard unavailable (text selected for manual copy). Follows the style of `TextTools.tsx`, using shared classes from `src/components/tool/ui`. [E: fact; high; repo:src/components/TextTools.tsx:1-4; 2026-12-13]

## 9. Technical considerations

**Constraints from the existing system:** Tool pages are an Astro page plus a Preact component with `client:load`, pure logic in `src/lib` and a `webApplicationLd` call. [E: fact; high; repo:src/pages/text-tools.astro:1-15; 2026-12-13] Pure text helpers already exist in `src/lib/textcalc.ts` and are tested in `tests/textcalc.test.ts`. [E: fact; high; repo:src/lib/textcalc.ts:1-10; 2026-12-13] The hub list and tests are `src/data/tools.ts` and `tests/tools-data.test.ts`. [E: fact; high; repo:tests/tools-data.test.ts:1-12; 2026-12-13] No new dependency is needed. [E: fact; high; repo:package.json:23-35; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** New `src/lib/fancytext.ts` with one table of style definitions (offset-based mapping over the Mathematical Alphanumeric Symbols block, with explicit exceptions for the holes in script, fraktur and double-struck) and pure `applyStyle(text, styleId)`; new component `FancyTextTool.tsx`; new page `src/pages/fancy-text-generator.astro` with at least 300 words of prose on how to use styles, where they fail, and accessibility. Iterate by grapheme or code point, never by UTF-16 unit.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-5 | **Given** the input "Hello" **When** the page renders **Then** at least 10 style rows show, including bold ("𝐇𝐞𝐥𝐥𝐨") and double-struck ("ℍ𝕖𝕝𝕝𝕠"), each with a Copy button. |
| AC-2 | FR-1 | **Given** a style row **When** Copy is pressed **Then** that exact string is placed on the clipboard and a live message confirms it. |
| AC-3 | FR-6 | **Given** the input "Café 2026 !" **When** any style is applied **Then** characters without a mapping (such as "é" if unmapped, spaces, "!") remain in the output and the output length in code points is not shorter than the input. |
| AC-4 | FR-6 | **Given** an empty input **When** the page renders **Then** no copy button copies an empty string and a hint or example is shown. |
| AC-5 | FR-3, FR-7 | **Given** "Hi 2" in emoji letters mode **When** generated **Then** the result contains regional-indicator or squared letters for H and I, the keycap sequence for 2 and a space preserved. |
| AC-6 | FR-2, FR-4 | **Given** the built site **When** pages are listed **Then** usernames and bios exist only as modes on `/fancy-text-generator/` and no separate page exists for them. |
| AC-7 | FR-8 | **Given** keywords "sky, photo" **When** username mode runs **Then** between 5 and 20 distinct suggestions are shown, each within the length cap, and a note states availability is not checked; identical input gives identical output ordering. |
| AC-8 | FR-9 | **Given** a 150-character limit and a bio of 160 characters **When** shown **Then** the counter reads over the limit and is announced via `aria-live`. |
| AC-9 | FR-10, NFR-3 | **Given** the page **When** viewed **Then** the accessibility note is visible without scrolling past the results list and the page passes the existing a11y tests. |
| AC-10 | FR-4, NFR-1 | **Given** any mode **When** text is typed **Then** no network request is made and `pnpm run verify:privacy` passes. |
| AC-11 | FR-11 | **Given** `TOOLS` **When** tests run **Then** the page has one hub entry with a real page file, at least two related tools and a unique title and description. |
| AC-12 | NFR-4 | **Given** 5,000 characters **When** all styles are applied **Then** it completes in under 100 ms in a unit test on CI. |

## 11. Edge cases

- Emoji and combining marks in the input: kept intact; strikethrough and underline add combining characters per grapheme.
- Characters in the "holes" of Unicode math blocks (for example script capital H, fraktur capital C): use the dedicated letterlike code points.
- Right-to-left or non-Latin text: passed through unchanged; a note says styles apply to Latin letters and digits.
- Very long input: capped at a stated length (for example 5,000 characters) with a message.
- Upside-down style reverses order of characters as well as mapping them.

## 12. Error and failure scenarios

- Clipboard API unavailable or denied → the styled text is selected and the message says to copy it with the keyboard.
- Platform shows boxes for a style → documented in the page note; no code path can detect this.

## 13. Security and privacy considerations

No new data or trust boundary; text stays in the browser. Username ideas must not imply an account name is free or safe to use, and must not suggest impersonation of named brands or people (word lists contain no brand names). Unicode look-alike styles can be used to spoof names or evade filters; the page copy shall state they are for decoration and not to imitate others. [Suggestion]

## 14. Out of scope

- AI-written bios or usernames, or any server call.
- A separate page per style, per platform, or per username or bio topic.
- Checking username availability on any platform.
- Image output or font files.

## 15. Dependencies

- None. The text-tools family in the hub is the related set (OPP-028).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and clicks for `/fancy-text-generator/` after 28 days | 0 (page does not exist) | Set after first data | Search Console, per URL |
| Copy-button use per visit | Unknown | Not set; no analytics is in the product | Not measured unless analytics is added (see section 18) |

## 17. Research references

- Originating opportunity: OPP-063
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=text+to+emoji+letters; 2026-12-13] a text-to-emoji-letters query exists.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=username+generator+for+instagram; 2026-12-13] a username generator query exists.
- [E: fact; high; repo:src/pages/text-tools.astro; 2026-12-13] current page pattern.

## 18. Unresolved decisions

- Fancy-text accessibility policy: ship with the visible warning in FR-10 only, or also hide styles that read poorly in screen readers (for example upside down, zalgo-like marks). [Suggestion] ship all listed styles with the warning, and mark the weak ones "may not be readable aloud".
- Final list of styles and whether to include decorative symbol borders and zalgo. [Suggestion] the FR-5 list only; no zalgo.
- Username and bio word lists: who writes them and in which languages. [Suggestion] short English lists, neutral and brand-free.
- Page URL. [Suggestion] `/fancy-text-generator/`.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/TextTools.tsx`, `src/lib/textcalc.ts`, `src/pages/text-tools.astro`, `src/pages/_seo.ts`, `src/data/tools.ts`, `tests/textcalc.test.ts`, `tests/tools-data.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-1, AC-3, AC-5, AC-7, AC-12 as unit tests on `src/lib/fancytext.ts`; AC-2, AC-4, AC-8, AC-9 via component or e2e tests; AC-6, AC-11 via `tests/tools-data.test.ts`; AC-10 via `pnpm run verify:privacy`; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-14 | feat/feature-067-fancy-text-and-social-bio-generators-uni | AC-1 to AC-12 | none | `pi transition OPP-063 Implemented` (pi not run); manual screen-reader spot check (NFR-2); Search Console impressions after 28 days | Tier T2. No new npm dependency. Unresolved decisions took the spec Suggestions: all FR-5 styles shipped with the visible warning and weak styles marked "may not be readable aloud"; no zalgo; short brand-free English word lists; URL `/fancy-text-generator/`. Independent review by a reviewer sub-agent: one Medium (upside-down punctuation table) fixed with a test, axe added for result states in every mode. |
