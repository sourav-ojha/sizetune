import { describe, it, expect } from 'vitest';

// FEATURE-065 AC-1: the toolkit shares the one /text-tools/ hub entry.
describe('text toolkit hub entry (FEATURE-065 AC-1)', () => {
  it('/text-tools/ has exactly one hub entry', async () => {
    const { TOOLS } = await import('../src/data/tools');
    const entries = TOOLS.filter((t) => t.href === '/text-tools/');
    expect(entries).toHaveLength(1);
  });
});
