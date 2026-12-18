import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { convert, parseXml, flattenValue, MAX_CHARS, type ConvertResult, type Format } from '../src/lib/dataconv';

const run = async (input: string, from: Format, to: Format, o = {}): Promise<ConvertResult> => convert(input, from, to, { header: true, typed: false, ...o });
const json = async (input: string, from: Format, o = {}) => {
  const r = await run(input, from, 'json', o);
  if (!r.ok) throw new Error(r.error);
  return JSON.parse(r.output);
};

describe('CSV (AC-1, AC-2, edge cases)', () => {
  it('AC-1: header row becomes keys and cells stay strings', async () => {
    expect(await json('name,age\nAsha,30\nRaj,25', 'csv')).toEqual([{ name: 'Asha', age: '30' }, { name: 'Raj', age: '25' }]);
  });
  it('AC-1: the type option gives numbers and booleans, but keeps leading-zero codes and blanks as text', async () => {
    expect(await json('a,b,c,d\n30,true,007,', 'csv', { typed: true })).toEqual([{ a: 30, b: true, c: '007', d: '' }]);
  });
  it('AC-2: a quoted comma, a quoted newline and a doubled quote stay inside one value', async () => {
    const rows = await json('id,note\n1,"a, b"\n2,"line1\nline2"\n3,"say ""hi"""', 'csv');
    expect(rows.map((r: { note: string }) => r.note)).toEqual(['a, b', 'line1\nline2', 'say "hi"']);
  });
  it('detects a semicolon, tab or pipe delimiter', async () => {
    expect(await json('a;b\n1;2', 'csv')).toEqual([{ a: '1', b: '2' }]);
    expect(await json('a\tb\n1\t2', 'csv')).toEqual([{ a: '1', b: '2' }]);
    expect(await json('a|b\n1|2', 'csv')).toEqual([{ a: '1', b: '2' }]);
  });
  it('handles a BOM, mixed line endings and an empty trailing line', async () => {
    expect(await json('﻿a,b\r\n1,2\n3,4\r\n\r\n', 'csv')).toEqual([{ a: '1', b: '2' }, { a: '3', b: '4' }]);
  });
  it('renames repeated and blank column names and says so', async () => {
    const r = await run('a,a,\n1,2,3', 'csv', 'json');
    expect(r.ok && JSON.parse(r.output)).toEqual([{ a: '1', a_2: '2', column_3: '3' }]);
    expect(r.ok && r.notes.join(' ')).toMatch(/"a" was renamed "a_2"/);
  });
  it('without a header row gives a list of lists, and short rows are padded', async () => {
    expect(await json('1,2\n3,4', 'csv', { header: false })).toEqual([['1', '2'], ['3', '4']]);
    expect(await json('a,b,c\n1', 'csv')).toEqual([{ a: '1', b: '', c: '' }]);
  });
  it('AC-5: an unclosed quote and a row wider than the header are named errors with a record number', async () => {
    const q = await run('a,b\n1,"oops', 'csv', 'json');
    expect(q).toMatchObject({ ok: false, output: '' });
    expect(!q.ok && q.error).toMatch(/not valid CSV.*record 2/);
    const w = await run('a,b\n1,2,3', 'csv', 'json');
    expect(!w.ok && w.error).toMatch(/not valid CSV: record 2 has 3 values/);
  });
  it('NFR-2: a 1 MB CSV converts well inside a second', async () => {
    const rows = ['id,name,city,score'];
    for (let i = 0; i < 30_000; i++) rows.push(`${i},Person ${i},"City, ${i % 50}",${i * 3}`);
    expect(rows.join('\n').length).toBeGreaterThan(900_000);
    const t = performance.now();
    const r = await run(rows.join('\n'), 'csv', 'json');
    expect(performance.now() - t).toBeLessThan(1000);
    expect(r.ok && JSON.parse(r.output).length).toBe(rows.length - 1);
  });
});

describe('JSON to CSV (AC-6)', () => {
  it('writes a header row and quotes values that need it', async () => {
    const r = await run('[{"name":"Asha, K","age":30},{"name":"Raj","age":null}]', 'json', 'csv');
    expect(r.ok && r.output).toBe('name,age\n"Asha, K",30\nRaj,');
  });
  it('AC-6: nested objects flatten to dot keys and arrays to index keys, with the union of columns', async () => {
    const r = await run('[{"a":{"b":1},"tags":["x","y"]},{"a":{"c":true}}]', 'json', 'csv');
    expect(r.ok && r.output).toBe('a.b,tags.0,tags.1,a.c\n1,x,y,\n,,,true');
    expect(flattenValue({ a: { b: [] } })).toEqual({ 'a.b': '' });
  });
  it('writes a list of lists as it is, and a single object as one row', async () => {
    expect(await run('[["a","b"],[1,2]]', 'json', 'csv')).toMatchObject({ ok: true, output: 'a,b\n1,2' });
    expect(await run('{"x":1}', 'json', 'csv')).toMatchObject({ output: 'x\n1' });
    const mixed = await run('[{"a":1},[1]]', 'json', 'csv');
    expect(!mixed.ok && mixed.error).toMatch(/not a mix/);
  });
  it('round trips CSV to JSON to CSV', async () => {
    const csv = 'name,note\nAsha,"a, b"\nRaj,"two\nlines"';
    const j = await run(csv, 'csv', 'json');
    expect(j.ok && (await run(j.output, 'json', 'csv'))).toMatchObject({ output: csv });
  });
});

describe('YAML (AC-3, safety)', () => {
  it('AC-3: YAML to JSON and back keeps the same value', async () => {
    const v = await json('a: 1\nb:\n  - x\n  - y', 'yaml');
    expect(v).toEqual({ a: 1, b: ['x', 'y'] });
    const back = await run(JSON.stringify(v), 'json', 'yaml');
    expect(back.ok && back.output).toBe('a: 1\nb:\n  - x\n  - y');
    expect(await json(back.ok ? back.output : '', 'yaml')).toEqual(v);
  });
  it('resolves anchors, but rejects several documents and custom tags with a message', async () => {
    expect(await json('a: &x [1, 2]\nb: *x', 'yaml')).toEqual({ a: [1, 2], b: [1, 2] });
    const multi = await run('a: 1\n---\nb: 2', 'yaml', 'json');
    expect(!multi.ok && multi.error).toMatch(/more than one document/);
    const tag = await run('a: !!python/object/apply:os.system ["echo hi"]', 'yaml', 'json');
    expect(tag.ok).toBe(false);
    expect(!tag.ok && tag.error).toMatch(/tag/i);
  });
  it('AC-5: bad YAML names the format and the position', async () => {
    const r = await run('a: [1, 2\nb: 3', 'yaml', 'json');
    expect(r).toMatchObject({ ok: false, output: '' });
    expect(!r.ok && r.error).toMatch(/^This is not valid YAML: .*\(line \d+, column \d+\)/);
  });
});

describe('XML (AC-4, safety)', () => {
  it('AC-4: attributes and text are both kept in the @attr and #text shape, and the shape round-trips', async () => {
    const v = await json('<r><i id="1">a</i></r>', 'xml');
    expect(v).toEqual({ r: { i: { '@id': '1', '#text': 'a' } } });
    const back = await run(JSON.stringify(v), 'json', 'xml');
    expect(back.ok && back.output).toBe('<r>\n  <i id="1">a</i>\n</r>');
    expect(await json(back.ok ? back.output : '', 'xml')).toEqual(v);
  });
  it('repeated elements become a list, CDATA and character references become text, comments are dropped', async () => {
    const v = await json('<?xml version="1.0"?><!-- c --><a><b>1</b><b>2</b><c><![CDATA[<x> & y]]></c><d>&lt;&#65;&#x42;</d><e/></a>', 'xml');
    expect(v).toEqual({ a: { b: ['1', '2'], c: '<x> & y', d: '<AB', e: '' } });
  });
  it('keeps namespace prefixes as part of the names', async () => {
    expect(await json('<n:r xmlns:n="urn:x"><n:i>1</n:i></n:r>', 'xml')).toEqual({ 'n:r': { '@xmlns:n': 'urn:x', 'n:i': '1' } });
  });
  it('AC-5: mismatched tags report the format and the position', async () => {
    const r = await run('<a>\n  <b></c></a>', 'xml', 'json');
    expect(r).toMatchObject({ ok: false, output: '' });
    expect(!r.ok && r.error).toMatch(/not valid XML: expected <\/b> but found <\/c> \(line 2, column 6\)/);
  });
  it('refuses DOCTYPE entities and unknown entities, so nothing is ever expanded or fetched', async () => {
    const xxe = '<!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]><r>&x;</r>';
    expect(() => parseXml(xxe)).toThrow(/DOCTYPE declarations with entities/);
    expect(() => parseXml('<r>&x;</r>')).toThrow(/entity &x; is not supported/);
    expect(await json('<!DOCTYPE html><r>1</r>', 'xml')).toEqual({ r: '1' });
  });
  it('wraps data with no single top-level key in a root element and renames unusable names', async () => {
    const r = await run('first name,n\nAsha,1', 'csv', 'xml');
    expect(r.ok && r.output).toBe('<root>\n  <item>\n    <first_name>Asha</first_name>\n    <n>1</n>\n  </item>\n</root>');
    expect(r.ok && r.notes.join(' ')).toMatch(/wrapped in a root element.*"first name" as first_name/);
  });
  it('escapes text and attribute values', async () => {
    const r = await run('{"a":{"@t":"x\\"&","#text":"1<2"}}', 'json', 'xml');
    expect(r.ok && r.output).toBe('<a t="x&quot;&amp;">1&lt;2</a>');
  });
});

describe('input checks (AC-5)', () => {
  it('empty input gives empty output and no error', async () => {
    expect(await run('  \n', 'json', 'csv')).toEqual({ ok: true, output: '', notes: [] });
  });
  it('invalid JSON names the format', async () => {
    const r = await run('{"a":', 'json', 'yaml');
    expect(r).toMatchObject({ ok: false, output: '' });
    expect(!r.ok && r.error).toMatch(/^This is not valid JSON/);
  });
  it('binary content and oversize input are refused with a message before any parsing', async () => {
    const bin = await run('a,b\u0000\u0001', 'csv', 'json');
    expect(!bin.ok && bin.error).toMatch(/does not look like a text file/);
    const big = await run('a'.repeat(MAX_CHARS + 1), 'csv', 'json');
    expect(!big.ok && big.error).toMatch(/larger than 5 MB/);
  });
});

describe('robustness', () => {
  it('XML elements named like built-in JavaScript properties are kept as ordinary keys', async () => {
    expect(await json('<r><constructor>x</constructor><toString>y</toString><toString>z</toString></r>', 'xml')).toEqual({ r: { constructor: 'x', toString: ['y', 'z'] } });
    const csv = await run('__proto__,a\n1,2', 'csv', 'json');
    expect(csv.ok && csv.output).toContain('"__proto__": "1"');
  });
  it('namespaced XML survives XML to JSON to XML', async () => {
    const src = '<n:r xmlns:n="urn:x"><n:i>1</n:i></n:r>';
    const j = await run(src, 'xml', 'json');
    const back = await run(j.ok ? j.output : '', 'json', 'xml');
    expect(back.ok && back.output).toBe('<n:r xmlns:n="urn:x">\n  <n:i>1</n:i>\n</n:r>');
  });
  it('a YAML file of only comments is empty output, not an error', async () => {
    expect(await run('# nothing here\n', 'yaml', 'json')).toEqual({ ok: true, output: '', notes: [] });
  });
  it('renaming a repeated column never loses a value, even when the new name is already in the header', async () => {
    expect(await json('a,a,a_2\n1,2,3', 'csv')).toEqual([{ a: '1', a_2: '2', a_2_2: '3' }]);
  });
  it('data nested far too deeply is a message, not a crash or a "could not load" error', async () => {
    const r = await run('<a>'.repeat(60_000) + '</a>'.repeat(60_000), 'xml', 'json');
    expect(!r.ok && r.error).toMatch(/nested too deeply/);
  });
});

describe('dependencies (AC-12)', () => {
  it('package.json has no xlsx, and the added libraries are the permissively licensed ones', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(Object.keys(all).filter((n) => /^xlsx$|^@e965\/xlsx$/.test(n))).toEqual([]);
    const licence = (n: string) => JSON.parse(readFileSync(`node_modules/${n}/package.json`, 'utf8')).license;
    expect(licence('papaparse')).toBe('MIT');
    expect(licence('yaml')).toBe('ISC');
    expect(licence('@types/papaparse')).toBe('MIT');
  });
});
