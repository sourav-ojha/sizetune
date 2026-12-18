---
type: feature-spec
id: FEATURE-066
opportunity: OPP-071
status: implemented
delivery: complete
product_revision: 4
created: 2026-12-13
---
# QR extra modes (vCard, UPI), barcode generator and WhatsApp link generator

## 1. Feature overview

Add vCard (contact) and UPI (payment request) modes to the QR page, a barcode generator page, and a WhatsApp (wa.me) link builder page. [Approved] Everything is generated in the browser. [Approved] Bulk barcode output to ZIP depends on OPP-006 and is deferred. [Approved]

## 2. Problem statement

People search for "upi qr code generator with amount", "barcode generator bulk" and "whatsapp link generator with message"; the QR page covers only web address, text and Wi-Fi. [E: fact; high; repo:src/components/QrTool.tsx:5-6; 2026-12-13] [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=upi+qr+code+generator+with+amount; 2026-12-13] Query size is unknown. [E: unknown; low; search:autocomplete only, no keyword-volume tool; 2026-12-13]

## 3. Business justification

QR is offered by 5 of 19 studied sites (Canva lists it), and the existing page is a base. [E: fact; medium; https://www.canva.com/features/; 2026-12-13] Expected value is unknown; free QR sites are crowded. Originating opportunity: OPP-071.

## 4. Target users and personas

- **Small shop owner in India** — wants a UPI QR with a fixed amount to print or show.
- **Professional or event organiser** — wants a contact (vCard) QR for a card or badge.
- **Retail seller or marketer** — wants a barcode for a product code, and a click-to-chat WhatsApp link with a prefilled message.

## 5. User stories

- As a shop owner, I want a UPI QR with my UPI ID, name and optional amount so that customers can pay by scanning.
- As a professional, I want a vCard QR so that people can save my contact by scanning.
- As a seller, I want a barcode image for a code so that I can print it.
- As a marketer, I want a wa.me link with a message so that people can start a chat in one tap.

## 6. Functional requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The QR page shall gain a vCard mode and a UPI mode alongside the existing URL, text and Wi-Fi modes. | [Approved] |
| FR-2 | A barcode generator page shall be added. | [Approved] |
| FR-3 | A wa.me link builder page shall be added. | [Approved] |
| FR-4 | All three shall work client-side with no upload. | [Approved] |
| FR-5 | Bulk barcode output to ZIP shall wait for OPP-006 and is not built here. | [Approved] |
| FR-6 | vCard fields: first and last name, organisation, title, phone, email, website, address (optional); output a vCard 3.0 payload with escaped special characters; require at least a name or an organisation. | [Suggestion] |
| FR-7 | UPI fields: UPI ID (payee address, required), payee name (required), amount (optional, up to 2 decimals, positive), note (optional); payload in the `upi://pay?pa=&pn=&am=&cu=INR&tn=` form with each value URL-encoded. | [Suggestion] |
| FR-8 | Barcode page: formats Code 128 and EAN-13 at minimum (validate length and check digit; for EAN-13 accept 12 digits and compute the check digit), with download as PNG and SVG. | [Suggestion] |
| FR-9 | WhatsApp builder: country code and phone number (digits only), optional message; output `https://wa.me/<digits>?text=<url-encoded message>`, with copy button and open-link button, and optionally a QR of the link using the existing QR code. | [Suggestion] |
| FR-10 | Barcode and WhatsApp pages each get a hub entry in `src/data/tools.ts` (family `generators`) with related links, a unique title, description, canonical, H1 and `webApplicationLd`; QR page blurb updated to name the new modes. | [Suggestion] |
| FR-11 | The new modes reuse the existing QR error-correction, size and PNG/SVG download controls. | [Suggestion] |

## 7. Non-functional requirements

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No network request carries entered data (names, UPI IDs, phone numbers). | `pnpm run verify:privacy` passes; Network tab clean |
| NFR-2 | Output scans correctly. | Decoded payload equals the intended string in a unit test; manual scan with a phone camera for one vCard and one UPI sample |
| NFR-3 | Accessible labelled fields and error text linked to inputs. | Existing a11y checks pass |
| NFR-4 | Any new library is permissively licensed (MIT, ISC, BSD or Apache-2.0) and adds under 60 KB gzipped to the barcode page only. | Licence recorded; bundle size checked in build |

## 8. User journeys and expected UX

QR: visitor picks vCard or UPI from the existing mode toggle, fills the fields, sees the code update, downloads PNG or SVG. Barcode: choose format, enter code, see a preview, download. WhatsApp: enter number and message, copy the link or open it. States: empty (no output, hint), invalid (inline error, no code), valid (preview and download enabled), too long (existing capacity message). The QR mode toggle follows `KINDS` and `btnToggleOn/Off`. [E: fact; high; repo:src/components/QrTool.tsx:5-6; 2026-12-13]

## 9. Technical considerations

**Constraints from the existing system:** `QrTool.tsx` has `type Kind = 'url' | 'text' | 'wifi'` and a `KINDS` array; payload builders `urlPayload` and `wifiPayload` are pure functions in `src/lib/qr.ts` beside `buildMatrix`, `toSvg`, `toPixels`. [E: fact; high; repo:src/lib/qr.ts:19-40; 2026-12-13] Encoding uses the MIT `qrcode-generator` package with UTF-8 bytes, limited to `MAX_QR_CHARS` 5000. [E: fact; high; repo:src/lib/qr.ts:1-16; 2026-12-13] Tests are in `tests/qr.test.ts`; the hub is `src/data/tools.ts`, checked by `tests/tools-data.test.ts`. [E: fact; high; repo:tests/qr.test.ts; 2026-12-13] No barcode library is in `package.json`. [E: fact; high; repo:package.json:23-35; 2026-12-13] A ZIP helper exists at `src/lib/zip.ts`, but bulk ZIP is out of scope here. [E: fact; high; repo:src/lib/zip.ts; 2026-12-13]

**Suggested approach [Suggestion — implementer may choose otherwise]:** Add `vcardPayload` and `upiPayload` to `qr.ts` with unit tests; extend `Kind`. For barcodes either write Code 128 and EAN-13 encoders by hand (small, no dependency) or add a permissively licensed library after checking its licence on the registry. New pages: `/barcode-generator/` and `/whatsapp-link-generator/`, each with 300 or more words of distinct prose and how-to content.

## 10. Acceptance criteria

| ID | Covers | Criterion |
|---|---|---|
| AC-1 | FR-1 | **Given** the QR page **When** it loads **Then** the mode toggle lists Web address, Text, Wi-Fi, vCard and UPI. |
| AC-2 | FR-6 | **Given** name "Asha Rao", phone "+919876543210", email "a@x.com" **When** vCard mode runs **Then** the payload starts with `BEGIN:VCARD`, contains `VERSION:3.0`, `FN:Asha Rao`, `TEL:+919876543210`, `EMAIL:a@x.com` and ends with `END:VCARD`. |
| AC-3 | FR-6 | **Given** a name containing a comma or semicolon **When** the payload is built **Then** those characters are backslash-escaped. |
| AC-4 | FR-7 | **Given** UPI ID "shop@upi", name "Raj Store", amount "250.50", note "Order 12" **When** UPI mode runs **Then** the payload is `upi://pay?pa=shop%40upi&pn=Raj%20Store&am=250.50&cu=INR&tn=Order%2012` (or the equivalent agreed encoding) and omits `am` when the amount is empty. |
| AC-5 | FR-7 | **Given** a UPI ID without "@", a missing name, or an amount of 0, negative or with 3 decimals **When** entered **Then** an inline error shows and no code is drawn. |
| AC-6 | FR-8 | **Given** the 12 digits "590123412345" in EAN-13 **When** generated **Then** the check digit 7 is appended and a barcode of 13 digits is shown; **and given** a 13-digit value with a wrong check digit **Then** an error names the correct digit. |
| AC-7 | FR-8 | **Given** a valid Code 128 value **When** the user downloads **Then** a PNG and an SVG file are produced and the SVG contains no external reference. |
| AC-8 | FR-9 | **Given** number "+91 98765-43210" and message "Hi there & welcome" **When** the link is built **Then** it is `https://wa.me/919876543210?text=Hi%20there%20%26%20welcome`; **and given** fewer than 7 or more than 15 digits **Then** an inline error shows. |
| AC-9 | FR-4, NFR-1 | **Given** any new mode or page with data entered **When** the page runs **Then** no network request carries the data and `pnpm run verify:privacy` passes. |
| AC-10 | FR-10 | **Given** `TOOLS` **When** tests run **Then** the barcode and WhatsApp pages each have a hub entry, a real page file, at least two related tools, and unique titles and descriptions. |
| AC-11 | FR-5 | **Given** the barcode page **When** reviewed **Then** it offers no bulk or ZIP output. |
| AC-12 | FR-11 | **Given** vCard or UPI mode **When** the user changes error correction or size and downloads **Then** PNG and SVG output reflect the choice, as in existing modes. |

## 11. Edge cases

- vCard with very long fields: existing capacity message when the payload does not fit.
- Non-Latin names: UTF-8 payload (already supported by `qr.ts`); vCard 3.0 charset noted.
- UPI amount with a comma ("1,250"): reject or normalise; show which.
- Phone number with spaces, dashes, brackets or a leading "+" or "00": digits extracted.
- Barcode characters outside the format's set: error naming the format.
- Message empty: link has no `text` parameter.

## 12. Error and failure scenarios

- Library or encoder cannot encode the value → inline message, no broken image.
- Capacity exceeded → existing "too much data" message from the QR page.
- Clipboard blocked → show the link selected so the user can copy by hand.

## 13. Security and privacy considerations

UPI IDs, contact details and phone numbers are personal; they must stay in the page and never be logged, stored or put in the URL or query string of the SizeTune page. The page must not claim a UPI code is verified or secure; it only encodes the entered values. The WhatsApp builder only produces a link; it does not open a conversation or contact a server.

## 14. Out of scope

- Bulk barcode and ZIP output (needs OPP-006).
- Dynamic or tracked QR codes, logo overlays, QR scanning or decoding.
- Collecting payments, verifying UPI IDs or bank details.
- Other barcode families beyond those listed in FR-8 unless the user adds them.

## 15. Dependencies

- OPP-030 / FEATURE-018 (implemented) for the QR page and `qr.ts`.
- OPP-006 for bulk ZIP (not in this feature).
- Possibly a barcode library, if not hand-written (section 18).

## 16. Success metrics

| Metric | Baseline | Target | Measurement |
|---|---|---|---|
| Impressions for the UPI, barcode and WhatsApp pages after 28 days | 0 (pages do not exist) | Set after first data | Search Console, per URL |
| QR page clicks and impressions | See PRODUCT.md | No drop | Search Console |

## 17. Research references

- Originating opportunity: OPP-071
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=whatsapp+link+generator+with+message; 2026-12-13] a query for the WhatsApp link builder exists.
- [E: fact; low; https://suggestqueries.google.com/complete/search?client=firefox&q=barcode+generator+bulk; 2026-12-13] a bulk barcode query exists.
- [E: fact; high; repo:src/lib/qr.ts; 2026-12-13] current payload builders.

## 18. Unresolved decisions

- UPI QR format: confirm the payload parameters (`pa`, `pn`, `am`, `cu`, `tn`, optionally `mc`, `tr`) against the NPCI UPI linking specification before shipping, as the opportunity warns the format must be exact. [Suggestion] the minimal set in FR-7; the implementer must cite the specification source.
- Barcode implementation: hand-written Code 128 and EAN-13 or an MIT library (licence to be verified on the registry). [Suggestion] hand-written, to keep the bundle small.
- Barcode formats beyond Code 128 and EAN-13 (for example Code 39, UPC-A, ITF). [Suggestion] defer.
- vCard version: 3.0 or 4.0. [Suggestion] 3.0, the most widely scanned.
- Whether the WhatsApp page shows an optional QR of the link. [Suggestion] yes, reusing `buildMatrix`.
- Page URLs and titles for the two new pages. [Suggestion] `/barcode-generator/` and `/whatsapp-link-generator/`.

## 19. Implementation handoff

- **Product baseline:** PRODUCT.md revision 4
- **Read first:** `src/components/QrTool.tsx`, `src/lib/qr.ts`, `tests/qr.test.ts`, `src/pages/qr-code-generator.astro`, `src/data/tools.ts`, `tests/tools-data.test.ts`, `src/pages/_seo.ts`.
- **Definition of done:** all acceptance criteria pass; no out-of-scope work; no new unresolved decisions invented.
- **Questions go to:** the user, via the implementation agent. Do not guess requirements.
- **Suggested verification:** AC-2 to AC-8 and AC-12 as unit tests in `tests/qr.test.ts` and new barcode tests; AC-1, AC-11 via component or e2e test; AC-9 via `pnpm run verify:privacy`; AC-10 via `tests/tools-data.test.ts`; manual phone scan of one vCard and one UPI sample; `CI=1 pnpm run verify`.

## Delivery log
| Date | Branch / PR | Delivered | Pending (code) | Pending (non-code) | Notes |
|---|---|---|---|---|---|
| 2026-12-14 | feat/feature-066-qr-extra-modes-vcard-upi-barcode-generat (commit 2e78873) | AC-1 to AC-12 | none | manual phone scan of one vCard and one UPI sample (NFR-2); `pi transition OPP-071 Implemented` pending (pi not run); Search Console impressions after 28 days | UPI payload: pa, pn, am (optional, no commas, 1-2 decimals, above 0), cu=INR, tn (optional), per the NPCI "UPI Linking Specification" (public PDF on npci.org.in; version not re-checked online in this run). Barcode: hand-written Code 128 (subsets B and C, max 60 chars) and EAN-13, no new npm dependency (no licence or bundle impact). vCard 3.0, CRLF. WhatsApp builder has a QR preview using `buildMatrix`; a country code typed in both boxes is not doubled. Privacy verifier allow-list gained 2 pinned entries (barcode SVG xmlns, wa.me prefix) and the QR entry also matches the split shared `qr` chunk. Review by a separate reviewer sub-agent: Medium findings fixed. |
