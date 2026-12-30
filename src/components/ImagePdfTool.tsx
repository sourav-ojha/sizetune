import { useEffect, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { EngineError, getLimits, inspectSize, processImage } from './tool/engine';
import { formatBytesExact, formatCap, formatDims, formatSize } from './tool/format';
import { SNIFF_BYTES, sniffImage } from './tool/sniff';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, errCls, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { moveItem } from '../lib/join-layout';
import { MAX_IMAGES, MAX_TOTAL_BYTES, buildPdf, type MarginKey, type Orientation, type PageSizeKey } from '../lib/pdf-images';
import { fitPdf, parseLimit } from '../lib/pdf-target';

class PickError extends Error {}
interface Item { id: number; file: File; name: string; width: number; height: number; thumb: string }
interface Made { url: string; bytes: number; pages: number; sourceBytes: number; limit: { kb: number; bytes: number; met: boolean; reduced: boolean } | null }

/** JPEG quality for the pictures inside the PDF, and the longest side they are kept at. A page holds about 1,700 px of A4 at 150 dpi, so 2,000 px stays readable. */
const QUALITIES = [['90', 'High (larger file)'], ['80', 'Balanced'], ['60', 'Small (lower quality)']] as const;
/** With a size limit the tool chooses the quality: it starts here and goes down only as far as the limit needs. */
const LIMIT_QUALITY = 90;
const MAX_EDGE = 2000;
const LIMIT_PRESETS_KB = [50, 100, 200, 500];
const PAGE_SIZE_LABELS: Array<[PageSizeKey, string]> = [['a4', 'A4'], ['letter', 'Letter'], ['fit', 'Fit to image']];
const MARGIN_LABELS: Array<[MarginKey, string]> = [['none', 'None'], ['small', 'Small'], ['medium', 'Medium']];
const BUILD_FAILED = 'Could not build the PDF on this device. Try fewer or smaller images.';

/** Puts pictures into one PDF, one per page: add, order, choose the page, make. The pictures go through the resizer's JPEG step first so the file stays small, and again with a smaller budget if a KB limit asks for it. Nothing is uploaded. */
export default function ImagePdfTool() {
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const totalBytes = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [messages, setMessages] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState<PageSizeKey>('a4');
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [margin, setMargin] = useState<MarginKey>('small');
  const [quality, setQuality] = useState('80');
  const [limitText, setLimitText] = useState('');
  const limit = parseLimit(limitText);
  const limitRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;
  const madeRef = useRef<Made | null>(null);
  madeRef.current = made;
  const cap = getLimits().maxFileBytes;

  const load = async (file: File): Promise<Item> => {
    if (file.size > cap) throw new PickError(`${file.name}: larger than ${formatCap(cap)}.`);
    const kind = sniffImage(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer())).kind;
    if (!kind) throw new PickError(`${file.name}: not a JPEG, PNG or WebP image.`);
    const size = await inspectSize(file);
    return { id: nextId.current++, file, name: file.name, width: size.width, height: size.height, thumb: URL.createObjectURL(file) };
  };
  const dropResult = () => { if (madeRef.current) URL.revokeObjectURL(madeRef.current.url); setMade(null); setError(null); };
  const addFiles = async (files: File[]) => {
    const notes: string[] = [];
    const added: Item[] = [];
    for (const f of files) {
      if (itemsRef.current.length + added.length >= MAX_IMAGES) { notes.push(`${f.name}: left out, only ${MAX_IMAGES} images fit in one PDF.`); continue; }
      if (totalBytes.current + f.size > MAX_TOTAL_BYTES) { notes.push(`${f.name}: left out, the images together would be more than ${formatCap(MAX_TOTAL_BYTES)}.`); continue; }
      try { added.push(await load(f)); totalBytes.current += f.size; }
      catch (e) { notes.push(e instanceof PickError || e instanceof EngineError ? e.message : `${f.name}: could not be read. It may be damaged.`); }
    }
    if (added.length) { setItems((p) => [...p, ...added]); dropResult(); setStatus(`${added.length} image${added.length === 1 ? '' : 's'} added.`); }
    setMessages(notes);
  };
  useEffect(() => {
    const el = inputRef.current;
    const list = el?.files ? Array.from(el.files) : [];
    if (el && list.length) { void addFiles(list); el.value = ''; } // files chosen before the island hydrated would otherwise be invisible
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => {
      window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard);
      for (const p of itemsRef.current) URL.revokeObjectURL(p.thumb);
      if (madeRef.current) URL.revokeObjectURL(madeRef.current.url);
    };
  }, []);

  const remove = (id: number) => {
    const it = items.find((p) => p.id === id);
    if (it) { URL.revokeObjectURL(it.thumb); totalBytes.current -= it.file.size; }
    setItems((all) => all.filter((p) => p.id !== id));
    dropResult(); setStatus(it ? `${it.name} removed.` : '');
  };
  const move = (i: number, dir: -1 | 1) => { setItems((all) => moveItem(all, i, dir)); dropResult(); };
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); dropResult(); };

  /** One picture as the JPEG that goes into the PDF. With `maxBytes` the engine lowers quality, then pixels, to get under it. */
  const encode = async (it: Item, maxBytes?: number) => {
    const r = await processImage(it.file, { format: 'jpeg', strategy: 'quality-first', lockAspect: true, fit: 'contain', background: 'white', quality: limit.kind === 'ok' ? LIMIT_QUALITY : Number(quality), maxWidth: MAX_EDGE, maxHeight: MAX_EDGE, ...(maxBytes ? { maxKb: maxBytes / 1000 } : {}) })
      .catch((e) => { throw new PickError(e instanceof EngineError ? `${it.name}: ${e.message}` : `${it.name}: could not be read. It may be damaged.`); });
    return { jpeg: new Uint8Array(await r.blob.arrayBuffer()), width: r.width, height: r.height };
  };

  const make = async () => {
    if (busy || items.length === 0) return;
    dropResult();
    if (limit.kind === 'bad') { limitRef.current?.focus(); return; }
    try {
      const pages: Array<Awaited<ReturnType<typeof encode>>> = [];
      for (const [i, it] of items.entries()) {
        setBusy(`Preparing image ${i + 1} of ${items.length}…`);
        pages.push(await encode(it));
      }
      const build = (list: typeof pages) => {
        setBusy('Building the PDF…');
        return buildPdf(list, { pageSize, orientation, margin }).catch(() => { throw new PickError(BUILD_FAILED); });
      };
      let bytes: Uint8Array;
      let fit: Made['limit'] = null;
      if (limit.kind === 'ok') {
        let reduced = false;
        const r = await fitPdf({
          pages, maxBytes: limit.bytes, sizeOf: (p) => p.jpeg.length, build,
          shrink: (i, max) => { reduced = true; setBusy(`Reducing image ${i + 1} to fit the limit…`); return encode(items[i], max); },
        });
        bytes = r.pdf;
        fit = { kb: limit.kb, bytes: limit.bytes, met: r.met, reduced };
      } else bytes = await build(pages);
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
      setMade({ url: URL.createObjectURL(blob), bytes: blob.size, pages: pages.length, sourceBytes: items.reduce((n, p) => n + p.file.size, 0), limit: fit });
      const count = `${pages.length} page${pages.length === 1 ? '' : 's'}`;
      setStatus(fit && !fit.met
        ? `Limit of ${fit.kb} KB not reached. The smallest PDF is ${formatSize(blob.size)}, ${count}.`
        : `PDF ready: ${count}, ${formatSize(blob.size)}.`);
    } catch (e) {
      setError(e instanceof PickError ? e.message : BUILD_FAILED);
    } finally { setBusy(null); }
  };

  const toggle = <T extends string>(cur: T, v: T, label: string, set: (v: T) => void, testId: string) =>
    <button type="button" data-testid={testId} aria-pressed={cur === v} className={cur === v ? btnToggleOn : btnToggleOff} onClick={() => set(v)}>{label}</button>;

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Image to PDF" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Put images into one PDF</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <Dropzone
            inputRef={inputRef} hasFile={items.length > 0} againText="Add more images" capText={`Up to ${MAX_IMAGES} images, ${formatCap(cap)} each.`} disabled={!!busy}
            onPick={(f) => { void addFiles([f]); }} onPickMany={(fs) => { void addFiles(fs); }}
          />
          {messages.length > 0 && (
            <ul role="alert" data-testid="messages" className="space-y-1 rounded-lg border border-amber-500 bg-amber-50 p-3 text-amber-950">
              {messages.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}

          {items.length > 0 && (
            <ol data-testid="pic-list" className="space-y-2" aria-label="Images, in the order of the pages">
              {items.map((p, i) => (
                <li key={p.id} data-testid="pic" className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 text-sm">
                  <img src={p.thumb} alt="" className="h-12 w-12 flex-none rounded-md border border-slate-200 object-cover" />
                  <span className="min-w-0 flex-1 basis-[calc(100%-4rem)] truncate text-slate-900 sm:basis-0"><span className="font-semibold">Page {i + 1}.</span> {p.name} <span className="text-slate-600">({formatDims(p.width, p.height)})</span></span>
                  <button type="button" className={btnSecondary} data-testid="move-up" disabled={!!busy || i === 0} aria-label={`Move ${p.name} earlier`} onClick={() => move(i, -1)}>Earlier</button>
                  <button type="button" className={btnSecondary} data-testid="move-down" disabled={!!busy || i === items.length - 1} aria-label={`Move ${p.name} later`} onClick={() => move(i, 1)}>Later</button>
                  <button type="button" className={btnSecondary} data-testid="remove" disabled={!!busy} aria-label={`Remove ${p.name}`} onClick={() => remove(p.id)}>Remove</button>
                </li>
              ))}
            </ol>
          )}
          {items.length === 0 && <p className={hintCls} data-testid="pdf-empty">Add one or more images. Each becomes one page of the PDF.</p>}

          <fieldset aria-label="Page and quality" disabled={!!busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <fieldset className={fieldsetCls}>
              <legend className={legendCls}>Page size</legend>
              <div className="flex flex-wrap gap-2">
                {PAGE_SIZE_LABELS.map(([v, l]) => toggle(pageSize, v, l, change(setPageSize), `size-${v}`))}
              </div>
            </fieldset>
            <fieldset className={fieldsetCls} disabled={pageSize === 'fit'}>
              <legend className={legendCls}>Orientation</legend>
              <div className="flex flex-wrap gap-2">
                {toggle(orientation, 'portrait', 'Portrait', change(setOrientation), 'orient-portrait')}
                {toggle(orientation, 'landscape', 'Landscape', change(setOrientation), 'orient-landscape')}
              </div>
              {pageSize === 'fit' && <p className={hintCls}>Each page takes the shape of its image.</p>}
            </fieldset>
            <div>
              <label htmlFor="pdf-margin" className={labelCls}>Margin</label>
              <select id="pdf-margin" data-testid="margin" className={inputCls} value={margin} onChange={(e) => change(setMargin)((e.target as HTMLSelectElement).value as MarginKey)}>
                {MARGIN_LABELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pdf-quality" className={labelCls}>Image quality</label>
              <select id="pdf-quality" data-testid="quality" className={inputCls} disabled={limit.kind === 'ok'} value={limit.kind === 'ok' ? 'auto' : quality} onChange={(e) => change(setQuality)((e.target as HTMLSelectElement).value)}>
                {limit.kind === 'ok' && <option value="auto">Chosen to fit your limit</option>}
                {QUALITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <p className={hintCls}>{limit.kind === 'ok' ? 'Your size limit decides the quality: it starts high and is lowered only as far as the limit needs.' : 'Lower quality gives a smaller PDF.'}</p>
            </div>
          </fieldset>

          <fieldset className={fieldsetCls} disabled={!!busy}>
            <legend className={legendCls}>PDF size limit (optional)</legend>
            <div className="flex flex-wrap gap-2">
              {LIMIT_PRESETS_KB.map((kb) => toggle(limit.kind === 'ok' ? String(limit.kb) : '', String(kb), `${kb} KB`, change(setLimitText), `limit-${kb}`))}
              {toggle(limit.kind === 'none' ? '' : 'set', '', 'No limit', change(setLimitText), 'limit-none')}
            </div>
            <div>
              <label htmlFor="pdf-limit" className={labelCls}>Or type your own limit, in KB</label>
              <input
                id="pdf-limit" ref={limitRef} data-testid="limit" type="text" inputMode="decimal" autoComplete="off" className={`${inputCls} mt-1 sm:max-w-48`} placeholder="No limit" value={limitText}
                aria-invalid={limit.kind === 'bad' ? true : undefined} aria-describedby={limit.kind === 'bad' ? 'pdf-limit-err' : 'pdf-limit-hint'}
                onInput={(e) => change(setLimitText)(e.currentTarget.value)}
              />
              {limit.kind === 'bad'
                ? <p id="pdf-limit-err" role="alert" data-testid="limit-error" className={errCls}>{limit.message}</p>
                : <p id="pdf-limit-hint" className={hintCls}>For the whole PDF, counting 1 KB as 1,000 bytes. Pictures are reduced only if the PDF would be over it.</p>}
            </div>
          </fieldset>

          {error && <div role="alert" data-testid="pdf-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          <button type="button" data-testid="make" className={btnPrimary} disabled={items.length === 0 || !!busy} onClick={() => { void make(); }}>{busy ?? 'Make PDF'}</button>

          {made && (
            <div data-testid="pdf-result" className={`space-y-3 rounded-xl border p-4 ${made.limit && !made.limit.met ? 'border-amber-500 bg-amber-50' : 'border-teal-700 bg-teal-50'}`}>
              <h3 className="text-lg font-semibold text-slate-950">{made.limit && !made.limit.met ? 'Your PDF is over the limit' : 'Your PDF is ready'}</h3>
              <p className="text-slate-900" data-testid="pdf-summary">
                <span data-testid="pdf-pages">{made.pages} page{made.pages === 1 ? '' : 's'}</span>, <span data-testid="pdf-size" data-bytes={made.bytes}>{formatSize(made.bytes)}</span>
                {' '}(the images you added total {formatSize(made.sourceBytes)}).
              </p>
              {made.limit && (
                <p className={made.limit.met ? 'text-slate-900' : 'font-medium text-amber-950'} data-testid="pdf-limit-result">
                  {made.limit.met
                    ? `Within your ${made.limit.kb} KB limit (${formatBytesExact(made.limit.bytes)}).${made.limit.reduced ? ' The pictures were reduced to fit, so check that they are still readable.' : ''}`
                    : `Could not get down to ${made.limit.kb} KB (${formatBytesExact(made.limit.bytes)}). The smallest size reached is ${formatBytesExact(made.bytes)}. The pictures were reduced heavily, so check that they are readable, or use a higher limit or fewer images.`}
                </p>
              )}
              {!made.limit && <p className={hintCls}>The size of a PDF depends on image quality. If a form wants a smaller file, choose a lower quality above, add fewer images, or <a className="font-medium text-teal-800 underline" data-testid="resizer-link" href="/">shrink each picture to a KB limit with the resizer</a> first.</p>}
              <a data-testid="pdf-download" className={btnPrimary} href={made.url} download="images.pdf">Download PDF</a>
            </div>
          )}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune builds the PDF in your browser. The site's code does not upload your images, and SizeTune keeps no copy.</p>
      </section>
    </div>
  );
}
