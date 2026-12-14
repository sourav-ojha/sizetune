import { describe, it, expect } from 'vitest';
import { formatSql, formatHtml, minifyJson, minifyHtml, minifyCss, urlEncode, urlDecode, pxToRem, remToPx, type Out } from '../src/lib/codefmt';

const val = (r: Out) => { if (!r.ok) throw new Error(r.error); return r.output; };
const sql = (s: string, upper = true, indent = '  ') => val(formatSql(s, { indent, upper }));
const html = (s: string, indent = '  ') => val(formatHtml(s, { indent }));

describe('SQL formatter (AC-7)', () => {
  it('AC-7: uppercase keywords, each clause on its own line, and formatting again changes nothing', () => {
    const out = sql('select a,b from t where x=1');
    expect(out).toBe('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1');
    expect(sql(out)).toBe(out);
  });
  it('leaves keyword case alone when asked, and never touches identifiers or strings', () => {
    expect(sql("select Name from Users where city = 'select from'", false)).toBe("select\n  Name\nfrom\n  Users\nwhere\n  city = 'select from'");
    expect(sql("select 1 -- from t\nfrom d")).toBe('SELECT\n  1 -- from t\nFROM\n  d');
  });
  it('indents with 4 spaces or a tab', () => {
    expect(sql('select a from t', true, '    ')).toBe('SELECT\n    a\nFROM\n    t');
    expect(sql('select a from t', true, '\t')).toBe('SELECT\n\ta\nFROM\n\tt');
  });
  it('puts joins, AND and OR on their own lines, keeps BETWEEN x AND y and function calls together', () => {
    const out = sql('select count(*), u.name from users u left join orders o on o.uid=u.id and o.ok=1 where a between 1 and 5 and b in (1,2) or c is null group by u.name order by 1 desc limit 10');
    expect(out).toBe([
      'SELECT', '  count(*),', '  u.name', 'FROM', '  users u', '  LEFT JOIN orders o ON o.uid = u.id', '    AND o.ok = 1',
      'WHERE', '  a BETWEEN 1 AND 5', '  AND b IN (1, 2)', '  OR c IS NULL', 'GROUP BY', '  u.name', 'ORDER BY', '  1 DESC', 'LIMIT', '  10',
    ].join('\n'));
    expect(sql(out)).toBe(out);
  });
  it('lays a subquery out on its own indented lines and several statements apart by a blank line', () => {
    const out = sql('select * from (select id from t) x; delete from t where id = -1;');
    expect(out).toBe('SELECT\n  *\nFROM\n  (\n    SELECT\n      id\n    FROM\n      t\n  ) x;\n\nDELETE FROM\n  t\nWHERE\n  id = -1;');
    expect(sql(out)).toBe(out);
  });
  it('a line comment before AND or a closing bracket leaves no blank line, and the result is stable', () => {
    const out = sql('select a from t where a=1 -- first\nand b=2');
    expect(out).toBe('SELECT\n  a\nFROM\n  t\nWHERE\n  a = 1 -- first\n  AND b = 2');
    expect(out.split('\n').every((l) => l.trim() !== '')).toBe(true);
    expect(sql(out)).toBe(out);
  });
  it('keeps bracketed names, array subscripts and double negatives as they are', () => {
    expect(sql('select [my col], arr[1] from [dbo].[my table] where x = - -1')).toBe('SELECT\n  [my col],\n  arr[1]\nFROM\n  [dbo].[my table]\nWHERE\n  x = - -1');
  });
  it('reports an unclosed string or comment with its position instead of guessing', () => {
    const r = formatSql("select 'abc from t", { indent: '  ', upper: true });
    expect(r).toMatchObject({ ok: false });
    expect(!r.ok && r.error).toMatch(/SQL.*string.*position 8/);
    expect(formatSql('select /* oops', { indent: '  ', upper: true }).ok).toBe(false);
  });
  it('empty input gives empty output', () => expect(sql('  ')).toBe(''));
});

describe('HTML formatter (AC-8)', () => {
  it('AC-8: children go on separate indented lines and text is unchanged', () => {
    expect(html('<div><p>Hi</p></div>')).toBe('<div>\n  <p>Hi</p>\n</div>');
  });
  it('is stable when run again, keeps void tags, attributes in quotes, comments and the doctype', () => {
    const out = html('<!DOCTYPE html><ul class="a  b" data-x=\'1  2\'><!-- c --><li>One</li><li>Two<br>three</li></ul><img src="x.png" alt="">');
    expect(out).toBe('<!DOCTYPE html>\n<ul class="a  b" data-x=\'1  2\'>\n  <!-- c -->\n  <li>One</li>\n  <li>Two<br>three</li>\n</ul>\n<img src="x.png" alt="">');
    expect(html(out)).toBe(out);
  });
  it('keeps inline markup inside a line of text and collapses runs of spaces in text', () => {
    expect(html('<p>Some   <b>bold</b>\n and <a href="/x">a link</a>.</p>')).toBe('<p>Some <b>bold</b> and <a href="/x">a link</a>.</p>');
  });
  it('leaves script, style and pre content exactly as written, and uses a 4-space indent on request', () => {
    const out = html('<div><pre>a\n   b</pre><script>\nif (a<b) {\n  x();\n}\n</script></div>', '    ');
    expect(html(out, '    ')).toBe(out);
    expect(out).toBe('<div>\n    <pre>a\n   b</pre>\n    <script>\nif (a<b) {\n  x();\n}\n    </script>\n</div>');
  });
  it('an unquoted attribute value that ends in a slash is not read as a self-closing tag', () => {
    expect(html('<a href=/>Home</a>')).toBe('<a href=/>Home</a>');
    expect(html('<br/><hr />')).toBe('<br />\n<hr />');
  });
  it('markup nested far too deeply is a message, not a crash', () => {
    const deep = '<div>'.repeat(50_000) + 'x' + '</div>'.repeat(50_000);
    expect(formatHtml(deep, { indent: '  ' })).toMatchObject({ ok: false });
    expect(minifyHtml(deep)).toMatchObject({ ok: false });
  });
  it('treats the input as text only: markup is never rendered, and a stray closing tag is kept as it is', () => {
    expect(html('<p>x</p></div>')).toBe('<p>x</p>\n</div>');
  });
});

describe('large input', () => {
  it('formats about 1 MB of SQL and of HTML in well under two seconds, and refuses more than the cap', () => {
    const q = 'select a, b from t where x = 1 and y in (1, 2);\n'.repeat(20_000);
    const h = '<div><p>Hello <b>there</b></p><ul><li>a</li></ul></div>'.repeat(18_000);
    const t = performance.now();
    expect(formatSql(q, { indent: '  ', upper: true }).ok).toBe(true);
    expect(formatHtml(h, { indent: '  ' }).ok).toBe(true);
    expect(performance.now() - t).toBeLessThan(2000);
    expect(formatSql('a'.repeat(1_000_001), { indent: '  ', upper: true })).toMatchObject({ ok: false });
  });
});

describe('minifiers (AC-9)', () => {
  it('AC-9: JSON loses whitespace and parses to the same value', () => {
    const src = '{\n  "a": [1, 2,  3],\n  "b": { "c": "x  y" }\n}';
    const out = val(minifyJson(src));
    expect(out).toBe('{"a":[1,2,3],"b":{"c":"x  y"}}');
    expect(JSON.parse(out)).toEqual(JSON.parse(src));
  });
  it('invalid JSON is an error that names JSON', () => {
    const r = minifyJson('{"a":');
    expect(!r.ok && r.error).toMatch(/^This is not valid JSON/);
  });
  it('HTML: drops comments and layout whitespace but keeps the space between inline tags and pre content', () => {
    const out = val(minifyHtml('<div>\n  <!-- hi -->\n  <p>Hello   <b>a</b> <i>b</i></p>\n  <pre>x\n  y</pre>\n</div>'));
    expect(out).toBe('<div><p>Hello <b>a</b> <i>b</i></p><pre>x\n  y</pre></div>');
  });
  it('CSS: drops comments and spaces, keeps strings, calc spacing and the last rule', () => {
    const out = val(minifyCss('/* c */\na  >  b , c {\n  color: red;\n  content: "a  b; c";\n  width: calc(100% - 2px);\n}\n'));
    expect(out).toBe('a>b,c{color:red;content:"a  b; c";width:calc(100% - 2px)}');
  });
});

describe('URL encode and decode (AC-10)', () => {
  it('AC-10: component mode encodes a space and an ampersand', () => {
    expect(val(urlEncode('a b&c', 'component'))).toBe('a%20b%26c');
  });
  it('full-URI mode keeps the characters that give a web address its shape', () => {
    expect(val(urlEncode('https://x.com/a b?q=1&r=é#top', 'uri'))).toBe('https://x.com/a%20b?q=1&r=%C3%A9#top');
  });
  it('AC-10: a cut-off percent sequence is reported with its position', () => {
    const r = urlDecode('%E0%A4%A', 'component');
    expect(r).toMatchObject({ ok: false });
    expect(!r.ok && r.error).toMatch(/malformed.*%A.*position 7/i);
  });
  it('a sequence that is not valid UTF-8 is reported, and a good one decodes', () => {
    expect(urlDecode('%E0%A4', 'component').ok).toBe(false);
    expect(val(urlDecode('%E0%A4%85', 'component'))).toBe('अ');
  });
  it('plus is kept as a plus unless the form option is on; full-URI decode keeps reserved escapes', () => {
    expect(val(urlDecode('a+b%20c', 'component'))).toBe('a+b c');
    expect(val(urlDecode('a+b%20c', 'component', true))).toBe('a b c');
    expect(val(urlDecode('/a%26b%20c', 'uri'))).toBe('/a%26b c');
  });
});

describe('px to rem (AC-11)', () => {
  it('AC-11: 24 px is 1.5 rem and 0.75 rem is 12 px at a root of 16', () => {
    expect(pxToRem(24, 16)).toEqual({ ok: true, value: 1.5 });
    expect(remToPx(0.75, 16)).toEqual({ ok: true, value: 12 });
  });
  it('AC-11: a root of 0 or less, or a value that is not a number, is an error', () => {
    for (const root of [0, -16, NaN]) expect(pxToRem(24, root)).toMatchObject({ ok: false });
    expect(remToPx(Infinity, 16)).toMatchObject({ ok: false });
  });
  it('rounds to at most 4 decimals and the table follows the root size', () => {
    expect(pxToRem(10, 3)).toEqual({ ok: true, value: 3.3333 });
    expect(remToPx(1.5, 10)).toEqual({ ok: true, value: 15 });
  });
});
