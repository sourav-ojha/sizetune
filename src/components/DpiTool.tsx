import { useEffect, useId, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { EngineError, getLimits, inspectSize } from './tool/engine';
import { HEIC_HELP, toToolError } from './tool/errors';
import { isHeicFile } from './tool/sniff';
import { formatCap, formatDims, formatSize } from './tool/format';
import { btnPrimary, btnSecondary, errCls, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { DPI_PRESETS, HEAD_BYTES, describeDpi, outputName, parseDpi, printSize, readFileDpi, setDpi, sniffDpiKind } from './tool/dpi-page';
import type { Dpi } from './check/dpi';

interface Picked { file: File; width: number; height: number; dpi: Dpi | null; writable: boolean }
interface Made { url: string; name: string; dpi: number; bytes: number }

/** Reads the DPI stored in a JPEG or PNG and saves a copy with another DPI written into the header. Pixels are not touched; nothing is uploaded. */
export default function DpiTool() {
  const inputRef = useRef<HTMLInputElement>(null);
  const serial = useRef(0);
  const uid = useId();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<{ message: string; convert?: boolean } | null>(null);
  const [choice, setChoice] = useState<string>('300');
  const [custom, setCustom] = useState('');
  const [status, setStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const madeRef = useRef<Made | null>(null);
  madeRef.current = made;
  const cap = getLimits().maxFileBytes;

  const drop = () => { if (madeRef.current) URL.revokeObjectURL(madeRef.current.url); setMade(null); };

  const parsed = choice === 'custom' ? parseDpi(custom) : { ok: true as const, dpi: Number(choice) };
  const customError = choice === 'custom' && custom !== '' && !parsed.ok ? parsed.error : '';
  const target = parsed.ok ? parsed.dpi : null;
  const targetRef = useRef<number | null>(null);
  targetRef.current = target;

  const pick = async (file: File, extra = 0) => {
    const mine = ++serial.current;
    drop(); setError(null); setSaveError(''); setPicked(null); setStatus('Reading the file…');
    try {
      const size = await inspectSize(file); // the engine's header-only size, pixel and completeness checks
      const head = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()); // only the header is scanned for the DPI
      if (mine !== serial.current) return;
      const kind = sniffDpiKind(head);
      if (kind === 'image/webp') {
        setError({ message: 'DPI cannot be written to a WebP file, because WebP has no standard DPI field. Convert the picture to JPG or PNG first, then set the DPI here.', convert: true });
        setStatus('DPI cannot be written to WebP files.');
        return;
      }
      const dpi = readFileDpi(head);
      setPicked({ file, width: size.width, height: size.height, dpi, writable: kind !== null });
      setStatus(`${file.name}: ${describeDpi(dpi)}, ${formatDims(size.width, size.height)}.${extra > 0 ? ' Only the first file was used.' : ''}`);
    } catch (e) {
      if (mine !== serial.current) return;
      setStatus('');
      if (e instanceof EngineError && e.code === 'unsupported_type') {
        const heic = await isHeicFile(file).catch(() => false);
        if (mine !== serial.current) return;
        setError(heic ? { message: HEIC_HELP } : { message: 'This file type is not supported. DPI can be read and written for JPEG and PNG files only.', convert: true });
      }
      else setError({ message: toToolError(e, { maxFileBytes: cap }).message });
    }
  };

  const save = async () => {
    if (!picked || target === null) return;
    const mine = ++serial.current;
    drop(); setSaveError('');
    try {
      const r = setDpi(new Uint8Array(await picked.file.arrayBuffer()), target);
      if (mine !== serial.current || targetRef.current !== target) return; // the choice changed while the file was being read
      if (!r.ok) { setSaveError(r.error); return; }
      const name = outputName(picked.file.name, target, r.ext);
      const url = URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: r.mime }));
      setMade({ url, name, dpi: target, bytes: r.bytes.length });
      setStatus(`Copy ready at ${target} DPI. The pixels are unchanged.`);
    } catch {
      if (mine === serial.current) setSaveError('This file could not be read again. Choose it again and retry.');
    }
  };

  const choose = (c: string) => { setChoice(c); if (made) { drop(); setStatus(''); } };
  const typed = (v: string) => { setCustom(v); if (made) { drop(); setStatus(''); } };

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

  const reset = () => { serial.current++; drop(); setPicked(null); setError(null); setSaveError(''); setStatus(''); };

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Check and set the DPI of an image" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Check and set the DPI of an image</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-6">
          <Dropzone inputRef={inputRef} hasFile={!!picked} capText={`Up to ${formatCap(cap)}.`} accept="image/jpeg,image/png,image/webp" supportedText="Reads and writes DPI for JPEG and PNG." onPick={(f, extra) => { void pick(f, extra); }} />

          {error && (
            <div role="alert" data-testid="dpi-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">
              <p>{error.message}</p>
              {error.convert && <p className="mt-1">Convert it first: <a className="font-semibold underline" href="/webp-to-jpg/">WebP to JPG</a>, <a className="font-semibold underline" href="/webp-to-png/">WebP to PNG</a> or <a className="font-semibold underline" href="/avif-jfif-to-jpg/">AVIF to JPG</a>.</p>}
            </div>
          )}

          {picked && !error && (
            <div className="space-y-5" data-testid="dpi-found">
              <dl className="grid gap-x-6 gap-y-1 text-slate-900 sm:grid-cols-[auto_1fr]">
                <dt className="font-semibold">File</dt><dd>{picked.file.name}, {formatSize(picked.file.size)}</dd>
                <dt className="font-semibold">DPI stored in the file</dt><dd data-testid="dpi-current">{describeDpi(picked.dpi)}</dd>
                <dt className="font-semibold">Size in pixels</dt><dd data-testid="dpi-pixels">{formatDims(picked.width, picked.height)}</dd>
                {picked.dpi && <><dt className="font-semibold">Print size now</dt><dd data-testid="dpi-print-now">{printSize(picked.width, picked.height, picked.dpi.x, picked.dpi.y)}</dd></>}
              </dl>

              <fieldset className={fieldsetCls}>
                <legend className={legendCls}>Set DPI to</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  {DPI_PRESETS.map((d) => (
                    <label key={d} className="flex min-h-11 items-center gap-2"><input type="radio" name={`${uid}-dpi`} data-testid={`dpi-${d}`} className="size-4 accent-teal-700" checked={choice === String(d)} onChange={() => choose(String(d))} />{d} DPI</label>
                  ))}
                  <label className="flex min-h-11 items-center gap-2"><input type="radio" name={`${uid}-dpi`} data-testid="dpi-custom" className="size-4 accent-teal-700" checked={choice === 'custom'} onChange={() => choose('custom')} />Custom</label>
                </div>
                {choice === 'custom' && (
                  <div>
                    <label className={labelCls} htmlFor={`${uid}-custom`}>Custom DPI (1 to 65535)</label>
                    <input id={`${uid}-custom`} data-testid="dpi-custom-input" className={`${inputCls} max-w-40`} inputMode="numeric" autoComplete="off" value={custom} aria-invalid={customError ? 'true' : 'false'} aria-describedby={customError ? `${uid}-err` : undefined} onInput={(e) => typed((e.currentTarget as HTMLInputElement).value)} />
                    {customError && <p id={`${uid}-err`} role="alert" data-testid="dpi-custom-error" className={errCls}>{customError}</p>}
                  </div>
                )}
              </fieldset>

              {target !== null && <p className="text-slate-900" data-testid="dpi-print-new">Printed at {target} DPI, this picture is <span className="font-semibold">{printSize(picked.width, picked.height, target)}</span>.</p>}
              <p className={hintCls} data-testid="dpi-label-note">DPI is a label stored in the file. It tells a printer how large to print the pixels. It does not add detail, and the pixels are not changed.</p>

              {saveError && <p role="alert" data-testid="dpi-save-error" className={errCls}>{saveError}</p>}
              {target === null && choice === 'custom' && !customError && <p className={hintCls}>Type a DPI to enable saving.</p>}
              {!picked.writable ? <p className={errCls}>This file type cannot take a DPI tag.</p> : (
                <div className="flex flex-wrap gap-3">
                  <button type="button" data-testid="make" className={btnPrimary} disabled={target === null} onClick={() => { void save(); }}>Set DPI and save a copy</button>
                  <button type="button" data-testid="reset" className={btnSecondary} onClick={reset}>Start again</button>
                </div>
              )}
            </div>
          )}

          {made && (
            <div data-testid="dpi-result" className="space-y-3 rounded-xl border border-teal-700 bg-teal-50 p-4">
              <h3 className="text-lg font-semibold text-slate-950">Your copy is ready at {made.dpi} DPI</h3>
              <p className="text-slate-900">The pixels are unchanged. Size: {formatSize(made.bytes)}.{made.dpi < 10 ? ' Some programs treat a DPI below 10 as no DPI at all.' : ''}</p>
              <a data-testid="dpi-download" className={btnPrimary} href={made.url} download={made.name}>Download {made.name}</a>
            </div>
          )}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune reads and writes the DPI in your browser. The site's code does not upload the picture, and your original file is not changed.</p>
      </section>
    </div>
  );
}
