// Lint-like guard for the component sources: rules the type checker cannot see.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk('src/components').filter((f) => /\.tsx?$/.test(f));

describe('src/components source conventions', () => {
  it('finds the component sources', () => expect(files.length).toBeGreaterThan(10));
  it('saves a canvas with canvasToBlob (a bare toBlob can take 6.7 seconds after a click in Chrome)', () => {
    expect(files.filter((f) => /\.toBlob\(/.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
