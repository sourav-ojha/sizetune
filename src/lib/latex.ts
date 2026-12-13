// LaTeX to image (FEATURE-056). Pure helpers: no network, no storage. The renderer is KaTeX (MIT licence), which is imported only here, so the
// KaTeX script and stylesheet are in the chunk of the one page that uses this module and no other page requests them.
import katex from 'katex';

export type RenderResult = { ok: true; html: string } | { ok: false; message: string };

/** `trust` stays off, so commands that make links, load images or add classes (\href, \url, \includegraphics, \htmlClass) are refused. `maxExpand` bounds macro loops. */
const OPTIONS = { displayMode: true, throwOnError: true, trust: false, strict: 'ignore', output: 'htmlAndMathml', maxExpand: 1000 } as const;

/**
 * Renders the expression, or returns an error message that names the problem. Null when there is nothing to render.
 * With a `target` the elements are built through the DOM, which is what the page does: the site's CSP forbids inline style
 * attributes in markup text, and KaTeX sets its sizes through the DOM style object, which is allowed. Without one the markup is returned as a string.
 */
export function renderLatex(src: string, target?: HTMLElement): RenderResult | null {
  if (src.trim() === '') return null;
  try {
    if (target) { katex.render(src, target, OPTIONS); return { ok: true, html: '' }; }
    return { ok: true, html: katex.renderToString(src, OPTIONS) };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    return { ok: false, message: raw.replace(/^KaTeX parse error:\s*/, '').trim() || 'That could not be rendered.' };
  }
}

/** The KaTeX font families an element's rendering actually uses (by computed style), so an image embeds only those fonts. */
export function usedKatexFamilies(root: HTMLElement): Set<string> {
  const out = new Set<string>();
  for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))]) {
    for (const f of getComputedStyle(el).fontFamily.split(',')) {
      const name = f.trim().replace(/^["']|["']$/g, '');
      if (name.startsWith('KaTeX_')) out.add(name);
    }
  }
  return out;
}

/** The most pixels a PNG may have. Browsers refuse or blank canvases much bigger than this. */
export const MAX_PNG_PIXELS = 16_000_000;

/** PNG pixel size for a rendering of `width` x `height` CSS pixels at a scale, or null when it is empty or too big to make. */
export function pngSize(width: number, height: number, scale: number): { width: number; height: number } | null {
  const w = Math.ceil(width * scale), h = Math.ceil(height * scale);
  if (!(w > 0) || !(h > 0) || w * h > MAX_PNG_PIXELS) return null;
  return { width: w, height: h };
}

/**
 * The KaTeX stylesheet for a standalone image: only the @font-face rules for fonts the expression uses, with the woff2 file
 * embedded as a data URI (an image cannot load files from the site), and the layout rules unchanged.
 */
export function exportCss(css: string, fontData: Record<string, string>, families: Iterable<string>): string {
  const used = new Set(families);
  return css.replace(/@font-face\s*\{[^}]*\}/g, (face) => {
    const family = /font-family:\s*"?([\w-]+)"?/.exec(face)?.[1] ?? '';
    const file = /url\(\s*"?[^")]*?([\w-]+\.woff2)"?\s*\)/.exec(face)?.[1] ?? '';
    const data = fontData[file];
    if (!used.has(family) || !data) return '';
    return face.replace(/src:[^;}]*/, `src:url(${data}) format("woff2")`);
  });
}

/** A self-contained SVG file: the KaTeX markup inside a foreignObject, with its stylesheet. `inner` must be well-formed XHTML. */
export function buildSvg(o: { inner: string; width: number; height: number; css: string }): string {
  const { inner, width, height, css } = o;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<style><![CDATA[${css}]]></style>`
    + `<foreignObject x="0" y="0" width="${width}" height="${height}">${inner}</foreignObject></svg>`;
}
