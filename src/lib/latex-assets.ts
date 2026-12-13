// The KaTeX stylesheet and its woff2 fonts as text and data URIs, for the downloadable image. This module is imported on demand
// (when a download is made), so these bytes are only fetched by a person who downloads, and only on the LaTeX page.
import katexCss from 'katex/dist/katex.min.css?raw';

const files = import.meta.glob('../../node_modules/katex/dist/fonts/*.woff2', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;

/** Font file name (KaTeX_Main-Regular.woff2) to its data URI. */
export const fontData: Record<string, string> = Object.fromEntries(Object.entries(files).map(([path, uri]) => [path.split('/').pop()!, uri]));
export { katexCss };
