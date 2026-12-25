import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { formatInt, formatKb } from './tool/format';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, focusRing, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { ArchiveError, ZIP_LIMITS, archiveNames, fitFiles, formatCount, formatMb, safeName, type Listing } from '../lib/archive';
import { runArchiveJob, type ArchiveJob } from '../lib/archive-client';

const filesText = (n: number) => `${formatInt(n)} file${n === 1 ? '' : 's'}`;
const stemOf = (name: string) => name.replace(/\.zip$/i, '');

/** True when the control that had keyboard focus is gone or switched off. Focus is only ever moved then, never taken from another control. */
const focusLost = () => { const a = document.activeElement; return !a || a === document.body || (a instanceof HTMLButtonElement && a.disabled); };
/** After the next paint, puts lost focus on `el`, so a keyboard user stays in the tool. */
const keepFocus = (el: () => HTMLElement | null) => requestAnimationFrame(() => { if (focusLost()) el()?.focus({ preventScroll: true }); });

/** One job at a time, with progress and cancel. The job is cancelled when the panel goes away. */
function useJob() {
  const [job, setJob] = useState<{ text: string; done: number; total: number } | null>(null);
  const running = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => () => running.current?.abort(), []);
  const run = async <T extends ArchiveJob>(spec: T, text: string) => {
    const ac = new AbortController();
    running.current = ac;
    setJob({ text, done: 0, total: 0 });
    try { return await runArchiveJob(spec, { signal: ac.signal, onProgress: (done, total) => setJob({ text, done, total }) }); }
    finally { running.current = null; setJob(null); keepFocus(() => panel.current); }
  };
  return { job, run, panel, cancel: () => running.current?.abort() };
}

function Working({ job, onCancel }: { job: { text: string; done: number; total: number }; onCancel: () => void }) {
  const known = job.total > 0;
  const stop = useRef<HTMLButtonElement>(null);
  useEffect(() => { keepFocus(() => stop.current); }, []);
  return (
    <div data-testid="zip-progress" className="space-y-2 rounded-xl border border-slate-300 bg-slate-50 p-4">
      <p className="text-sm font-medium text-slate-900">{job.text}{known && <> <span data-testid="zip-percent">{Math.min(100, Math.floor((job.done / job.total) * 100))}%</span></>}</p>
      <progress className="h-3 w-full accent-teal-700" aria-label="Progress" max={known ? job.total : undefined} value={known ? job.done : undefined} />
      <button ref={stop} type="button" data-testid="zip-cancel" className={btnSecondary} onClick={onCancel}>Cancel</button>
    </div>
  );
}

interface Problem { kind: ArchiveError['kind']; message: string }
const asProblem = (e: unknown): Problem | null => (e instanceof ArchiveError ? { kind: e.kind, message: e.message } : null); // null: cancelled

function ProblemBox({ problem }: { problem: Problem }) {
  const refused = problem.kind === 'refused';
  return (
    <div role="alert" data-testid={refused ? 'zip-refused' : 'zip-error'} className={`break-words rounded-lg border p-3 ${refused ? 'border-amber-500 bg-amber-50 text-amber-950' : 'border-red-700 bg-red-50 text-red-950'}`}>
      {problem.message}
    </div>
  );
}

interface Saved { url: string; filename: string; bytes: number; title: string; note?: string; /** Start the download at once; the button stays as a second try. */ auto: boolean }

/** Holds the one finished file. Its address is released when the next one replaces it or the panel goes away. */
function useSaved() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const url = useRef('');
  const release = () => { if (url.current) URL.revokeObjectURL(url.current); url.current = ''; };
  useEffect(() => release, []);
  return {
    saved,
    clear: () => { release(); setSaved(null); },
    save: (blob: Blob, s: Omit<Saved, 'url' | 'bytes'>) => { release(); url.current = URL.createObjectURL(blob); setSaved({ ...s, url: url.current, bytes: blob.size }); },
  };
}

function SavedBox({ saved }: { saved: Saved }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (focusLost()) heading.current?.focus({ preventScroll: true });
    if (saved.auto) link.current?.click();
    heading.current?.scrollIntoView({ block: 'nearest' });
  }, [saved.url]);
  return (
    <div data-testid="zip-result" className="space-y-3 rounded-xl border border-teal-700 bg-teal-50 p-4">
      <h2 ref={heading} tabIndex={-1} className={`text-lg font-semibold text-slate-950 ${focusRing}`}>{saved.title}</h2>
      <p className="text-slate-900 wrap-anywhere"><span data-testid="zip-filename">{saved.filename}</span>, <span data-testid="zip-size" data-bytes={saved.bytes}>{formatKb(saved.bytes)}</span></p>
      {saved.note && <p className="text-sm text-slate-800" data-testid="zip-note">{saved.note}</p>}
      <a ref={link} data-testid="zip-download" className={btnPrimary} href={saved.url} download={saved.filename}>{saved.auto ? 'Download again' : 'Download ZIP'}</a>
      {saved.auto && <p className={hintCls}>The download should have started by itself. If your browser blocked it, use the button.</p>}
    </div>
  );
}

/** Files chosen before the page was ready would otherwise be lost: the input is in the HTML from the start. */
function usePickedEarly(input: RefObject<HTMLInputElement | null>, onFiles: (files: File[]) => void) {
  useEffect(() => {
    const el = input.current;
    const files = el?.files ? Array.from(el.files) : [];
    if (el && files.length) { onFiles(files); el.value = ''; }
  }, []);
}

const listCls = `max-h-[28rem] space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 ${focusRing}`;
const rowCls = 'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-slate-200 bg-white p-2 pl-3 text-sm';
const nameCls = 'min-w-0 flex-1 basis-48 text-slate-900 wrap-anywhere';

function MakePanel() {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [zipName, setZipName] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [status, setStatus] = useState('');
  const { job, run, panel, cancel } = useJob();
  const { saved, save, clear } = useSaved();
  // A dropped folder arrives as a file, in some browsers an empty one, that would be packed as such. Only the drop itself tells them apart.
  const folders = useRef(new Set<string>());
  const onDropCapture = (e: DragEvent) => { folders.current = new Set(Array.from(e.dataTransfer?.items ?? []).map((i) => i.webkitGetAsEntry?.()).filter((x) => x?.isDirectory).map((x) => x!.name)); };
  const list = useRef<HTMLUListElement>(null);
  const names = archiveNames(files.map((f) => f.name));
  const total = files.reduce((n, f) => n + f.size, 0);
  const filename = `${safeName(stemOf(zipName.trim()) || 'files')}.zip`;
  const change = (next: File[], say: string) => { setFiles(next); clear(); setProblem(null); setStatus(say); };

  const add = (picked: File[]) => {
    const loose = picked.filter((f) => !folders.current.has(f.name));
    const { fit, notes: left } = fitFiles(files, loose);
    if (loose.length < picked.length) left.unshift('Folders cannot be added. Open the folder and add the files in it.');
    folders.current.clear();
    setNotes(left);
    if (fit.length) change([...files, ...fit], `${filesText(fit.length)} added.`);
  };
  usePickedEarly(input, add);

  const create = async () => {
    clear(); setProblem(null); setNotes([]); setStatus('Creating the ZIP.');
    try {
      const blob = await run({ type: 'create', files: files.map((file, i) => ({ name: names[i], file })) }, 'Creating the ZIP…');
      save(blob, { filename, title: 'Your ZIP is ready', note: `${filesText(files.length)} packed, ${formatKb(total)} before packing.`, auto: false });
      setStatus('Your ZIP is ready.');
    } catch (e) { setProblem(asProblem(e)); setStatus(e instanceof ArchiveError ? '' : 'Cancelled.'); }
  };

  return (
    <div ref={panel} tabIndex={-1} className="space-y-6 outline-none" onDropCapture={onDropCapture}>
      <div role="status" className="sr-only" data-testid="make-status">{status}</div>
      <Dropzone
        inputRef={input} hasFile={files.length > 0} disabled={!!job} accept="" noun="file" dropText="Drag and drop one or more files here" againText="Add more files"
        supportedText="Any kind of file." capText={`Up to ${formatCount(ZIP_LIMITS.maxEntries)} files, ${formatMb(ZIP_LIMITS.maxEntryBytes)} each and ${formatMb(ZIP_LIMITS.maxInputBytes)} in all.`}
        onPick={(f) => add([f])} onPickMany={add}
      />
      {notes.length > 0 && (
        <ul role="alert" data-testid="zip-notes" className="space-y-1 rounded-lg border border-amber-500 bg-amber-50 p-3 text-amber-950">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
      )}
      {files.length > 0 && (
        <>
          <div className="space-y-2">
            <p className="font-medium text-slate-900" data-testid="make-total">{filesText(files.length)}, {formatKb(total)} in all</p>
            <ul ref={list} data-testid="make-list" aria-label="Files to put in the ZIP" tabIndex={0} className={listCls}>
              {files.map((f, i) => (
                <li key={`${i}-${names[i]}`} data-testid="make-item" className={rowCls}>
                  <span className={nameCls}>{names[i]} <span className="whitespace-nowrap text-slate-600">({formatKb(f.size)})</span></span>
                  <button type="button" className={btnSecondary} disabled={!!job} aria-label={`Remove ${names[i]}`} onClick={() => { change(files.filter((_, k) => k !== i), `${names[i]} removed.`); keepFocus(() => list.current ?? panel.current); }}>Remove</button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <label htmlFor="zip-name" className={labelCls}>Name of the ZIP</label>
            <input id="zip-name" data-testid="zip-name" type="text" autoComplete="off" spellcheck={false} maxLength={100} placeholder="files" className={inputCls} value={zipName} aria-describedby="zip-name-hint" disabled={!!job} onInput={(e) => { setZipName(e.currentTarget.value); clear(); }} />
            <p id="zip-name-hint" className={`${hintCls} wrap-anywhere`}>Saved as {filename}</p>
          </div>
        </>
      )}
      {problem && <ProblemBox problem={problem} />}
      {job ? <Working job={job} onCancel={cancel} /> : <button type="button" data-testid="zip-create" className={btnPrimary} disabled={files.length === 0} onClick={() => { void create(); }}>Create ZIP</button>}
      {saved && <SavedBox saved={saved} />}
    </div>
  );
}

function OpenPanel() {
  const input = useRef<HTMLInputElement>(null);
  const [extra, setExtra] = useState(false);
  const [archive, setArchive] = useState<(Listing & { file: File }) | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [status, setStatus] = useState('');
  const { job, run, panel, cancel } = useJob();
  const { saved, save, clear } = useSaved();
  const usable = archive ? archive.entries.filter((x) => !x.problem) : [];
  const flagged = archive ? archive.entries.length - usable.length : 0;

  /** Marks files that turned out to be bad while unpacking, so the list never offers them again. */
  const flag = (bad: Array<{ index: number; message: string }>) => setArchive((a) => a && { ...a, entries: a.entries.map((x, i) => { const b = bad.find((y) => y.index === i); return b ? { ...x, problem: b.message } : x; }) });
  const fail = (e: unknown) => { setProblem(asProblem(e)); setStatus(e instanceof ArchiveError ? '' : 'Cancelled.'); };

  const open = async (file: File, others = 0) => {
    setExtra(others > 0); setArchive(null); clear(); setProblem(null); setStatus('');
    if (file.size > ZIP_LIMITS.maxInputBytes) { setProblem({ kind: 'refused', message: `This ZIP is larger than ${formatMb(ZIP_LIMITS.maxInputBytes)}, the most this page can open.` }); return; }
    try {
      const list = await run({ type: 'list', file }, 'Reading the list of files…');
      setArchive({ ...list, file });
      setStatus(`${filesText(list.entries.length)} found.`);
    } catch (e) { fail(e); }
  };
  usePickedEarly(input, (f) => { void open(f[0], f.length - 1); });

  const one = async (index: number) => {
    if (!archive) return;
    const { name } = archive.entries[index];
    clear(); setProblem(null); setStatus('Unpacking.');
    try {
      const blob = await run({ type: 'entry', file: archive.file, index }, `Unpacking ${name}…`);
      save(blob, { filename: name, title: 'Your file is ready', auto: true });
      setStatus('Your file is ready.');
    } catch (e) {
      fail(e);
      if (e instanceof ArchiveError && e.kind === 'file') { flag([{ index, message: e.message }]); setProblem({ kind: 'failed', message: `${name}: ${e.message}` }); }
    }
  };
  const all = async () => {
    if (!archive) return;
    clear(); setProblem(null); setStatus('Unpacking all files.');
    try {
      const r = await run({ type: 'all', file: archive.file }, 'Unpacking all files…');
      flag(r.failed);
      if (!r.count) { setProblem({ kind: 'failed', message: 'None of the files in this ZIP could be unpacked. The list says why.' }); setStatus(''); return; }
      const left = archive.entries.length - r.count;
      save(r.blob, { filename: `${safeName(`${stemOf(archive.file.name)}-files`)}.zip`, title: 'Your files are ready', note: `${filesText(r.count)} in one new ZIP, without folders.${left ? ` ${filesText(left)} left out; the list says why.` : ''}`, auto: true });
      setStatus('Your files are ready.');
    } catch (e) { fail(e); }
  };

  return (
    <div ref={panel} tabIndex={-1} className="space-y-6 outline-none">
      <div role="status" className="sr-only" data-testid="open-status">{status}</div>
      <Dropzone
        inputRef={input} hasFile={!!archive} disabled={!!job} accept=".zip,application/zip,application/x-zip-compressed" noun="ZIP file" dropText="Drag and drop a ZIP file here"
        supportedText="Supported: ZIP archives without a password." capText={`Up to ${formatMb(ZIP_LIMITS.maxInputBytes)}.`} onPick={(f, others) => { void open(f, others); }}
      />
      {extra && <p role="alert" data-testid="open-extra" className="rounded-lg border border-amber-500 bg-amber-50 p-3 text-amber-950">Only the first file was used. This page opens one ZIP at a time.</p>}
      {problem && <ProblemBox problem={problem} />}
      {job && <Working job={job} onCancel={cancel} />}
      {saved && <SavedBox saved={saved} />}
      {archive && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-950 wrap-anywhere">{archive.file.name}</h2>
              <p className="text-sm text-slate-700" data-testid="open-summary">
                {filesText(archive.entries.length)}, {formatKb(archive.entries.reduce((n, x) => n + x.size, 0))} unpacked.
                {flagged > 0 && ` ${filesText(flagged)} cannot be downloaded.`}
              </p>
            </div>
            {usable.length > 0 && <button type="button" data-testid="zip-all" className={btnPrimary} disabled={!!job} onClick={() => { void all(); }}>Download all as one ZIP</button>}
          </div>
          <ul data-testid="open-list" aria-label="Files in the ZIP" tabIndex={0} className={listCls}>
            {archive.entries.map((x, i) => (
              <li key={x.name} data-testid="open-item" className={rowCls}>
                <span className={nameCls}>
                  <span data-testid="open-name">{x.name}</span> <span className="whitespace-nowrap text-slate-600">({formatKb(x.size)})</span>
                  {x.problem && <span data-testid="open-problem" className="block font-medium text-amber-900">{x.problem}</span>}
                </span>
                {!x.problem && <button type="button" className={btnSecondary} disabled={!!job} aria-label={`Download ${x.name}`} onClick={() => { void one(i); }}>Download</button>}
              </li>
            ))}
          </ul>
          <p className={hintCls}>Files are listed without their folders. A name that appears twice gets a number, such as notes-2.txt.{archive.hidden > 0 && <span data-testid="open-hidden"> {formatInt(archive.hidden)} hidden helper file{archive.hidden === 1 ? '' : 's'} added by macOS {archive.hidden === 1 ? 'is' : 'are'} left out.</span>}</p>
        </div>
      )}
    </div>
  );
}

const TABS = [
  { id: 'make', label: 'Make a ZIP', Panel: MakePanel },
  { id: 'open', label: 'Open a ZIP', Panel: OpenPanel },
];

/** Packs files into a ZIP and opens ZIP files. All work happens in a worker in this browser; nothing is stored or sent. */
export default function ZipTool() {
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  // A file dropped beside the box must not make the browser leave the page to show it.
  useEffect(() => {
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  const onKey = (e: KeyboardEvent) => {
    const to = e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? 1 - active : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    tabs.current[to]?.focus();
  };
  return (
    <section data-testid="tool" aria-label="Make or open a ZIP" className={panelCls}>
      <div role="tablist" aria-label="What to do" className="mb-6 flex flex-wrap gap-2">
        {TABS.map(({ id, label }, i) => (
          <button
            key={id} type="button" role="tab" id={`zip-tab-${id}`} data-testid={`tab-${id}`} aria-selected={i === active} aria-controls={`zip-panel-${id}`}
            tabIndex={i === active ? 0 : -1} ref={(el) => { tabs.current[i] = el; }} className={i === active ? btnToggleOn : btnToggleOff}
            onClick={() => setActive(i)} onKeyDown={onKey}
          >{label}</button>
        ))}
      </div>
      {/* Both panels stay mounted, so a change of tab loses nothing. */}
      {TABS.map(({ id, Panel }, i) => (
        <div key={id} role="tabpanel" id={`zip-panel-${id}`} data-testid={`panel-${id}`} aria-labelledby={`zip-tab-${id}`} hidden={i !== active}><Panel /></div>
      ))}
    </section>
  );
}
