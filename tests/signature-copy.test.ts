import { describe, expect, it } from 'vitest';
import { page } from './page-copy';

// FEATURE-074: the signature pages point at the clean-up and drawing tools that already exist.
describe.each(['/resize-signature/', '/resize-signature-to-10kb/'])('%s', (route) => {
  it('links to photo effects for grey paper (AC-1 to AC-3)', () => {
    expect(page(route).links.map((l) => l.href)).toContain('/photo-effects/');
  });
  it('links to the signature maker (AC-4, AC-5)', () => {
    expect(page(route).links.map((l) => l.href)).toContain('/signature-maker/');
  });
});
