// Single source of truth for visit counts (Cloudflare Web Analytics). Plain .mjs so the layout, the policy pages, the verifiers
// (scripts/verify-*.mjs) and the tests read the same rules.
//
// OFF unless PUBLIC_CF_ANALYTICS_TOKEN is set at build time. Only the production deploy sets it (.github/workflows/ci.yml, from the
// repository variable CF_ANALYTICS_TOKEN), so staging, pull requests and local builds never send a visit. The token is not a secret:
// it is printed in every page.

export const TOKEN_RE = /^[0-9a-f]{32}$/i;
/** The one script and the one address a page may contact. The CSP names the full addresses, not the hosts. */
export const ANALYTICS_SCRIPT = 'https://static.cloudflareinsights.com/beacon.min.js';
export const ANALYTICS_ENDPOINT = 'https://cloudflareinsights.com/cdn-cgi/rum';
export const ANALYTICS_CSP = { 'script-src': ANALYTICS_SCRIPT, 'connect-src': ANALYTICS_ENDPOINT };

/** -> { enabled, token }. A malformed token stops the build: silently counting nothing would only be noticed weeks later. */
export function analyticsConfig(env = {}) {
  const token = String(env.PUBLIC_CF_ANALYTICS_TOKEN ?? '').trim();
  if (token && !TOKEN_RE.test(token)) throw new Error('PUBLIC_CF_ANALYTICS_TOKEN must be the 32-character site token from Cloudflare Web Analytics (or unset).');
  return { enabled: token !== '', token };
}

/** Value of data-cf-beacon. `spa: false`: pages are plain documents, so the script need not watch in-page address changes. */
export const beaconData = (token) => JSON.stringify({ token, spa: false });
