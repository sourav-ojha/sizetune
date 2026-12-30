import { useRef, useState } from 'preact/hooks';
import PdfDrop, { PdfMessages } from './pdf/PdfDrop';
import PdfResult, { useOutput } from './pdf/PdfResult';
import { PickError, failText, readPdfFile, usePdfIntake } from './pdf/intake';
import { formatCap, formatSize } from './tool/format';
import { btnPrimary, btnSecondary, hintCls, panelCls } from './tool/ui';
import { moveItem } from '../lib/join-layout';
import { MAX_PAGES, MAX_TOTAL_BYTES, mergePdfs } from '../lib/pdf-pages';

interface Item { id: number; file: File; pageCount: number }

/** Joins PDFs into one, in the order of the list. Nothing is uploaded; the PDFs are read and written in this tab. */
export default function MergePdfTool() {
  const nextId = useRef(1);
  const itemsRef = useRef<Item[]>([]);
  const readingRef = useRef(false);
  const [items, setItems] = useState<Item[]>([]);
  const [messages, setMessages] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { out, set, clear } = useOutput();
  itemsRef.current = items;
  const dropResult = () => { clear(); setError(null); };

  const addFiles = async (files: File[]) => {
    if (readingRef.current) return; // one batch at a time, so the totals below cannot be passed by two quick drops
    readingRef.current = true; setReading(true);
    const notes: string[] = [];
    const added: Item[] = [];
    let bytes = itemsRef.current.reduce((n, p) => n + p.file.size, 0);
    let pages = itemsRef.current.reduce((n, p) => n + p.pageCount, 0);
    for (const f of files) {
      if (bytes + f.size > MAX_TOTAL_BYTES) { notes.push(`${f.name}: left out, the PDFs together would be more than ${formatCap(MAX_TOTAL_BYTES)}.`); continue; }
      try {
        const { pageCount } = await readPdfFile(f);
        if (pages + pageCount > MAX_PAGES) { notes.push(`${f.name}: left out, the PDFs together would be more than ${MAX_PAGES} pages.`); continue; }
        added.push({ id: nextId.current++, file: f, pageCount });
        bytes += f.size; pages += pageCount;
      } catch (e) { notes.push(e instanceof PickError ? e.message : `${f.name}: could not be read. It may be damaged.`); }
    }
    if (added.length) { setItems((p) => [...p, ...added]); dropResult(); setStatus(`${added.length} PDF${added.length === 1 ? '' : 's'} added.`); }
    setMessages(notes);
    readingRef.current = false; setReading(false);
  };
  const inputRef = usePdfIntake((fs) => { void addFiles(fs); });

  const remove = (id: number) => {
    const it = items.find((p) => p.id === id);
    setItems((all) => all.filter((p) => p.id !== id));
    dropResult(); setStatus(it ? `${it.file.name} removed.` : '');
  };
  const move = (i: number, dir: -1 | 1) => { setItems((all) => moveItem(all, i, dir)); dropResult(); };

  const make = async () => {
    if (busy || items.length < 2) return;
    dropResult(); setBusy(true);
    try {
      const sources = [];
      for (const it of items) sources.push({ name: it.file.name, bytes: new Uint8Array(await it.file.arrayBuffer()) });
      const bytes = await mergePdfs(sources);
      const pages = items.reduce((n, p) => n + p.pageCount, 0);
      const made = set(bytes, 'application/pdf', { filename: 'merged.pdf', pages });
      setStatus(`PDF ready: ${pages} pages, ${formatSize(made.bytes)}.`);
    } catch (e) { setError(failText(e)); } finally { setBusy(false); }
  };

  const total = items.reduce((n, p) => n + p.pageCount, 0);
  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Merge PDFs" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Merge PDFs into one</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <PdfDrop inputRef={inputRef} hasFile={items.length > 0} multiple disabled={busy || reading} onFiles={(fs) => { void addFiles(fs); }} />
          <PdfMessages messages={messages} />

          {items.length > 0 && (
            <ol data-testid="pdf-list" className="space-y-2" aria-label="PDFs, in the order they will be joined">
              {items.map((p, i) => (
                <li key={p.id} data-testid="pdf-item" className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 text-sm">
                  <span className="min-w-0 basis-full truncate text-slate-900 sm:flex-1 sm:basis-0"><span className="font-semibold">{i + 1}.</span> {p.file.name} <span className="text-slate-600">({p.pageCount} page{p.pageCount === 1 ? '' : 's'}, {formatSize(p.file.size)})</span></span>
                  <button type="button" className={btnSecondary} data-testid="move-up" disabled={busy || i === 0} aria-label={`Move ${p.file.name} earlier`} onClick={() => move(i, -1)}>Earlier</button>
                  <button type="button" className={btnSecondary} data-testid="move-down" disabled={busy || i === items.length - 1} aria-label={`Move ${p.file.name} later`} onClick={() => move(i, 1)}>Later</button>
                  <button type="button" className={btnSecondary} data-testid="remove" disabled={busy} aria-label={`Remove ${p.file.name}`} onClick={() => remove(p.id)}>Remove</button>
                </li>
              ))}
            </ol>
          )}
          <p className={hintCls} data-testid="pdf-hint">
            {items.length === 0 ? 'Add two or more PDFs. They are joined in the order of the list.' : items.length === 1 ? 'Add at least one more PDF to merge.' : `${items.length} PDFs, ${total} pages in all. The same PDF can be added twice.`}
          </p>

          {error && <div role="alert" data-testid="pdf-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          <button type="button" data-testid="make" className={btnPrimary} disabled={items.length < 2 || busy || reading} onClick={() => { void make(); }}>{busy ? 'Merging…' : 'Merge PDFs'}</button>
          {out && <PdfResult out={out} />}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune merges the PDFs in your browser. The site's code does not upload them, and SizeTune keeps no copy. Your original files are not changed.</p>
      </section>
    </div>
  );
}
