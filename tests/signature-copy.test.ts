import { describe, expect, it } from 'vitest';
import { page } from './page-copy';

// FEATURE-074: the signature pages point at the clean-up and drawing tools that already exist, and say what those cannot do.
describe.each(['/resize-signature/', '/resize-signature-to-10kb/'])('%s', (route) => {
  it('explains the photo effects route for grey paper, with its limits (AC-1 to AC-3)', () => {
    const near = page(route).around('/photo-effects/').join(' ');
    expect(near).toMatch(/grey|shadow/i);
    for (const step of [/Black and white/, /cut-off slider/i, /(come|bring it|go) back|return/i, /crop/i, /KB/]) expect(near).toMatch(step);
    for (const limit of [/ink (turns|becomes) (pure )?black/i, /uneven shadow/i, /form/i]) expect(near).toMatch(limit);
  });
  it('names the clean-up switch and what it cannot fix (FEATURE-077 AC-8)', () => {
    const p = page(route).texts('p').filter((t) => t.includes('Make paper white')).join(' ');
    for (const limit of [/lines/i, /pencil/i, /(before and after|comparison)/i]) expect(p).toMatch(limit);
  });
  it('links to the signature maker (AC-4, AC-5)', () => {
    expect(page(route).links.map((l) => l.href)).toContain('/signature-maker/');
  });
});

it('no longer says that there is no drawing pad (AC-4)', () => {
  const p = page('/resize-signature/');
  expect(p.text).not.toMatch(/does not provide a drawing pad/i);
  expect(p.around('/signature-maker/').join(' ')).toMatch(/on paper/i);
});
