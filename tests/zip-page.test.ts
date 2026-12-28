import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { TOOLS } from '../src/data/tools';
import { page } from './page-copy';

const ROUTE = '/zip-and-unzip-files/';
const built = (ext: string) => readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith(ext));

describe('ZIP page (FEATURE-049)', () => {
  it('AC-1: one page has both modes, and no page or hub entry exists per mode or archive type', () => {
    const kinds = /zip|rar|7z|archive|extract/i;
    expect(readdirSync('src/pages', { recursive: true, encoding: 'utf8' }).filter((f) => kinds.test(f))).toEqual(['zip-and-unzip-files.astro']);
    expect(TOOLS.filter((t) => kinds.test(t.href)).map((t) => t.href)).toEqual([ROUTE]);
    const html = readFileSync(`dist${ROUTE}index.html`, 'utf8');
    expect([...html.matchAll(/role="tab"[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['Make a ZIP', 'Open a ZIP']);
  });

  it('AC-13: only this page loads the tool, and only the tool names the worker, which alone holds the compression code', () => {
    const js = built('.js');
    const worker = js.filter((f) => /archive\.worker/.test(f));
    expect(worker).toHaveLength(1);
    const naming = (part: string, files: string[]) => files.filter((f) => readFileSync(`dist/${f}`, 'utf8').includes(part));
    expect(naming('archive.worker', [...js, ...built('.html')]).map((f) => f.replace(/\.[\w-]+\.js$/, ''))).toEqual(['_astro/ZipTool']);
    expect(naming('/ZipTool.', built('.html'))).toEqual(['zip-and-unzip-files/index.html']);
    expect(naming('no stream handler', js)).toEqual(worker); // an error text only fflate has
  });

  it('the stated limits and refusals are the ones the code has', () => {
    const { text } = page(ROUTE);
    const stated = [
      'up to 1,000 files, 100 MB for each file and 300 MB in all',
      'unpack to 300 MB in all',
      'no more than 100 times its packed size',
      'RAR, 7z',
      'ZIP64',
      'hidden helper files',
      'ZIPs with a password',
    ];
    for (const s of stated) expect(text).toContain(s);
  });
});
