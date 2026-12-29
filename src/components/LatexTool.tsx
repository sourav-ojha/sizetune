import { useEffect, useRef, useState } from 'preact/hooks';
import 'katex/dist/katex.min.css';
import { buildSvg, exportCss, pngSize, renderLatex, usedKatexFamilies } from '../lib/latex';
import { btnPrimary, btnSecondary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { canvasToBlob } from '../lib/canvas-blob';

const SCALES = [1, 2, 3, 4];
/** The layout of the image, in CSS pixels. The preview box has the same values, so what is shown is what is saved. */
const IMAGE_STYLE = 'display:inline-block;padding:16px;font-size:32px;line-height:1.2;white-space:nowrap;color:#000;background:transparent';

/** Renders LaTeX with KaTeX and saves it as a PNG or an SVG. Everything runs in the browser; nothing is stored or sent. */
export default function LatexTool() {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [shown, setShown] = useState(false);
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const previewRef = useRef<HTMLDivElement>(null);

  // KaTeX builds the preview through the DOM (see renderLatex), so no inline style text is needed.
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    el.replaceChildren();
    const r = renderLatex(src, el);
    el.querySelector<HTMLElement>('.katex-display')?.style.setProperty('margin', '0'); // the box already has its own padding; the copy in the image keeps this too
    setShown(r?.ok === true);
    setError(r && !r.ok ? r.message : '');
    setFailure('');
  }, [src]);

  /** The equation as a standalone SVG: the preview's elements with only the KaTeX fonts they use embedded in the file. */
  async function makeSvg() {
    const root = previewRef.current!;
    await document.fonts.ready;
    const rect = root.getBoundingClientRect();
    const width = Math.ceil(rect.width), height = Math.ceil(rect.height);
    const { katexCss, fontData } = await import('../lib/latex-assets');
    const copy = root.cloneNode(true) as HTMLElement;
    copy.removeAttribute('class');
    copy.style.cssText = IMAGE_STYLE;
    copy.querySelector('.katex-mathml')?.remove(); // the picture has no use for the hidden text version
    const svg = buildSvg({ inner: new XMLSerializer().serializeToString(copy), width, height, css: exportCss(katexCss, fontData, usedKatexFamilies(root)) });
    return { svg, width, height };
  }

  function save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function download(kind: 'png' | 'svg') {
    setBusy(true); setFailure('');
    try {
      const { svg, width, height } = await makeSvg();
      if (kind === 'svg') { save(new Blob([svg], { type: 'image/svg+xml' }), 'latex-equation.svg'); return; }
      const size = pngSize(width, height, scale);
      if (!size) { setFailure('This equation is too large to save as a PNG at that scale. Choose a smaller scale, or save the SVG.'); return; }
      // A data: URL, not a blob: URL: Chrome refuses to read back a canvas that drew an SVG with a foreignObject from a blob: URL.
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = size.width; canvas.height = size.height;
      const ctx = canvas.getContext('2d')!;
      // Embedded fonts can finish loading after the first draw, so draw until two draws in a row give the same pixels.
      let before: Uint8ClampedArray | null = null, settled = false;
      for (let i = 0; i < 40 && !settled; i++) {
        ctx.clearRect(0, 0, size.width, size.height);
        ctx.drawImage(img, 0, 0, size.width, size.height);
        const now = ctx.getImageData(0, 0, size.width, size.height).data;
        settled = before !== null && now.length === before.length && now.every((v, k) => v === before![k]);
        before = now;
        if (!settled) await new Promise((r) => setTimeout(r, 50));
      }
      if (!settled) throw new Error('unsettled');
      const png = await canvasToBlob(canvas, 'image/png');
      if (!png) throw new Error('empty');
      save(png, 'latex-equation.png');
    } catch {
      setFailure('This browser could not make the picture. Try the SVG download, or another browser.');
    } finally { setBusy(false); }
  }

  return (
    <section data-testid="tool" aria-label="LaTeX to image" className={`${panelCls} lg:p-8`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label htmlFor="latex-src" className={labelCls}>LaTeX</label>
            <textarea id="latex-src" data-testid="latex-input" rows={8} spellcheck={false} autoComplete="off" placeholder="x^2 + y^2 = z^2" aria-invalid={error ? 'true' : undefined} aria-describedby="latex-status" className={`${inputCls} resize-y font-mono`} value={src} onInput={(e) => setSrc(e.currentTarget.value)} />
            <p className={hintCls}>One equation, without the surrounding dollar signs. Full documents, packages and TikZ are not supported.</p>
          </div>
          <div>
            <label htmlFor="latex-scale" className={labelCls}>PNG scale</label>
            <select id="latex-scale" data-testid="latex-scale" className={inputCls} value={String(scale)} onChange={(e) => setScale(Number(e.currentTarget.value))}>
              {SCALES.map((s) => <option key={s} value={s}>{s}x{s === 1 ? ' (screen size)' : ''}</option>)}
            </select>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div id="latex-status" role="status" aria-live="polite" data-testid="latex-status">
            {error && <p className={errCls} data-testid="latex-error">Could not render this: {error}</p>}
            {!src.trim() && <p className={hintCls} data-testid="latex-empty">Type some LaTeX to see it here.</p>}
            {failure && <p className={errCls} data-testid="latex-failure">{failure}</p>}
          </div>
          <div className={shown ? 'overflow-auto rounded-2xl border border-slate-200 bg-white' : 'hidden'} data-testid="latex-box">
            <div ref={previewRef} data-testid="latex-preview" className="inline-block whitespace-nowrap bg-transparent p-[16px] text-[32px] leading-[1.2] text-black" />
          </div>
          {shown && (
            <div className="flex flex-wrap gap-3">
              <button type="button" data-testid="latex-png" disabled={busy} className={btnPrimary} onClick={() => download('png')}>Download PNG</button>
              <button type="button" data-testid="latex-svg" disabled={busy} className={btnSecondary} onClick={() => download('svg')}>Download SVG</button>
            </div>
          )}
          {shown && <p className={hintCls}>The picture has a transparent background and black text.</p>}
        </div>
      </div>
    </section>
  );
}
