import { describe, it, expect } from 'vitest';
import { dedupeLines, sortLines, diffLines, findReplace, repeatText, reverseText, slugify, readingTime, REPEAT_MAX_COUNT, REGEX_INPUT_MAX } from '../src/lib/textlines';

describe('dedupeLines (AC-3)', () => {
  const input = 'a\nA\na\n';
  it('case-sensitive keeps first occurrence and original order, empty line included', () => {
    expect(dedupeLines('a\nA\na\n\n', { caseSensitive: true, trim: false, ignoreEmpty: false })).toEqual({ text: 'a\nA\n', removed: 1 });
  });
  it('case-insensitive with empty lines ignored leaves "a"', () => {
    expect(dedupeLines('a\nA\na\n\n', { caseSensitive: false, trim: false, ignoreEmpty: true })).toEqual({ text: 'a', removed: 3 });
  });
  it('trims whitespace before comparing, handles CRLF and no phantom trailing line', () => {
    expect(dedupeLines(input.replace(/\n/g, '\r\n') + ' a \r\n', { caseSensitive: true, trim: true, ignoreEmpty: false }).text).toBe('a\nA');
  });
  it('100,000 lines finish well under a second', () => {
    const big = Array.from({ length: 100_000 }, (_, i) => `line ${i % 50_000}`).join('\n');
    const t = performance.now();
    expect(dedupeLines(big, { caseSensitive: true, trim: false, ignoreEmpty: false }).removed).toBe(50_000);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});

describe('sortLines (AC-4)', () => {
  it('A to Z is text order, numeric is by value', () => {
    expect(sortLines('10\n9\n2', 'az')).toBe('10\n2\n9');
    expect(sortLines('10\n9\n2', 'numeric')).toBe('2\n9\n10');
  });
  it('Z to A, by length (stable) and reverse order', () => {
    expect(sortLines('b\na\nc', 'za')).toBe('c\nb\na');
    expect(sortLines('ccc\na\nbb\nd', 'length')).toBe('a\nd\nbb\nccc');
    expect(sortLines('1\n2\n3', 'reverse')).toBe('3\n2\n1');
  });
  it('numeric puts non-numbers last in their original order', () => {
    expect(sortLines('x\n3\ny\n1', 'numeric')).toBe('1\n3\nx\ny');
  });
  it('sorts 100,000 lines well under a second', () => {
    const big = Array.from({ length: 100_000 }, (_, i) => String((i * 7919) % 100_003)).join('\n');
    const t = performance.now();
    sortLines(big, 'az');
    expect(performance.now() - t).toBeLessThan(1000);
  });
});

describe('diffLines (AC-5)', () => {
  it('one changed line shows as exactly one removed and one added', () => {
    const r = diffLines('one\ntwo\nthree', 'one\n2\nthree');
    expect(r.tooLarge).toBe(false);
    expect(r.ops.filter((o) => o.type !== 'same')).toEqual([{ type: 'remove', line: 'two' }, { type: 'add', line: '2' }]);
    expect(r.ops.filter((o) => o.type === 'same').map((o) => o.line)).toEqual(['one', 'three']);
  });
  it('identical texts (even with different line endings) have no changes', () => {
    expect(diffLines('a\nb\n', 'a\r\nb').ops.every((o) => o.type === 'same')).toBe(true);
  });
  it('handles insertions and deletions at both ends', () => {
    const r = diffLines('b\nc', 'a\nb');
    expect(r.ops).toEqual([{ type: 'add', line: 'a' }, { type: 'same', line: 'b' }, { type: 'remove', line: 'c' }]);
  });
  it('withholds the result above the size cap instead of freezing', () => {
    const a = Array.from({ length: 5000 }, (_, i) => `a${i}`).join('\n');
    const b = Array.from({ length: 5000 }, (_, i) => `b${i}`).join('\n');
    expect(diffLines(a, b).tooLarge).toBe(true);
  });
});

describe('findReplace (AC-6, AC-7)', () => {
  const plain = { caseSensitive: true, wholeWord: true, regex: false };
  it('whole word, case-sensitive: "cat Cat concat" gives "dog Cat concat", count 1', () => {
    expect(findReplace('cat Cat concat', 'cat', 'dog', plain)).toMatchObject({ text: 'dog Cat concat', count: 1, error: null });
  });
  it('case-insensitive replaces every case', () => {
    expect(findReplace('cat Cat concat', 'cat', 'dog', { ...plain, caseSensitive: false, wholeWord: false })).toMatchObject({ text: 'dog dog condog', count: 3 });
  });
  it('plain mode inserts "$&" and special characters literally', () => {
    expect(findReplace('a.b', '.', '$&$&', { ...plain, wholeWord: false }).text).toBe('a$&$&b');
  });
  it('empty find string replaces nothing and says why', () => {
    expect(findReplace('abc', '', 'x', plain)).toMatchObject({ text: 'abc', count: 0, error: 'Enter text to find.' });
  });
  it('an invalid regular expression gives an inline error and the input back unchanged', () => {
    expect(findReplace('abc (', '(', 'x', { ...plain, regex: true })).toEqual({ text: 'abc (', count: 0, error: 'That pattern is not valid' });
  });
  it('regex mode replaces with capture groups; oversize input and nested quantifiers are refused', () => {
    expect(findReplace('2026-12', '(\\d+)-(\\d+)', '$2/$1', { ...plain, wholeWord: false, regex: true })).toMatchObject({ text: '12/2026', count: 1 });
    expect(findReplace('cat concat', 'c(a)t', '[$1]', { ...plain, regex: true }).text).toBe('[a] concat');
    expect(findReplace('x'.repeat(REGEX_INPUT_MAX + 1), 'x', 'y', { ...plain, regex: true }).error).toMatch(/too long/i);
    expect(findReplace('aaaa', '(a+)+$', 'y', { ...plain, regex: true }).error).toMatch(/not valid|too complex/i);
  });
});

describe('repeatText (AC-8)', () => {
  it('"ab" three times with a space', () => {
    expect(repeatText('ab', 3, 'space')).toEqual({ text: 'ab ab ab', used: 3, capped: false });
  });
  it('new line separator', () => {
    expect(repeatText('ab', 2, 'newline').text).toBe('ab\nab');
  });
  it('caps the count and the output size and reports it', () => {
    expect(repeatText('ab', REPEAT_MAX_COUNT + 5, 'none')).toMatchObject({ used: REPEAT_MAX_COUNT, capped: true });
    const big = repeatText('x'.repeat(10_000), 1000, 'none');
    expect(big.capped).toBe(true);
    expect(big.text.length).toBeLessThanOrEqual(200_000);
  });
});

describe('reverseText (AC-9)', () => {
  it('reverses by character with the emoji and accents intact', () => {
    expect(reverseText('a👍b', 'chars')).toBe('b👍a');
    expect(reverseText('éa', 'chars')).toBe('aé');
  });
  it('reverses word order per line and line order', () => {
    expect(reverseText('one two three\nfour five', 'words')).toBe('three two one\nfive four');
    expect(reverseText('a\nb\nc', 'lines')).toBe('c\nb\na');
  });
});

describe('slugify (AC-10)', () => {
  it('lower-cases, strips accents, collapses separators and trims hyphens', () => {
    expect(slugify('  Héllo, Wörld!! 2026  ')).toBe('hello-world-2026');
  });
  it('gives an empty slug when nothing usable is left', () => {
    expect(slugify('!!! ???')).toBe('');
  });
});

describe('readingTime (AC-11)', () => {
  it('400 words at 200 wpm is 2 minutes and reports the rate', () => {
    expect(readingTime(400, 200)).toEqual({ minutes: 2, wpm: 200 });
  });
  it('rounds partial minutes up, and is 0 for no words', () => {
    expect(readingTime(401, 200).minutes).toBe(3);
    expect(readingTime(0, 200).minutes).toBe(0);
  });
});
