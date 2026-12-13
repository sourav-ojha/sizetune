import { useState } from 'preact/hooks';
import PdfDrop, { PdfMessages } from './pdf/PdfDrop';
import PdfResult, { useOutput } from './pdf/PdfResult';
import { failText, stem } from './pdf/intake';
import { useSinglePdf } from './pdf/useSinglePdf';
import { formatSize } from './tool/format';
import { btnPrimary, btnToggleOff, btnToggleOn, errCls, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { extractPages, parseRanges, splitByRanges } from '../lib/pdf-pages';
import { makeZip, uniqueNames } from '../lib/zip';

type Mode = 'one' | 'each';

/** Pulls chosen pages out of a PDF, as one PDF or as one file per range. Splitting and extracting are the same job, so they share this page. */
export default function SplitPdfTool() {
  const { out, set, clear } = useOutput();
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>('one');
  const [busy, setBusy] = useState(false);
  const dropResult = () => { clear(); setError(null); };
  const { loaded, messages, status, setStatus, reading, accept, inputRef } = useSinglePdf(dropResult);

  const parsed = loaded && text.trim() ? parseRanges(text, loaded.pageCount) : null;
  const rangeError = parsed && !parsed.ok ? parsed.error.message : null;
  const ready = !!loaded && !!parsed && parsed.ok && !busy;

  const make = async () => {
    if (!loaded || !parsed || !parsed.ok || busy) return;
    dropResult(); setBusy(true);
    try {
      const src = new Uint8Array(await loaded.file.arrayBuffer());
      const base = stem(loaded.file.name);
      if (mode === 'one') {
        const bytes = await extractPages(src, parsed.pages, loaded.file.name);
        const made = set(bytes, 'application/pdf', { filename: `${base}-pages.pdf`, pages: parsed.pages.length });
        setStatus(`PDF ready: ${parsed.pages.length} pages, ${formatSize(made.bytes)}.`);
      } else {
        const parts = await splitByRanges(src, parsed.ranges, loaded.file.name);
        const names = uniqueNames(parsed.ranges.map((r) => `${base}-${r.from === r.to ? r.from : `${r.from}-${r.to}`}.pdf`));
        const zip = makeZip(parts.map((data, i) => ({ name: names[i], data })));
        const made = set(zip, 'application/zip', { filename: `${base}-parts.zip`, pages: parsed.pages.length, parts: parts.length, note: 'The ZIP holds one PDF for each range you typed.' });
        setStatus(`ZIP ready: ${parts.length} files, ${formatSize(made.bytes)}.`);
      }
    } catch (e) { setError(failText(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Split or extract PDF pages" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Split a PDF or extract pages</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <PdfDrop inputRef={inputRef} hasFile={!!loaded} disabled={busy || reading} onFiles={(fs) => { void accept(fs); }} />
          <PdfMessages messages={messages} />
          {loaded ? (
            <p className="text-slate-900" data-testid="pdf-file"><span className="font-semibold">{loaded.file.name}</span>: <span data-testid="pdf-count">{loaded.pageCount} page{loaded.pageCount === 1 ? '' : 's'}</span>, {formatSize(loaded.file.size)}</p>
          ) : <p className={hintCls} data-testid="pdf-empty">Add one PDF. Then type the pages you want.</p>}

          <div>
            <label htmlFor="pdf-pages-text" className={labelCls}>Pages to keep</label>
            <input
              id="pdf-pages-text" data-testid="ranges" type="text" inputMode="text" autoComplete="off" spellcheck={false} className={inputCls} placeholder="1-3, 5"
              disabled={!loaded} value={text} aria-invalid={rangeError ? 'true' : 'false'} aria-describedby={rangeError ? 'pdf-pages-err pdf-pages-hint' : 'pdf-pages-hint'}
              onInput={(e) => { setText((e.currentTarget as HTMLInputElement).value); dropResult(); }}
            />
            <p id="pdf-pages-hint" className={hintCls}>Page numbers and ranges separated by commas, for example 1-3, 5. A page you type twice is copied twice, and pages come out in the order you type them.</p>
            {rangeError && <p id="pdf-pages-err" role="alert" data-testid="range-error" className={errCls}>{rangeError}</p>}
          </div>

          <fieldset className={fieldsetCls}>
            <legend className={legendCls}>Result</legend>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-testid="mode-one" aria-pressed={mode === 'one'} className={mode === 'one' ? btnToggleOn : btnToggleOff} onClick={() => { setMode('one'); dropResult(); }}>One PDF with these pages</button>
              <button type="button" data-testid="mode-each" aria-pressed={mode === 'each'} className={mode === 'each' ? btnToggleOn : btnToggleOff} onClick={() => { setMode('each'); dropResult(); }}>One file per range (ZIP)</button>
            </div>
          </fieldset>

          {error && <div role="alert" data-testid="pdf-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          <button type="button" data-testid="make" className={btnPrimary} disabled={!ready} onClick={() => { void make(); }}>{busy ? 'Working…' : mode === 'one' ? 'Make PDF' : 'Make ZIP'}</button>
          {out && <PdfResult out={out} what={mode === 'one' ? 'PDF' : 'ZIP'} />}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune works on the PDF in your browser. The site's code does not upload it, and SizeTune keeps no copy. Your original file is not changed.</p>
      </section>
    </div>
  );
}
