import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

describe('public/_headers (ST-004)', () => {
  const text = fs.readFileSync('public/_headers', 'utf8');
  const rule = text.split(/\n(?=\S)/).find((b) => b.startsWith('/_astro/*.js')) ?? '';
  it('the worker script gets a CSP that blocks outbound requests including dynamic import()', () => {
    expect(rule).toContain("default-src 'none'");
    expect(rule).toContain("script-src 'self'");
    expect(rule).toContain("connect-src 'none'");
  });
});

describe('public/_headers HSTS (SEO audit P0-3)', () => {
  const text = fs.readFileSync('public/_headers', 'utf8');
  const all = text.split(/\n(?=\S)/).find((b) => b.startsWith('/*')) ?? '';
  it('sends Strict-Transport-Security with a year-long max-age on every route', () => {
    const m = all.match(/Strict-Transport-Security:\s*max-age=(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(31536000);
  });
});
