import { describe, it, expect } from 'vitest';
import { renderLatex, buildSvg, pngSize, exportCss, MAX_PNG_PIXELS } from '../src/lib/latex';

describe('renderLatex (AC-1)', () => {
  it('renders x^2 to KaTeX markup', () => {
    const r = renderLatex('x^2');
    expect(r).toMatchObject({ ok: true });
    expect(r && r.ok && r.html).toContain('katex-html');
    expect(r && r.ok && r.html).toContain('msupsub'); // the superscript really was laid out
  });

  it('gives nothing to render for empty or blank input', () => {
    expect(renderLatex('')).toBeNull();
    expect(renderLatex('  \n ')).toBeNull();
  });

  it('reports invalid LaTeX as a message naming the problem, without throwing', () => {
    const unknown = renderLatex('\\notacommand{x}');
    expect(unknown).toMatchObject({ ok: false });
    expect(unknown && !unknown.ok && unknown.message).toContain('\\notacommand');
    const unclosed = renderLatex('\\frac{1}{');
    expect(unclosed && !unclosed.ok && unclosed.message.length).toBeGreaterThan(0);
  });

  it('makes no link or image element from link commands (trust is off)', () => {
    for (const src of ['\\href{javascript:alert(1)}{click}', '\\url{javascript:alert(1)}', '\\includegraphics{https://example.com/a.png}', '\\htmlClass{x}{y}']) {
      const r = renderLatex(src);
      const html = r && r.ok ? r.html : '';
      expect(html).not.toMatch(/<a[\s>]|href=|<img|\ssrc=/i);
    }
  });
});

describe('PNG size (AC-2)', () => {
  it('scales the image and refuses a canvas that is too large to make', () => {
    expect(pngSize(100, 50, 2)).toEqual({ width: 200, height: 100 });
    expect(pngSize(100.2, 50, 1)).toEqual({ width: 101, height: 50 });
    expect(pngSize(MAX_PNG_PIXELS, 2, 1)).toBeNull();
    expect(pngSize(0, 10, 2)).toBeNull();
  });
});

describe('SVG and fonts (AC-2)', () => {
  const faces = (n: string) => `@font-face{font-family:KaTeX_${n};src:url(fonts/KaTeX_${n}.woff2) format("woff2"),url(fonts/KaTeX_${n}.woff) format("woff"),url(fonts/KaTeX_${n}.ttf) format("truetype")}`;
  const css = `${faces('Main')}${faces('Math')}.katex{font:normal 1.21em KaTeX_Main}`;

  it('keeps only the fonts that are used, embedded as data URIs, and drops the other formats', () => {
    const out = exportCss(css, { 'KaTeX_Main.woff2': 'data:font/woff2;base64,AAA', 'KaTeX_Math.woff2': 'data:font/woff2;base64,BBB' }, ['KaTeX_Main']);
    expect(out).toContain('font-family:KaTeX_Main');
    expect(out).toContain('url(data:font/woff2;base64,AAA)');
    expect(out).not.toContain('KaTeX_Math');
    expect(out).not.toMatch(/\.woff[^2]|\.ttf|url\(fonts/);
    expect(out).toContain('.katex{'); // the layout rules stay
  });

  it('builds a self-contained SVG of the given size', () => {
    const svg = buildSvg({ inner: '<span class="katex">x</span>', width: 120, height: 60, css: '.katex{color:#000}' });
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="120" height="60" viewBox="0 0 120 60"');
    expect(svg).toContain('<foreignObject');
    expect(svg).toContain('<span class="katex">x</span>');
    expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/); // no outside address
  });
});
