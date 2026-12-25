import { useEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import Compare from './tool/Compare';
import Dropzone from './tool/Dropzone';
import { OutputBox } from './tool/controls';
import { EngineError, getLimits, inspectSize } from './tool/engine';
import { EMPTY_FILE, toToolError } from './tool/errors';
import { formatCap, formatDims, formatSize } from './tool/format';
import { btnSecondary, btnToggleOff, btnToggleOn, hintCls, panelCls } from './tool/ui';
import { detectKind } from '../lib/avif';
import { readMetadata } from '../lib/exif/client';
import { isReadable, type ReadableKind } from '../lib/exif/locate';
import { locationLine, plain, reportText, type ExifReport, type FileReport } from '../lib/exif/report';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.jfif,.avif,.heic,.heif';
const TYPE: Record<ReadableKind, string> = { jpeg: 'JPEG', png: 'PNG', webp: 'WebP', heic: 'HEIC', avif: 'AVIF', 'avif-animated': 'AVIF (animated)' };
const READ_ERROR = {
  damaged: 'This file looks incomplete or damaged, so the page cannot tell what metadata it holds. Try the original file again.',
  'too-large': 'The EXIF block in this file is far larger than a camera writes, so the page did not read it.',
  failed: "Could not read this file's metadata. Choose the file again, or reload the page if it keeps happening.",
};
const NOT_A_PICTURE = 'This is not a JPEG, PNG, WebP, HEIC or AVIF picture. Choose one of those.';
const ONLY_FIRST = 'Only the first file was used.';
const fileName = (f: File) => plain(f.name, 120) || 'Unnamed file';
/** Judged by the first bytes, not by the file's name. Throws when the file cannot be read any more. */
const kindOf = async (f: Blob) => detectKind(new Uint8Array(await f.slice(0, 512).arrayBuffer()));

/** A file chosen before the page's code had loaded is picked up when it has. */
function useEarlyPick(ref: RefObject<HTMLInputElement | null>, pick: (f: File) => void) {
  useEffect(() => {
    const el = ref.current, f = el?.files?.[0];
    if (el && f) { pick(f); el.value = ''; }
  }, []);
}

const Problem = ({ id, children }: { id: string; children: string }) => (
  <p role="alert" data-testid={id} className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{children}</p>
);

function Tags({ exif }: { exif: ExifReport }) {
  return (
    <>
      {exif.groups.length === 0 && <p className="text-slate-900">The file has an EXIF block, but there is nothing in it that this page can list.</p>}
      {exif.groups.map((g) => (
        <section key={g.key} data-testid={`group-${g.key}`} aria-labelledby={`exif-h-${g.key}`}>
          <h3 id={`exif-h-${g.key}`} className="mb-1 text-lg font-semibold text-slate-950">{g.title}</h3>
          <dl className="divide-y divide-slate-200">
            {g.rows.map((r, i) => (
              <div key={`${r.tag}-${i}`} className="gap-x-6 py-2 sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <dt className="min-w-0 text-sm text-slate-700">
                  {r.label && r.label !== r.tag && <span className="block font-medium text-slate-900">{r.label}</span>}
                  <span className="break-all font-mono text-xs">{r.tag}</span>
                </dt>
                <dd className="min-w-0 text-slate-950 [overflow-wrap:anywhere]">{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {exif.unreadable > 0 && <p className={hintCls} data-testid="unreadable">{exif.unreadable === 1 ? '1 damaged entry was' : `${exif.unreadable} damaged entries were`} left out.</p>}
      {exif.hidden > 0 && <p className={hintCls}>{exif.hidden} more entries are not listed.</p>}
      <OutputBox id="exif-text" label="The same details as plain text" value={reportText(exif)} filename="exif-data.txt" mime="text/plain" rows={6} />
    </>
  );
}

function Place({ exif, kind }: { exif: ExifReport | null; kind: ReadableKind }) {
  const l = exif?.location ?? null;
  const some = l !== null && l.state !== 'none';
  const removable = kind === 'jpeg' || kind === 'png' || kind === 'webp';
  return (
    <div data-testid="location" data-state={l?.state ?? 'none'} className={`rounded-xl border p-4 text-slate-950 ${some ? 'border-amber-500 bg-amber-50' : 'border-slate-300 bg-slate-50'}`}>
      <p className="text-lg font-semibold [overflow-wrap:anywhere]">{locationLine(l)}</p>
      {l?.state === 'found' && !l.sidesKnown && <p className="mt-1">The file does not say north or south, or east or west, so a minus sign may be missing.</p>}
      {!some && <p className="mt-1">Some phones take the location out of the copy they give to a browser, so on a phone the original may still have one.</p>}
      {some && (
        <p className="mt-1">
          Anyone you send this file to can read this too.{' '}
          {removable ? <a className="font-semibold underline" href="/remove-exif-data/">Make a copy without metadata</a> : 'The metadata remover on this site does not open this file type.'}
        </p>
      )}
    </div>
  );
}

function MetadataPanel() {
  const input = useRef<HTMLInputElement>(null);
  const serial = useRef(0);
  const stop = useRef(() => {});
  const [shown, setShown] = useState<{ file: File; kind: ReadableKind; report: FileReport } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [onlyFirst, setOnlyFirst] = useState(false);
  const [status, setStatus] = useState('');

  const clear = () => { serial.current++; stop.current(); setShown(null); setError(''); setBusy(false); setOnlyFirst(false); setStatus(''); };
  const pick = async (file: File, extra = 0) => {
    clear(); setOnlyFirst(extra > 0);
    const mine = serial.current;
    const fail = (message: string) => { if (mine === serial.current) { setError(message); setBusy(false); setStatus(''); } };
    if (file.size === 0) return fail(EMPTY_FILE.message);
    setBusy(true); setStatus('Reading the metadata.');
    try {
      const kind = await kindOf(file);
      if (mine !== serial.current) return;
      if (!isReadable(kind)) return fail(NOT_A_PICTURE);
      const run = readMetadata(file, kind);
      stop.current = run.stop;
      const answer = await run.done;
      if (mine !== serial.current) return;
      if (!answer.ok) return fail(READ_ERROR[answer.code]);
      const { exif } = answer.report;
      setShown({ file, kind, report: answer.report });
      setBusy(false);
      setStatus(`${exif ? `EXIF data found. ${locationLine(exif.location)}` : 'No EXIF data found in this file.'}`);
    } catch { fail(READ_ERROR.failed); }
  };
  useEarlyPick(input, (f) => { void pick(f); });
  useEffect(() => () => { serial.current++; stop.current(); }, []);

  return (
    <div className="space-y-6">
      <h2 className="sr-only">Read the metadata of a photo</h2>
      <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
      <Dropzone inputRef={input} hasFile={!!shown} accept={ACCEPT} supportedText="Supported: JPEG, PNG, WebP, HEIC and AVIF." capText={null} noun="photo" dropText="Drag and drop a photo here" onPick={(f, extra) => { void pick(f, extra); }} />
      {onlyFirst && <p role="status" className={hintCls}>{ONLY_FIRST}</p>}
      {busy && <p className={hintCls} data-testid="busy">Reading the metadata…</p>}
      {error && <Problem id="exif-error">{error}</Problem>}
      {shown && (
        <div data-testid="exif-report" className="space-y-6">
          <div>
            <h3 className="font-semibold text-slate-950 [overflow-wrap:anywhere]" data-testid="file-name">{fileName(shown.file)}</h3>
            <dl data-testid="facts" className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-slate-900">
              <div><dt className="inline text-slate-700">Type: </dt><dd className="inline">{TYPE[shown.kind]}</dd></div>
              <div><dt className="inline text-slate-700">File size: </dt><dd className="inline">{formatSize(shown.file.size)}</dd></div>
              <div><dt className="inline text-slate-700">Stored picture size: </dt><dd className="inline">{shown.report.width > 0 && shown.report.height > 0 ? formatDims(shown.report.width, shown.report.height) : 'could not be read'}</dd></div>
            </dl>
          </div>
          {!shown.report.exif && (
            <div data-testid="no-exif">
              <p className="text-lg font-semibold text-slate-950">No EXIF data found in this file.</p>
              <p className="text-slate-900">This is common for screenshots, PNG files and pictures that an app has saved again. The file can still hold notes of another kind, such as XMP, which this page does not read.</p>
            </div>
          )}
          <Place exif={shown.report.exif} kind={shown.kind} />
          {shown.report.exif && <Tags exif={shown.report.exif} />}
          <button type="button" data-testid="clear" className={btnSecondary} onClick={() => { clear(); input.current?.focus(); }}>Clear</button>
        </div>
      )}
    </div>
  );
}

interface Picture { url: string; name: string; width: number; height: number; bytes: number }
class PictureError extends Error {}

/** Checks a file's type and size from its first bytes, then lets the browser decode it. The caller owns the returned address. */
async function openPicture(file: File): Promise<Picture> {
  const { maxFileBytes, maxPixels } = getLimits();
  if (file.size === 0) throw new PictureError(EMPTY_FILE.message);
  if (file.size > maxFileBytes) throw new PictureError(`This file is larger than ${formatCap(maxFileBytes)}. Try a smaller file.`);
  const kind = await kindOf(file);
  if (!isReadable(kind)) throw new PictureError(NOT_A_PICTURE);
  if (kind === 'jpeg' || kind === 'png' || kind === 'webp') {
    try { await inspectSize(file); } catch (e) {
      const { width, height } = e as { width?: number; height?: number };
      throw e instanceof EngineError ? new PictureError(toToolError(e, { maxFileBytes, maxPixels, width, height }).message) : e;
    }
  } else {
    const size = await readMetadata(file, kind).done; // in a worker with a time limit; an odd file is left for the browser to judge
    if (size.ok && size.report.width * size.report.height > maxPixels) throw new PictureError(`This picture has more than ${Math.round(maxPixels / 1_000_000)} megapixels. Try a smaller file.`);
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch {
    URL.revokeObjectURL(url);
    throw new PictureError(kind === 'heic' || kind === 'avif' || kind === 'avif-animated'
      ? `This browser cannot show this ${TYPE[kind]} picture. The Metadata tab may still be able to read it.`
      : 'This browser could not show the picture. It may be damaged, or too large for the free memory. Try a smaller file.');
  }
  return { url, name: fileName(file), width: img.naturalWidth, height: img.naturalHeight, bytes: file.size };
}

function Side({ which, onChange }: { which: 'first' | 'second'; onChange: (p: Picture | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const serial = useRef(0);
  const url = useRef('');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [onlyFirst, setOnlyFirst] = useState(false);
  const title = which === 'first' ? 'First image' : 'Second image';

  const show = (p: Picture | null) => {
    const old = url.current;
    url.current = p?.url ?? '';
    setPicture(p); onChange(p);
    if (old) URL.revokeObjectURL(old);
  };
  const pick = async (file: File, extra = 0) => {
    const mine = ++serial.current;
    setError(''); setOnlyFirst(extra > 0); setBusy(true);
    try {
      const p = await openPicture(file);
      if (mine !== serial.current) { URL.revokeObjectURL(p.url); return; }
      show(p);
    } catch (e) {
      if (mine !== serial.current) return;
      show(null);
      setError(`${title}: ${e instanceof PictureError ? e.message : 'This file could not be read. Choose it again.'}`);
    }
    setBusy(false);
  };
  useEarlyPick(input, (f) => { void pick(f); });
  useEffect(() => () => { serial.current++; if (url.current) URL.revokeObjectURL(url.current); }, []);

  return (
    <section data-testid={`side-${which}`} aria-label={title} className="min-w-0 space-y-3">
      <Dropzone inputRef={input} hasFile={!!picture} accept={ACCEPT} supportedText="JPEG, PNG or WebP. HEIC and AVIF work if your browser can show them." capText={`Up to ${formatCap(getLimits().maxFileBytes)}.`} noun={`${which} image`} dropText={title} onPick={(f, extra) => { void pick(f, extra); }} />
      <div aria-live="polite">
        {onlyFirst && <p className={hintCls}>{ONLY_FIRST}</p>}
        {busy && <p className={hintCls}>Opening the picture…</p>}
        {picture && !busy && <p className="text-sm text-slate-900 [overflow-wrap:anywhere]" data-testid={`facts-${which}`}><span className="font-semibold">{title}:</span> {picture.name}, {formatDims(picture.width, picture.height)}, {formatSize(picture.bytes)}</p>}
      </div>
      {error && <Problem id={`error-${which}`}>{error}</Problem>}
    </section>
  );
}

function ComparePanel() {
  const [a, setA] = useState<Picture | null>(null);
  const [b, setB] = useState<Picture | null>(null);
  return (
    <div className="space-y-6">
      <h2 className="sr-only">Compare two images</h2>
      <div className="grid gap-4 md:grid-cols-2"><Side which="first" onChange={setA} /><Side which="second" onChange={setB} /></div>
      {a && b ? (
        <>
          {(a.width !== b.width || a.height !== b.height) && <p className={hintCls} data-testid="size-note">The two pictures have different sizes. The second is scaled to fit inside the first without being stretched, so if their shapes differ, part of the frame stays empty.</p>}
          <Compare beforeUrl={a.url} afterUrl={b.url} beforeLabel="First" afterLabel="Second" backed />
        </>
      ) : <p className={hintCls} data-testid="compare-hint">Add {a ? 'a second image' : b ? 'a first image' : 'two images'} and a slider appears here. Move it to see more of one or the other.</p>}
    </div>
  );
}

const TABS = [
  { id: 'metadata', label: 'Metadata', Panel: MetadataPanel },
  { id: 'compare', label: 'Compare', Panel: ComparePanel },
];

/** Two ways to look at pictures: read a photo's EXIF data, or compare two images. Files are only read, in this browser. */
export default function ExifViewer() {
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? 1 - i : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    tabs.current[to]?.focus();
  };
  useEffect(() => { // a file dropped beside the box must not make the browser open it
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  return (
    <section data-testid="tool" aria-label="Image inspection" className={panelCls}>
      <div role="tablist" aria-label="What to do" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(({ id, label }, i) => (
          <button
            key={id} type="button" role="tab" id={`exif-tab-${id}`} data-testid={`tab-${id}`} aria-selected={i === active} aria-controls={`exif-panel-${id}`}
            tabIndex={i === active ? 0 : -1} ref={(el) => { tabs.current[i] = el; }} className={i === active ? btnToggleOn : btnToggleOff}
            onClick={() => setActive(i)} onKeyDown={(e) => onKey(e, i)}
          >{label}</button>
        ))}
      </div>
      <p data-testid="privacy-line" className="mb-5 text-slate-900"><strong>Nothing is uploaded.</strong> Your files are opened in this browser, and what is found in them, including a location, is shown only here.</p>
      {/* Both panels stay mounted, so each tab keeps its files. */}
      {TABS.map(({ id, Panel }, i) => (
        <div key={id} role="tabpanel" id={`exif-panel-${id}`} data-testid={`panel-${id}`} aria-labelledby={`exif-tab-${id}`} hidden={i !== active}><Panel /></div>
      ))}
    </section>
  );
}
