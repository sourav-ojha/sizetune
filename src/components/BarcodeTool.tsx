import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { barcodeSvg, drawBarcode, encodeBarcode, type BarcodeFormat } from '../lib/barcode';
import { btnPrimary, btnSecondary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { canvasToBlob } from '../lib/canvas-blob';

const FORMATS: Array<[BarcodeFormat, string]> = [['code128', 'Code 128 (letters, digits, punctuation)'], ['ean13', 'EAN-13 (12 or 13 digits)']];

/** Makes a Code 128 or EAN-13 barcode. Everything runs in the browser; nothing is stored or sent. */
export default function BarcodeTool() {
  const [format, setFormat] = useState<BarcodeFormat>('code128');
  const [value, setValue] = useState('');
  const [pngUrl, setPngUrl] = useState('');
  const [svgUrl, setSvgUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const trimmed = value.trim();
  const result = useMemo(() => (trimmed === '' ? null : encodeBarcode(format, trimmed)), [format, trimmed]);
  const ok = result?.ok ? result : null;
  const error = result && !result.ok ? result.error : '';

  useEffect(() => {
    setPngUrl(''); setSvgUrl('');
    if (!ok) return;
    const made: string[] = [];
    let alive = true;
    if (canvasRef.current) drawBarcode(canvasRef.current, ok.modules, ok.text, 3);
    const off = document.createElement('canvas');
    drawBarcode(off, ok.modules, ok.text, 4);
    void canvasToBlob(off, 'image/png').then((b) => { if (!b || !alive) return; const u = URL.createObjectURL(b); made.push(u); setPngUrl(u); });
    const svg = URL.createObjectURL(new Blob([barcodeSvg(ok.modules, ok.text)], { type: 'image/svg+xml' }));
    made.push(svg); setSvgUrl(svg);
    return () => { alive = false; for (const u of made) URL.revokeObjectURL(u); };
  }, [ok]);

  return (
    <section data-testid="tool" aria-label="Barcode generator" className={`${panelCls} lg:p-8`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <div>
            <label htmlFor="bc-format" className={labelCls}>Barcode type</label>
            <select id="bc-format" data-testid="bc-format" className={inputCls} value={format} onChange={(e) => setFormat((e.target as HTMLSelectElement).value as BarcodeFormat)}>
              {FORMATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bc-value" className={labelCls}>Code to encode</label>
            <input id="bc-value" data-testid="bc-value" type="text" autoComplete="off" spellcheck={false} className={inputCls} value={value}
              aria-invalid={error ? true : undefined} aria-describedby={error ? 'bc-value-hint bc-value-err' : 'bc-value-hint'} onInput={(e) => setValue((e.target as HTMLInputElement).value)} />
            <p id="bc-value-hint" className={hintCls}>{format === 'ean13' ? 'Type 12 digits and the last (check) digit is added for you, or type all 13 and it is checked.' : 'Letters, digits and punctuation. An even number of digits gives a shorter barcode.'}</p>
            {error && <p id="bc-value-err" data-testid="bc-error" className={errCls}>{error}</p>}
          </div>
        </div>

        <div className="space-y-4">
          <div role="status" aria-live="polite" data-testid="bc-status">
            {!result && <p className={hintCls} data-testid="bc-empty">Enter a code to make a barcode.</p>}
            {ok && <p className={hintCls} data-testid="bc-info">{ok.modules.length} modules wide. Encoded: <span data-testid="bc-text">{ok.text}</span></p>}
          </div>
          <div className={ok ? 'flex justify-center overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4' : 'hidden'}>
            <canvas ref={canvasRef} data-testid="bc-canvas" role="img" aria-label="The barcode" className="h-auto max-w-full [image-rendering:pixelated]" />
          </div>
          {ok && (
            <div className="flex flex-wrap gap-3">
              <a data-testid="bc-png" href={pngUrl || undefined} download="barcode.png" aria-disabled={!pngUrl} className={btnPrimary}>Download PNG</a>
              <a data-testid="bc-svg" href={svgUrl || undefined} download="barcode.svg" aria-disabled={!svgUrl} className={btnSecondary}>Download SVG</a>
            </div>
          )}
          {ok && <p className={hintCls}>Scan a printed copy with a barcode scanner or phone app before you use it on products. Keep the white margins and print it at least 3 centimetres wide.</p>}
        </div>
      </div>
    </section>
  );
}
