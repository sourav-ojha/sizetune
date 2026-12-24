import { expect, it } from 'vitest';
import { page } from './page-copy';
import { UPSC_SOURCE } from '../src/data/upsc';

const PATH = '/upsc-photo-signature-resizer/';

it('gives the official source, the date it was read and no promise (FEATURE-075 AC-7)', () => {
  const p = page(PATH);
  // Tool pages may not link to other sites (verify:privacy), so the page shows the address and the guide it points to has the link.
  expect(p.text).toContain(UPSC_SOURCE.url);
  expect(p.links.map((l) => l.href)).toContain('/guides/photo-size-for-online-forms/#upsc-files-an-example');
  const guide = page('/guides/photo-size-for-online-forms/');
  expect(guide.links.map((l) => l.href)).toContain(UPSC_SOURCE.url);
  expect(guide.ids).toContain('upsc-files-an-example');
  expect(p.text).toContain(`read on ${UPSC_SOURCE.readOn}`);
  expect(p.text).toMatch(/does not guarantee/);
  expect(p.text).toMatch(/live photograph/); // FR-8
});

it('is linked from both signature pages (FR-9)', () => {
  for (const r of ['/resize-signature/', '/resize-signature-to-10kb/']) expect(page(r).around(PATH).length, r).toBeGreaterThan(0);
});
