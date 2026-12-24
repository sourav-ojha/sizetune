import { describe, expect, it } from 'vitest';
import { page, routes } from './page-copy';

// FEATURE-043: titles and headings lead with the words people type. The site-wide limits (60 / 160 characters, uniqueness, similarity) are
// enforced by scripts/verify-html.mjs; this file checks only what is specific to these eight pages.
const HINGLISH = ['/resize-image-to-20kb/', '/resize-image-to-50kb/', '/resize-image-to-100kb/', '/resize-signature/', '/resize-signature-to-10kb/'];

describe.each(HINGLISH)('%s (Group A)', (route) => {
  it('has a Hinglish intro sentence and a Hinglish question, marked as such and in Latin script (AC-2)', () => {
    const marked = page(route).lang('hi-Latn');
    expect(marked.filter((m) => m.tag === 'h3').length).toBeGreaterThanOrEqual(1);
    expect(marked.filter((m) => m.tag === 'p').length).toBeGreaterThanOrEqual(2);
    for (const m of marked) expect(m.text).not.toMatch(/[\u0900-\u097F]/);
  });
  it('does not repeat a query phrase to inflate density (AC-6)', () => {
    const text = page(route).text.toLowerCase();
    for (const phrase of ['photo size kam kare', 'photo ka size', 'size kam karna', 'signature ka size']) {
      expect(text.split(phrase).length - 1, phrase).toBeLessThanOrEqual(2);
    }
  });
});

it('no Hinglish sentence is shared between pages', () => {
  const seen = HINGLISH.flatMap((r) => page(r).lang('hi-Latn').map((m) => m.text));
  expect(new Set(seen).size).toBe(seen.length);
});

describe('Group B titles and headings (AC-10)', () => {
  it.each([['/instagram-image-resizer/', /instagram/i], ['/linkedin-image-resizer/', /linkedin/i], ['/check-image-size/', /resolution/i]])('%s says photo', (route, word) => {
    const p = page(route);
    expect(p.title).toMatch(/photo/i);
    expect(p.h1).toMatch(/photo/i);
    expect(p.title).toMatch(word);
  });
});

it('adds no Devanagari-script page (AC-3)', () => {
  for (const r of routes()) expect(page(r).title).not.toMatch(/[\u0900-\u097F]/);
});
