// Single source of truth for the ad + consent foundation (FEATURE-002). Plain .mjs so astro.config, layouts,
// the verifiers (scripts/verify-*.mjs) and tests all read the same policy.
//
// Ads are OFF unless BOTH owner values are set at build time:
//   PUBLIC_ADSENSE_CLIENT  e.g. ca-pub-1234567890123456   (AdSense publisher id)
//   PUBLIC_ADSENSE_SLOT    e.g. 1234567890                (ad unit id for the guide slot)
// With either missing, no page carries an ad, a consent script or an ad origin, exactly like before this feature.

/** Public AdSense account id for site verification (the `google-adsense-account` meta tag). It loads nothing and does NOT enable ads: that still needs PUBLIC_ADSENSE_CLIENT and _SLOT at build time. */
export const ADSENSE_ACCOUNT = 'ca-pub-3999020783223598';

export const CLIENT_RE = /^ca-pub-\d{16}$/;
export const SLOT_RE = /^\d{6,20}$/;

/** Ads appear only on guide pages with at least this many words of body text (policy: no ads on thin screens). */
export const AD_MIN_WORDS = 800;
/** The build gate re-checks the RENDERED page text (fewer words than the markdown source), so its floor is lower. */
export const AD_MIN_RENDERED_WORDS = 650;

/** -> { enabled, client, slot }. Invalid values disable ads (never emit a half-configured ad). */
export function adsConfig(env = {}) {
  const client = String(env.PUBLIC_ADSENSE_CLIENT ?? '').trim();
  const slot = String(env.PUBLIC_ADSENSE_SLOT ?? '').trim();
  const enabled = CLIENT_RE.test(client) && SLOT_RE.test(slot);
  return { enabled, client: enabled ? client : '', slot: enabled ? slot : '' };
}

/** Google's own consent tool (Funding Choices / "Privacy & messaging", IAB TCF certified) and the AdSense tag. */
export const CMP_ORIGIN = 'https://fundingchoicesmessages.google.com';
export const ADSENSE_ORIGIN = 'https://pagead2.googlesyndication.com';

/**
 * Extra CSP sources an AD page (guide with ads) may carry, per directive. This is the ONLY place ad origins are allowed.
 * Tool pages never get any of it (scripts/verify-privacy.mjs fails the build if they do).
 * Hosts are the ones Google documents for AdSense + its consent tool; confirm against a live account (see FEATURE-002 delivery log).
 */
export const AD_CSP_ALLOW = {
  'script-src': [
    CMP_ORIGIN, ADSENSE_ORIGIN, 'https://tpc.googlesyndication.com', 'https://www.googletagservices.com', 'https://partner.googleadservices.com',
    'https://ep2.adtrafficquality.google', 'https://www.google.com',
  ],
  'connect-src': [
    CMP_ORIGIN, ADSENSE_ORIGIN, 'https://ep1.adtrafficquality.google', 'https://ep2.adtrafficquality.google', 'https://googleads.g.doubleclick.net', 'https://www.google.com',
  ],
  'frame-src': [
    CMP_ORIGIN, 'https://googleads.g.doubleclick.net', 'https://tpc.googlesyndication.com', 'https://www.google.com', 'https://ep2.adtrafficquality.google',
  ],
  // Ad creatives come from many hosts; images only, so this carries no script power.
  'img-src': ['https:'],
};
export const AD_ORIGINS = [...new Set(Object.values(AD_CSP_ALLOW).flat().filter((v) => v.startsWith('https://')))];
