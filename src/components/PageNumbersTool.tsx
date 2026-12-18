import { useState } from 'preact/hooks';
import PdfDrop, { PdfMessages } from './pdf/PdfDrop';
import PdfResult, { useOutput } from './pdf/PdfResult';
import { failText, stem } from './pdf/intake';
import { useSinglePdf } from './pdf/useSinglePdf';
import { formatSize } from './tool/format';
import { btnPrimary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { numberLabels, numberPdf, type NumberPosition } from '../lib/pdf-pages';

const POSITIONS: Array<[NumberPosition, string]> = [
  ['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'],
  ['top-center', 'Top centre'], ['top-right', 'Top right'], ['top-left', 'Top left'],
];
const SIZES: Array<[number, string]> = [[10, 'Small'], [12, 'Medium'], [16, 'Large']];
const MAX_FIRST = 999999;

/** Writes page numbers on a PDF from a chosen page, starting at a chosen number. The text is drawn in a built-in font, so nothing is downloaded. */
export default function PageNumbersTool() {
  const { out, set, clear } = useOutput();
  const [error, setError] = useState<string | null>(null);
  const [startText, setStartText] = useState('1');
  const [firstText, setFirstText] = useState('1');
  const [position, setPosition] = useState<NumberPosition>('bottom-center');
  const [size, setSize] = useState(12);
  const [busy, setBusy] = useState(false);
  const dropResult = () => { clear(); setError(null); };
  const { loaded, messages, status, setStatus, reading, accept, inputRef } = useSinglePdf(dropResult);

  const start = /^\d+$/.test(startText.trim()) ? Number(startText) : NaN;
  const first = /^\d+$/.test(firstText.trim()) ? Number(firstText) : NaN;
  const startError = loaded && !(start >= 1 && start <= loaded.pageCount) ? `Choose a page from 1 to ${loaded.pageCount}.` : null;
  const firstError = !(first >= 0 && first <= MAX_FIRST) ? `Type a whole number from 0 to ${MAX_FIRST}.` : null;
  const ready = !!loaded && !startError && !firstError && !busy;
  const preview = loaded && ready ? numberLabels(loaded.pageCount, start, first).filter((l) => l !== null) : [];

  const make = async () => {
    if (!loaded || !ready) return;
    dropResult(); setBusy(true);
    try {
      const bytes = await numberPdf(new Uint8Array(await loaded.file.arrayBuffer()), { startPage: start, firstNumber: first, position, fontSize: size }, loaded.file.name);
      const made = set(bytes, 'application/pdf', { filename: `${stem(loaded.file.name)}-numbered.pdf`, pages: loaded.pageCount, note: `Numbers ${first} to ${first + preview.length - 1} were added on pages ${start} to ${loaded.pageCount}.` });
      setStatus(`PDF ready: ${loaded.pageCount} pages, ${formatSize(made.bytes)}.`);
    } catch (e) { setError(failText(e)); } finally { setBusy(false); }
  };
  const change = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); dropResult(); };

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Add page numbers to a PDF" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Add page numbers to a PDF</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <PdfDrop inputRef={inputRef} hasFile={!!loaded} disabled={busy || reading} onFiles={(fs) => { void accept(fs); }} />
          <PdfMessages messages={messages} />
          {loaded ? (
            <p className="text-slate-900" data-testid="pdf-file"><span className="font-semibold">{loaded.file.name}</span>: <span data-testid="pdf-count">{loaded.pageCount} page{loaded.pageCount === 1 ? '' : 's'}</span>, {formatSize(loaded.file.size)}</p>
          ) : <p className={hintCls} data-testid="pdf-empty">Add one PDF. Then choose where the numbers start and where they go.</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pdf-start" className={labelCls}>Start on page</label>
              <input id="pdf-start" data-testid="start-page" type="text" inputMode="numeric" autoComplete="off" className={inputCls} disabled={!loaded} value={startText}
                aria-invalid={startError ? 'true' : 'false'} aria-describedby={startError ? 'pdf-start-err' : undefined} onInput={(e) => change(setStartText)((e.currentTarget as HTMLInputElement).value)} />
              {startError && <p id="pdf-start-err" role="alert" data-testid="start-error" className={errCls}>{startError}</p>}
            </div>
            <div>
              <label htmlFor="pdf-first" className={labelCls}>First number</label>
              <input id="pdf-first" data-testid="first-number" type="text" inputMode="numeric" autoComplete="off" className={inputCls} disabled={!loaded} value={firstText}
                aria-invalid={firstError ? 'true' : 'false'} aria-describedby={firstError ? 'pdf-first-err' : undefined} onInput={(e) => change(setFirstText)((e.currentTarget as HTMLInputElement).value)} />
              {firstError && <p id="pdf-first-err" role="alert" data-testid="first-error" className={errCls}>{firstError}</p>}
            </div>
            <div>
              <label htmlFor="pdf-position" className={labelCls}>Position</label>
              <select id="pdf-position" data-testid="position" className={inputCls} value={position} onChange={(e) => change(setPosition)((e.currentTarget as HTMLSelectElement).value as NumberPosition)}>
                {POSITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pdf-size-sel" className={labelCls}>Size</label>
              <select id="pdf-size-sel" data-testid="size" className={inputCls} value={String(size)} onChange={(e) => change(setSize)(Number((e.currentTarget as HTMLSelectElement).value))}>
                {SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          {loaded && preview.length > 0 && <p className={hintCls} data-testid="number-preview">Pages {start} to {loaded.pageCount} get the numbers {first} to {first + preview.length - 1}.{start > 1 ? ` Pages before ${start} are left without a number.` : ''}</p>}

          {error && <div role="alert" data-testid="pdf-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          <button type="button" data-testid="make" className={btnPrimary} disabled={!ready} onClick={() => { void make(); }}>{busy ? 'Working…' : 'Add page numbers'}</button>
          {out && <PdfResult out={out} />}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune adds the numbers in your browser. The site's code does not upload the PDF, and SizeTune keeps no copy. Your original file is not changed.</p>
      </section>
    </div>
  );
}
