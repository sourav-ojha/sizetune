import { defineConfig, devices } from '@playwright/test';

// Ads-ON build (FEATURE-002). The default build has no ads; this one is built with test-only AdSense ids into dist-ads/ and served by
// workerd like the real site. Google hosts are never contacted: the spec fulfils/aborts them with page.route.
// Run: pnpm run test:e2e:ads        (PW_ADS_PORT overrides the port)
const PORT = Number(process.env.PW_ADS_PORT ?? 8789);
const BUILD = 'PUBLIC_ADSENSE_CLIENT=ca-pub-1234567890123456 PUBLIC_ADSENSE_SLOT=1234567890 pnpm exec astro build --outDir dist-ads';
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  timeout: 60_000,
  workers: 1,
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
  webServer: {
    cwd: '../..', // repo root (default is this config's folder)
    command: `${BUILD} && pnpm exec wrangler dev --assets ./dist-ads --port ${PORT} --ip 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
