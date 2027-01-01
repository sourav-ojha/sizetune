import { describe, it, expect } from 'vitest';
import { TOOLS, relatedTools } from '../src/data/tools';

const ROUTES = ['/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/'];

describe('PDF page tool routes (AC-8, AC-10)', () => {
  it('each route is in TOOLS once, in the pdf family, and links to the other PDF tools', () => {
    for (const r of ROUTES) {
      expect(TOOLS.filter((t) => t.href === r).length, r).toBe(1);
      expect(TOOLS.find((t) => t.href === r)!.family).toBe('pdf');
      const related = relatedTools(r).map((t) => t.href);
      for (const other of ROUTES.filter((o) => o !== r)) expect(related, r).toContain(other);
    }
  });
});
