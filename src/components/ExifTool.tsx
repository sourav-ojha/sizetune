import { useEffect, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { EngineError, getLimits, inspectSize, processImage } from './tool/engine';
import { HEIC_HELP, toToolError } from './tool/errors';
import { isHeicFile } from './tool/sniff';
import { formatCap, formatSize } from './tool/format';
import { btnPrimary, btnSecondary, hintCls, panelCls } from './tool/ui';
import { GROUP_LABEL, listMetadata, stripMetadata, type MetaGroup } from '../lib/strip-metadata';
import { verifyClean } from '../lib/verify-clean';

interface Picked { file: File; found: MetaGroup[]; orientation: number; mime: string }
interface Made { url: string; name: string; before: number; after: number; removed: MetaGroup[]; remaining: MetaGroup[]; rotated: boolean }

const CLEAN_FAILED = 'Could not clean this file. Try the resizer, which also drops metadata when it re-saves.';
const mimeOf = (b: Uint8Array) => (b[0] === 0xff ? 'image/jpeg' : b[0] === 0x89 ? 'image/png' : 'image/webp');
const names = (groups: MetaGroup[]) => groups.map((g) => GROUP_LABEL[g]).join(', ');

/** Removes EXIF, GPS and other embedded metadata from one picture in the browser. Nothing is uploaded; the file is only read and a new one is offered. */
export default function ExifTool() {
  const inputRef = useRef<HTMLInputElement>(null);
  const serial = useRef(0);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<{ message: string; fallback?: boolean; convert?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const madeRef = useRef<Made | null>(null);
  madeRef.current = made;
  const cap = getLimits().maxFileBytes;

  const drop = () => { if (madeRef.current) URL.revokeObjectURL(madeRef.current.url); setMade(null); };

  const pick = async (file: File, extra = 0) => {
    const mine = ++serial.current;
    drop(); setError(null); setPicked(null);
    try {
      const size = await inspectSize(file); // the engine's size, pixel and completeness checks, with its own messages
      const bytes = new Uint8Array(await file.arrayBuffer());
      const listed = listMetadata(bytes);
      if (mine !== serial.current) return;
      if (!listed.ok) { setError({ message: listed.error, fallback: true }); return; }
      setPicked({ file, found: listed.groups, orientation: size.orientation, mime: mimeOf(bytes) });
      setStatus(listed.groups.length ? `Found: ${names(listed.groups)}.${extra > 0 ? ' Only the first file was used.' : ''}` : 'No metadata found in this file.');
    } catch (e) {
      if (mine !== serial.current) return;
      if (e instanceof EngineError && e.code === 'unsupported_type') {
        const heic = await isHeicFile(file).catch(() => false);
        if (mine !== serial.current) return;
        setError(heic ? { message: HEIC_HELP } : { message: 'This tool handles JPEG, PNG and WebP.', convert: true });
      }
      else setError({ message: toToolError(e, { maxFileBytes: cap }).message });
    }
  };

  const clean = async () => {
    if (!picked || busy) return;
    const mine = ++serial.current;
    drop(); setError(null); setBusy(true);
    try {
      const { file, found, orientation } = picked;
      let source: Uint8Array;
      const rotated = picked.mime === 'image/jpeg' && orientation !== 1;
      if (rotated) {
        // A rotation tag is metadata too: turn the pixels upright first, then save without it. This is the one case that re-encodes.
        const r = await processImage(file, { format: 'jpeg', strategy: 'quality-first', lockAspect: true, fit: 'contain', quality: 95, background: 'white' });
        source = new Uint8Array(await r.blob.arrayBuffer());
      } else source = new Uint8Array(await file.arrayBuffer());
      const r = stripMetadata(source); // the re-encoded copy goes through the same allowlist
      if (!r.ok) throw new Error(r.error);
      const bytes = r.bytes;
      const left = listMetadata(bytes); // look again at what is going to be offered
      if (!left.ok) throw new Error(left.error);
      const remaining: MetaGroup[] = verifyClean(bytes).ok || left.groups.includes('other') ? left.groups : [...left.groups, 'other']; // independent allowlist scan
      if (mine !== serial.current) return;
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeOf(bytes) }));
      const next: Made = { url, name: file.name, before: file.size, after: bytes.length, removed: found, remaining, rotated };
      setMade(next);
      setStatus(remaining.length ? `Some metadata is still in the file: ${names(remaining)}.` : `Clean copy ready, ${formatSize(bytes.length)}. No metadata found in the output.`);
    } catch {
      if (mine === serial.current) setError({ message: CLEAN_FAILED, fallback: true });
    } finally { if (mine === serial.current) setBusy(false); }
  };

  useEffect(() => {
    const el = inputRef.current;
    const f = el?.files?.[0];
    if (el && f) { void pick(f); el.value = ''; } // a file chosen before the island hydrated
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  useEffect(() => () => { serial.current++; if (madeRef.current) URL.revokeObjectURL(madeRef.current.url); }, []);

  const reset = () => { serial.current++; drop(); setPicked(null); setError(null); setBusy(false); setStatus(''); };

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Remove metadata from a photo" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Remove metadata from a photo</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <Dropzone inputRef={inputRef} hasFile={!!picked} disabled={busy} capText={`Up to ${formatCap(cap)}.`} onPick={(f, extra) => { void pick(f, extra); }} />

          {error && (
            <div role="alert" data-testid="exif-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">
              <p>{error.message}</p>
              {error.fallback && <p className="mt-1"><a className="font-semibold underline" href="/">Open the resizer</a></p>}
              {error.convert && <p className="mt-1">Have an AVIF photo? <a className="font-semibold underline" href="/avif-jfif-to-jpg/">Convert it to JPG first</a>.</p>}
            </div>
          )}

          {picked && !error && (
            <div className="space-y-3" data-testid="exif-found">
              <p className="text-slate-900"><span className="font-semibold">{picked.file.name}</span>, {formatSize(picked.file.size)}</p>
              {picked.found.length > 0 ? (
                <>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Metadata found</h3>
                  <ul className="list-disc space-y-1 pl-5 text-slate-900" data-testid="found-list">
                    {picked.found.map((g) => <li key={g}>{GROUP_LABEL[g]}: found</li>)}
                  </ul>
                </>
              ) : <p className="text-slate-900" data-testid="found-none">No metadata found in this file. You can still save a copy.</p>}
              {picked.mime === 'image/jpeg' && picked.orientation !== 1 && <p className={hintCls}>This photo carries a rotation tag. It will be turned upright and saved again at high quality, because the tag is removed with the rest.</p>}
              <div className="flex flex-wrap gap-3">
                <button type="button" data-testid="make" className={btnPrimary} disabled={busy || !!made} onClick={() => { void clean(); }}>{busy ? 'Working…' : 'Remove metadata'}</button>
                <button type="button" data-testid="reset" className={btnSecondary} onClick={reset}>Start again</button>
              </div>
            </div>
          )}

          {made && (
            <div data-testid="exif-result" className={`space-y-3 rounded-xl border p-4 ${made.remaining.length ? 'border-amber-500 bg-amber-50' : 'border-teal-700 bg-teal-50'}`}>
              {made.remaining.length === 0 ? (
                <>
                  <h3 className="text-lg font-semibold text-slate-950">Your clean copy is ready</h3>
                  <p className="text-slate-900" data-testid="exif-verdict">No metadata found in the output.</p>
                </>
              ) : (
                <>
                  <h3 className="text-lg font-semibold text-slate-950">Some metadata is still in the file</h3>
                  <p role="alert" className="text-slate-900" data-testid="exif-verdict">Still found: {names(made.remaining)}. Do not share this copy as clean.</p>
                </>
              )}
              <p className="text-slate-900">Size before: <span data-testid="size-before">{formatSize(made.before)}</span>. Size after: <span data-testid="size-after">{formatSize(made.after)}</span>.</p>
              {made.removed.length > 0 && <p className="text-slate-900" data-testid="removed">Removed: {names(made.removed)}.</p>}
              {made.rotated && <p className={hintCls}>The photo was turned upright and saved again at high quality, so its pixels are not byte for byte the same.</p>}
              <p className={hintCls}>The file name is unchanged: {made.name}. Rename it if it names a person or a place.</p>
              <a data-testid="exif-download" className={btnPrimary} href={made.url} download={made.name}>Download {made.name}</a>
              <p className="text-slate-900"><a data-testid="resizer-link" className="font-semibold underline" href="/">Need it under a size limit? Open the resizer.</a></p>
            </div>
          )}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune removes the metadata in your browser. The site's code does not upload the picture, and your original file is not changed.</p>
      </section>
    </div>
  );
}
