---
type: feature-spec
id: FEATURE-071
opportunity: OPP-073
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# Timers and bookmarkable daily tools (countdown, pomodoro, stopwatch, notepad)

## 1. Feature overview

Add one timer page with tabs for a countdown, a pomodoro timer and a stopwatch, plus a notepad that saves in the browser's local storage. [Approved] The aim is repeat and direct visits. [Approved]

## 2. Problem statement

People search for timers and a quick notepad; autocomplete shows "pomodoro timer online", "countdown timer online" and "online notepad free". [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pomodoro+timer+online; 2026-11-29] No search volume, SERP strength or user statement was gathered. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-11-29]

## 3. Business justification

Objective: repeat and direct visits. A Semrush model shows online-stopwatch.com at about 6.1M visits in October 2026 with about 36% direct (desktop only); this shows brand demand for a long-established site, not what a new domain could win. [E: inference; low; https://www.semrush.com/website/online-stopwatch.com/overview; 2026-11-29] Risks: low ad value, zero-click risk (Google serves timer widgets, unverified), crowded SERP and a weak tie to the core. Expected value is unknown; Search Console data after launch is the test. Originating opportunity: OPP-073 (no dependencies, effort S).

## 4. Target users and personas

- **Student or worker** — wants a Pomodoro or countdown timer in a tab they bookmark; frustrated by ad-heavy timer sites.
- **Note taker** — wants a scratch pad that keeps the text after the tab closes, with no sign-up.

## 5. User stories

- As a student, I want a pomodoro timer with work and break periods so that I can study in cycles.
- As a user, I want a countdown I can set in hours, minutes and seconds so that I know when time is up.
- As a user, I want a stopwatch with laps so that I can time an activity.
- As a note taker, I want my notes to be there when I come back so that I can keep a scratch list.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | Provide one page (no per-timer or per-duration pages) with tabs for countdown, pomodoro and stopwatch, and a notepad. | [Approved] |
| FR-2 | The notepad saves its text in the browser's local storage on this device only. | [Approved] |
| FR-3 | The countdown accepts hours, minutes and seconds, offers start, pause and reset, and signals the end with a visible message and a short beep the user can mute. | [Suggestion] |
| FR-4 | The pomodoro timer defaults to 25 minutes work, 5 minutes short break and 15 minutes long break after 4 rounds, with editable lengths, and switches phases with a visible label and the same beep. | [Suggestion] |
| FR-5 | The stopwatch has start, stop, reset and lap, shows hundredths of a second, and lists laps. | [Suggestion] |
| FR-6 | Timing is computed from timestamps (`performance.now()` or `Date.now()`), not by counting interval ticks, so it stays correct when the tab is throttled. | [Suggestion] |
| FR-7 | The page title shows the remaining time while a countdown or pomodoro runs. | [Suggestion] |
| FR-8 | The notepad has a clear button with a confirmation, shows a count of characters, and a note that the text stays on this device. | [Suggestion] |
| FR-9 | Update the privacy page and the privacy scan so the stated storage claim stays true (see section 9); the notepad must be the only use of storage. | [Suggestion] |
| FR-10 | Add one entry to `TOOLS` in `src/data/tools.ts` and give the page its own title, description, H1, canonical, `webApplicationLd` JSON-LD, guide text and FAQ passing the near-duplicate gates. | [Approved] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Timer accuracy: after 10 minutes in a background tab the displayed time is within 1 second of real elapsed time. | Manual check |
| NFR-2 | Nothing is sent over the network; the only stored item is the notepad text under one key. | Network tab shows no request; storage shows one key |
| NFR-3 | Accessible: labelled inputs, buttons at least 44 px, the remaining time exposed in a polite live region at most once per minute plus on finish, no flashing faster than 3 times per second. | Existing a11y checks green |
| NFR-4 | Works at 360 px width and in dark or light system settings. | Manual check |
| NFR-5 | Uses no Notifications API, no service worker and no external script. | `verify` green |

## 8. User journeys and expected UX

Visitor opens `/timers-and-notepad/` (slug is a [Suggestion]), picks a tab, sets a time, presses Start and sees a large readout. At zero a message and a beep show. In the notepad tab, typing saves automatically after a short pause and a "Saved on this device" label shows. States: idle, running, paused, finished; notepad empty, saved, storage unavailable. Follow the page structure of `/text-tools/`.

## 9. Technical considerations

**Constraints from the existing system:**
- The privacy page states the code sets no cookies and does not use localStorage, sessionStorage, IndexedDB or the Cache API, and the tool pages are described as free of storage. The notepad contradicts this text and it must be reworded. [E: fact; high; repo:src/pages/privacy.astro; 2026-12-13]
- `src/pages/privacy.astro` lines on "The code of this site sets no cookies and writes nothing to your browser's storage" (summary list) also need rewording. [E: fact; high; repo:src/pages/privacy.astro; 2026-12-13]
- `scripts/verify-lib.mjs` has a storage rule matching `document.cookie|localStorage|sessionStorage|indexedDB` in built JS, and `JS_PRIMITIVE_ALLOWLIST` is how audited primitives are permitted; tests assert app chunks have no flagged primitive, so an allowlist entry for the notepad chunk is needed. [E: fact; high; repo:scripts/verify-lib.mjs; 2026-12-13] [E: fact; high; repo:tests/verify-privacy.test.ts; 2026-12-13]
- `tests/verify-html.test.ts` and `tests/verify-privacy.test.ts` include negative fixtures that plant `localStorage` and expect a failure; these must keep failing for any other chunk. [E: fact; high; repo:tests/verify-html.test.ts; 2026-12-13]
- Page CSP is `frame-ancestors 'none'` only; the `/_astro/*.js` CSP is `script-src 'self'; connect-src 'none'`. Inline styles are not used. [E: fact; high; repo:public/_headers; 2026-12-13]
- A Preact island with `client:load`, `Hero`, `Prose` and `RelatedTools` is the page pattern. [E: fact; high; repo:src/pages/text-tools.astro; 2026-12-13]
- The hub reads `TOOLS`. [E: fact; high; repo:src/data/tools.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** `TimerTools.tsx` with tabs and pure helpers in `src/lib/timers.ts` (parse duration, format `HH:MM:SS.cc`, pomodoro phase sequence, elapsed from timestamps), and a separate small `Notepad.tsx` so the storage use lives in a single, audited chunk with one key (for example `sizetune-notepad`). Wrap storage access in try/catch. Beep through the Web Audio API generated tone (no audio file). Keep the notepad opt-out of ads and trackers.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1, FR-10 | **Given** the built site **When** checked **Then** one page offers the three timers and the notepad, with one `TOOLS` entry and a unique title, H1, description and canonical. |
| AC-2 | FR-2 | **Given** the notepad contains "buy milk" **When** the page is reloaded **Then** the text is still there; **and** clearing site data removes it. |
| AC-3 | FR-3 | **Given** a countdown of 00:00:03 **When** Start is pressed and 3 seconds pass **Then** the readout is 00:00:00 and a "Time is up" message shows. |
| AC-4 | FR-3 | **Given** a running countdown **When** Pause then Start are pressed **Then** it resumes from the paused value; Reset restores the set value. |
| AC-5 | FR-4 | **Given** default pomodoro settings **When** the work phase ends **Then** a 5 minute break starts and is labelled; after the fourth work phase a 15 minute break starts (unit test on the phase helper). |
| AC-6 | FR-5 | **Given** a running stopwatch **When** Lap is pressed twice **Then** two laps are listed with split and total times in order. |
| AC-7 | FR-6 | **Given** a timer of 60 seconds with the clock mocked to jump 60 seconds **When** the next tick runs **Then** the remaining time is 0 (unit test), not 59. |
| AC-8 | FR-7 | **Given** a running countdown **When** the tab is in the background **Then** `document.title` shows the remaining time. |
| AC-9 | FR-8 | **Given** the notepad has text **When** Clear is pressed **Then** a confirmation shows; confirming empties the field and removes the stored key. |
| AC-10 | FR-9, NFR-2 | **Given** the build **When** `pnpm run verify` runs **Then** it passes, the only storage allowlist entry is for the notepad chunk, a `localStorage` planted in any other chunk still fails, and the privacy page names the notepad as the one use of local storage. |
| AC-11 | NFR-5 | **Given** the page is used **When** a timer ends **Then** no network request, notification prompt or service worker is created. |

## 11. Edge cases

- Duration of zero or empty → Start is disabled with the hint "Set a time above zero".
- Duration above 99:59:59 → rejected with a message.
- Two tabs of the site open → the notepad shows the latest saved text on load; simultaneous edits last-write-wins and a hint says so.
- Browser clock changed while running → timing uses a monotonic clock where possible (`performance.now()`).
- Notepad text very large → limited to about 100,000 characters with a message (limit is a [Suggestion]).
- Sound blocked by autoplay policy → the visible message still shows.

## 12. Error and failure scenarios

- Local storage unavailable or full (private mode, blocked) → the notepad still works in memory and shows "Could not save on this device. Copy your text before leaving."
- Web Audio unavailable → no beep and no error.
- Page closed while a timer runs → the timer is not restored (timers are not stored); the guide says so.

## 13. Security and privacy considerations

The only data stored is the notepad text, in the user's own browser local storage under one key, never sent anywhere, with no retention beyond the user's own device; the user clears it with the Clear button or by clearing site data. People may put sensitive notes there, so the page says the text is not encrypted and anyone using the same browser profile can read it. This changes the site's public privacy claim of no browser storage, so the privacy page and summary list must be updated in the same release (FR-9). Timer settings are not stored. Cross-site access to storage is limited by the browser's same-origin rule.

## 14. Out of scope

- Per-duration, per-timer or per-keyword pages (acceptance gate).
- Saving timers, accounts, sync across devices, sharing notes or cloud backup.
- Notifications API, push, service worker, offline install.
- Alarm clock, world clock, to-do lists and rich text notes.
- Date and timestamp tools (OPP-027).

## 15. Dependencies

- None per the opportunity; internal: privacy page and `scripts/verify-lib.mjs` allowlist change as in section 9.
- Hub `TOOLS` entry; no third-party service.

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions and clicks for the page after 28 days | 0 (page does not exist) | Unknown; set after first data | Search Console, per URL |
| Direct or returning visits | unknown (no analytics) | Unknown | Not measured unless analytics is approved |
| Existing-page clicks and impressions | 10 clicks, 2,678 impressions (PRODUCT.md) | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-073
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=pomodoro+timer+online; 2026-11-29] query exists.
- [E: inference; low; https://www.semrush.com/website/online-stopwatch.com/overview; 2026-11-29] brand demand, not a forecast.
- [E: fact; high; repo:src/pages/privacy.astro; 2026-12-13] storage claim to update.
- [E: fact; high; repo:scripts/verify-lib.mjs; 2026-12-13] storage scan.

## 18. Unresolved decisions

- Whether notepad saving is on by default or an explicit "Save on this device" switch; [Suggestion] on by default with a visible label, since the opportunity names a local-storage notepad. Either choice is implementable, so this is not blocking.
- Exact wording of the privacy-page change; [Suggestion] "The only exception is the notepad on the timers page, which keeps your text in your own browser's local storage."
- URL slug: [Suggestion] `/timers-and-notepad/`.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/pages/privacy.astro`, `scripts/verify-lib.mjs`, `scripts/verify-privacy.mjs`, `tests/verify-privacy.test.ts`, `tests/verify-html.test.ts`, `public/_headers`, `src/pages/text-tools.astro`, `src/components/TextTools.tsx`, `src/data/tools.ts`, `tests/tools-data.test.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-3, AC-5, AC-7 as unit tests on `src/lib/timers.ts` with fake timers; AC-2, AC-4, AC-6, AC-8, AC-9, AC-11 as component or e2e tests; AC-1 as a build or page test; AC-10 via `CI=1 pnpm run verify` plus a negative-fixture test.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-15 | feat/feature-071-timers-and-bookmarkable-daily-tools-coun | AC-1 to AC-11 | none | Search Console data after 28 days; manual NFR-1 background-tab check and NFR-4 360 px check | `delivery: complete`. Notepad is its own island and chunk; slug /timers-and-notepad/; save on by default. Beep and title can lag in a hidden tab (browser throttling), the readout is exact on return. |
