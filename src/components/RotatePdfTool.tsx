import { useState } from 'preact/hooks';
import PdfDrop, { PdfMessages } from './pdf/PdfDrop';
import PdfResult, { useOutput } from './pdf/PdfResult';
import { failText, stem } from './pdf/intake';
import { useSinglePdf } from './pdf/useSinglePdf';
import { formatSize } from './tool/format';
import { btnPrimary, btnToggleOff, btnToggleOn, errCls, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { rotatePdf, selectPages, type PageMode } from '../lib/pdf-pages';

const ANGLES: Array<[number, string]> = [[90, '90° clockwise'], [180, '180°'], [270, '90° counter-clockwise']];
const MODES: Array<[PageMode, string]> = [['all', 'All pages'], ['odd', 'Odd pages'], ['even', 'Even pages'], ['range', 'Chosen pages']];

/** Turns all, odd, even or chosen pages of a PDF by 90, 180 or 270 degrees, on top of any turn they already have. */
export default function RotatePdfTool() {
  const { out, set, clear } = useOutput();
  const [error, setError] = useState<string | null>(null);
  const [angle, setAngle] = useState(90);
  const [mode, setMode] = useState<PageMode>('all');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const dropResult = () => { clear(); setError(null); };
  const { loaded, messages, status, setStatus, reading, accept, inputRef } = useSinglePdf(dropResult);

  const sel = loaded ? (mode === 'range' && !text.trim() ? null : selectPages(mode, text, loaded.pageCount)) : null;
  const rangeError = sel && !sel.ok ? sel.error.message : null;
  const ready = !!loaded && !!sel && sel.ok && sel.pages.length > 0 && !busy;

  const make = async () => {
    if (!loaded || !sel || !sel.ok || busy) return;
    dropResult(); setBusy(true);
    try {
      const bytes = await rotatePdf(new Uint8Array(await loaded.file.arrayBuffer()), sel.pages, angle, loaded.file.name);
      const made = set(bytes, 'application/pdf', { filename: `${stem(loaded.file.name)}-rotated.pdf`, pages: loaded.pageCount, note: `${sel.pages.length} page${sel.pages.length === 1 ? '' : 's'} turned by ${angle} degrees.` });
      setStatus(`PDF ready: ${sel.pages.length} pages rotated, ${formatSize(made.bytes)}.`);
    } catch (e) { setError(failText(e)); } finally { setBusy(false); }
  };
  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); dropResult(); };

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Rotate PDF pages" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Rotate pages of a PDF</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <PdfDrop inputRef={inputRef} hasFile={!!loaded} disabled={busy || reading} onFiles={(fs) => { void accept(fs); }} />
          <PdfMessages messages={messages} />
          {loaded ? (
            <p className="text-slate-900" data-testid="pdf-file"><span className="font-semibold">{loaded.file.name}</span>: <span data-testid="pdf-count">{loaded.pageCount} page{loaded.pageCount === 1 ? '' : 's'}</span>, {formatSize(loaded.file.size)}</p>
          ) : <p className={hintCls} data-testid="pdf-empty">Add one PDF. Then choose how far to turn it and which pages.</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className={fieldsetCls}>
              <legend className={legendCls}>Turn by</legend>
              <div className="flex flex-wrap gap-2">
                {ANGLES.map(([v, l]) => <button key={v} type="button" data-testid={`angle-${v}`} aria-pressed={angle === v} className={angle === v ? btnToggleOn : btnToggleOff} onClick={() => pick(setAngle)(v)}>{l}</button>)}
              </div>
            </fieldset>
            <fieldset className={fieldsetCls}>
              <legend className={legendCls}>Pages</legend>
              <div className="flex flex-wrap gap-2">
                {MODES.map(([v, l]) => <button key={v} type="button" data-testid={`pages-${v}`} aria-pressed={mode === v} className={mode === v ? btnToggleOn : btnToggleOff} onClick={() => pick(setMode)(v)}>{l}</button>)}
              </div>
            </fieldset>
          </div>
          {mode === 'range' && (
            <div>
              <label htmlFor="pdf-rotate-pages" className={labelCls}>Pages to turn</label>
              <input
                id="pdf-rotate-pages" data-testid="ranges" type="text" autoComplete="off" spellcheck={false} className={inputCls} placeholder="2, 4-6"
                disabled={!loaded} value={text} aria-invalid={rangeError ? 'true' : 'false'} aria-describedby={rangeError ? 'pdf-rotate-err pdf-rotate-hint' : 'pdf-rotate-hint'}
                onInput={(e) => { setText((e.currentTarget as HTMLInputElement).value); dropResult(); }}
              />
              <p id="pdf-rotate-hint" className={hintCls}>Page numbers and ranges separated by commas, for example 2, 4-6.</p>
              {rangeError && <p id="pdf-rotate-err" role="alert" data-testid="range-error" className={errCls}>{rangeError}</p>}
            </div>
          )}

          {error && <div role="alert" data-testid="pdf-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          <button type="button" data-testid="make" className={btnPrimary} disabled={!ready} onClick={() => { void make(); }}>{busy ? 'Working…' : 'Rotate PDF'}</button>
          {out && <PdfResult out={out} />}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune rotates the pages in your browser. The site's code does not upload the PDF, and SizeTune keeps no copy. Your original file is not changed.</p>
      </section>
    </div>
  );
}
