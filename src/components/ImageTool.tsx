import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSyncExternalStore } from 'preact/compat';
import type { OutputFormat, ProcessOptions } from '../lib/engine/types';
import { DimensionFields, MinimumField, Settings, StrategyField } from './tool/Advanced';
import BatchPanel from './tool/BatchPanel';
import { BatchRunner, buildBatchZip } from './tool/batch';
import Compare from './tool/Compare';
import Dropzone from './tool/Dropzone';
import FormatPicker, { FormatNotes } from './tool/FormatPicker';
import ProgressBar from './tool/Progress';
import ResultPanel from './tool/ResultPanel';
import type { NextTool } from './tool/NextSteps';
import SizePicker, { NoLimitField } from './tool/SizePicker';
import { getLimits } from './tool/engine';
import { processWithDpi } from './tool/dpi';
import { formatCap, formatDims, formatKb } from './tool/format';
import { ensureVisible, useForm, useScrollAnchor, useWebpSupport } from './tool/hooks';
import { buildOptions, type FormState } from './tool/options';
import type { Unit } from './tool/units';
import { targetFromSearch } from './tool/query';
import { statusText, useIntake } from './tool/useIntake';
import { useToolSession } from './tool/useSession';
import { btnPrimary, btnSecondary, panelCls } from './tool/ui';

export interface ImageToolProps {
  /** Maximum size (KB) preselected when the tool opens. */
  defaultMaxKb?: number;
  /** Output format preselected when the tool opens (the converter pages use 'jpeg'). The user can still change it. */
  defaultFormat?: OutputFormat;
  /** Open with "No limit" selected, so the file is converted at the default quality (85 out of 100). A KB limit can still be chosen. */
  defaultNoLimit?: boolean;
  /** Accessible name and hidden heading of the tool region (default: the resizer wording). */
  label?: string;
  /** A picture to load as if the visitor had chosen it (used by tools that make an image on the same page). */
  initialFile?: File | null;
  /** What the visitor really chose, when `initialFile` was made from it (an AVIF opened as a PNG). Shown and compared with instead of `initialFile`. */
  source?: { name: string; bytes: number };
  /** The page opens files itself (AVIF), so a new choice goes to it. One file at a time. */
  intake?: { accept: string; supportedText: string; onPick: (file: File, extra: number) => void };
  /** Output size typed in when the tool opens (FEATURE-054 dimension pages); width and height are then the setting on show. */
  defaultSize?: { width: number; height: number; unit: Unit; dpi?: string };
  /** Related tools offered after a result. */
  next?: NextTool[];
}

const linkCls = 'inline-flex min-h-11 items-center font-medium text-slate-900 underline underline-offset-4 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
const ADVANCED_FIELDS = ['minKb', 'width', 'height', 'maxWidth', 'maxHeight', 'dpi'] as const;

export default function ImageTool({ defaultMaxKb = 50, defaultFormat, defaultNoLimit = false, label, initialFile = null, source, intake, defaultSize, next }: ImageToolProps) {
  const { session, state: raw } = useToolSession();
  const state = useMemo(() => {
    if (!source || !raw.result) return raw;
    const { data } = raw.result;
    return { ...raw, result: { ...raw.result, data: { ...data, source: { ...data.source, bytes: source.bytes }, originalFits: undefined } } };
  }, [raw, source]);
  const chosen = state.file && (source ?? { name: state.file.name, bytes: state.file.size });
  const [form, setForm] = useForm({
    maxKb: String(defaultMaxKb), noLimit: defaultNoLimit,
    ...(defaultSize ? { width: String(defaultSize.width), height: String(defaultSize.height), unit: defaultSize.unit, dpi: defaultSize.dpi ?? '' } : {}),
  });
  const webp = useWebpSupport();
  const anchor = useScrollAnchor();
  const manyRef = useRef<((files: File[]) => void) | undefined>(undefined);
  const { inputRef, onPick } = useIntake(session, (files) => manyRef.current?.(files));
  // A picture handed over by the page takes the file row from the first paint: the large empty box would shrink a moment later and move the settings.
  const [opening, setOpening] = useState(!!initialFile);
  useEffect(() => { if (initialFile) void session.selectFile(initialFile).finally(() => setOpening(false)); }, [initialFile, session]);
  // Several files at once go to a batch: one queue, one file at a time, one ZIP. A single file keeps using the single-file view above.
  const [batch] = useState(() => new BatchRunner({ process: processWithDpi, createObjectURL: (b) => URL.createObjectURL(b), revokeObjectURL: (u) => URL.revokeObjectURL(u) }));
  const batchState = useSyncExternalStore(batch.subscribe, batch.getSnapshot, batch.getSnapshot);
  const [batchNote, setBatchNote] = useState<string | null>(null);
  const [zipError, setZipError] = useState<string | null>(null);
  const [ranKey, setRanKey] = useState<string | null>(null);
  const [ranHasTarget, setRanHasTarget] = useState(true);
  const inBatch = batchState.rows.length > 0;
  useEffect(() => () => batch.dispose(), [batch]);
  const runRef = useRef<HTMLButtonElement>(null);
  const cap = getLimits().maxFileBytes;

  const [userFormat, setUserFormat] = useState<OutputFormat | null>(defaultFormat ?? null);
  // An opaque PNG with a size limit is preselected as JPEG (visible note, one click to undo); transparent PNGs keep Auto.
  const autoJpeg = userFormat === null && state.sniff?.kind === 'png' && state.alpha === false && !form.noLimit;
  const format: OutputFormat = userFormat ?? (autoJpeg ? 'jpeg' : 'auto');
  const effective: FormState = { ...form, format };
  const built = buildOptions(effective);
  const errors = built.ok ? {} : built.errors;
  const hasAlpha = state.result?.data.source.hasAlpha ?? state.alpha;
  const busy = state.phase === 'processing';
  // A size target handed over by another page (the file checker links to "/?max=50&min=20"). Applied after mount so the server HTML stays identical.
  const [linkedMin, setLinkedMin] = useState(false);
  useEffect(() => {
    const t = targetFromSearch(window.location.search);
    if (!t.maxKb && !t.minKb) return;
    setForm({ ...(t.maxKb ? { maxKb: t.maxKb, noLimit: false } : {}), ...(t.minKb ? { minKb: t.minKb } : {}) });
    if (t.minKb) setLinkedMin(true);
  }, []);

  // Auto-run: a run starts by itself when a file is accepted and whenever the settings change (typing is debounced).
  // `ranFor` remembers the file + settings a run was started for, so Cancel or a failed run never loops; the Resize button then offers a manual retry.
  const settingsKey = built.ok ? JSON.stringify(built.options) : null;
  const optsRef = useRef<ProcessOptions | null>(null);
  optsRef.current = built.ok ? built.options : null;
  // File + settings as last drawn. The timer below reads this, not its own copy: it can fire after a change is drawn but before the effect clears it.
  const token = state.file && settingsKey !== null ? `${state.fileSerial}|${settingsKey}` : null;
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const areaRef = useRef<HTMLDivElement>(null);
  const ranFor = useRef<string | null>(null);
  const lastSerial = useRef(-1);
  const reveal = useRef(true); // scroll to the next result? Yes for a new picture or a pressed button, no while the visitor is changing settings
  const [rev, setRev] = useState(0);
  const attempted = token !== null && ranFor.current === token;

  const startBatch = (opts: ProcessOptions | null, key: string | null) => { if (opts) { setRanKey(key); setRanHasTarget(opts.maxKb !== undefined || opts.minKb !== undefined); batch.start(opts); } };
  const onPickMany = (files: File[]) => {
    session.reset();
    const out = batch.add(files);
    setBatchNote(out.message);
    setZipError(null);
  };
  manyRef.current = onPickMany;
  // Queued files start as soon as the settings are valid: right away when files are added, or later once a bad setting is fixed.
  useEffect(() => {
    const s = batch.getSnapshot();
    if (s.rows.length > 0 && !s.running && s.rows.every((r) => r.status === 'queued') && optsRef.current) startBatch(optsRef.current, settingsKey);
  }, [batchState, settingsKey]);
  const downloadZip = async () => {
    try {
      const zip = await buildBatchZip(batchState.rows, ranHasTarget);
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'sizetune-images.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setZipError(null);
    } catch {
      setZipError('The ZIP could not be made. Use the download link on each file instead.');
    }
  };

  /** Any settings change invalidates the shown result/error (it no longer describes the current settings). */
  const update = useCallback((patch: Partial<FormState>) => {
    const { format: f, ...rest } = patch;
    if (f) setUserFormat(f);
    setForm(rest);
    anchor.hold();
    // Keep the height of the result until the new one is there, or the page below jumps up and down (and Firefox loses a click that is under way).
    // `display` overrides `empty:hidden`: the area is empty until the next run starts.
    if (areaRef.current && session.getSnapshot().file) Object.assign(areaRef.current.style, { minHeight: `${areaRef.current.offsetHeight}px`, display: 'block' });
    session.clearResult(null); // the changed settings re-run by themselves, so no "run was cancelled" notice
    session.dismissError();
    ranFor.current = null;
    reveal.current = false;
    setRev((n) => n + 1);
  }, [session, setForm, anchor.hold]);

  // Give the kept height back once there is a result or an error, or when no new run is coming (bad settings, Cancel, no file).
  useLayoutEffect(() => {
    const cancelled = state.phase === 'ready' && ranFor.current !== null;
    if (areaRef.current && (state.result || state.error || !state.file || settingsKey === null || cancelled)) Object.assign(areaRef.current.style, { minHeight: '', display: '' });
  }, [state.result, state.error, state.file, state.phase, settingsKey]);

  const run = (override?: Partial<FormState>) => {
    const b = buildOptions({ ...effective, ...override });
    if (b.ok) { anchor.hold(); reveal.current = true; ranFor.current = `${state.fileSerial}|${JSON.stringify(b.options)}`; void session.run(b.options); }
  };

  useEffect(() => {
    if (token === null || state.inspecting || ranFor.current === token) return;
    const fresh = lastSerial.current !== state.fileSerial; // a new file starts at once; typed settings wait for a pause
    lastSerial.current = state.fileSerial;
    if (fresh) reveal.current = true;
    const t = setTimeout(() => { ranFor.current = tokenRef.current; anchor.hold(); if (optsRef.current) void session.run(optsRef.current, { keepNotice: true }); }, fresh ? 0 : 350);
    return () => clearTimeout(t);
  }, [token, state.fileSerial, state.inspecting, rev, session, anchor.hold]);

  // Escape cancels a run from anywhere. Attached once at mount and checked against the live session state at key time,
  // so it works from the very first moment of a run (no wait for a render or an effect).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && session.getSnapshot().phase === 'processing') { anchor.hold(); session.cancel(); }
      if (e.key === 'Escape' && !e.defaultPrevented && batch.getSnapshot().running) batch.cancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [session, batch, anchor.hold]);

  const wasProcessing = useRef(false);
  useEffect(() => {
    // after Cancel the Cancel button disappears: keep keyboard focus on a live control
    if (wasProcessing.current && state.phase === 'ready') {
      // Cancel just unmounted. After a failed run focus the remedy ("Try again" / "Use JPEG instead") if there is one, else Resize.
      const remedy = state.error ? anchor.ref.current?.querySelector<HTMLElement>('[data-testid=retry],[data-testid=use-jpeg]') : null;
      (remedy ?? runRef.current)?.focus({ preventScroll: true });
    }
    wasProcessing.current = state.phase === 'processing';
  }, [state.phase, state.error]);

  const reset = () => {
    anchor.hold();
    session.reset();
    inputRef.current?.focus({ preventScroll: true });
    // the tool just got much shorter: make sure the user is looking at it, not at whatever is now below it
    requestAnimationFrame(() => requestAnimationFrame(() => ensureVisible(inputRef.current?.closest('[data-testid=dropzone]'), 'center')));
  };
  const useJpeg = () => {
    setUserFormat('jpeg');
    session.dismissError();
    if (hasAlpha === true) session.clearResult(); // the colour choice must be seen before anything is flattened
    else run({ format: 'jpeg' });
  };

  // One setting on show: the number of KB, or the format on a converter page, or the width and height on a page about exact dimensions.
  const leadIs = defaultSize ? 'dimensions' : defaultNoLimit ? 'format' : 'size';
  const hiddenError = ADVANCED_FIELDS.some((k) => errors[k] && !(leadIs === 'dimensions' && (k === 'width' || k === 'height'))) || (leadIs !== 'size' && !!errors.maxKb);
  const formats: OutputFormat[] = ['auto', 'jpeg', 'png', 'webp'];
  const sizeField = <SizePicker form={effective} errors={errors} update={update} />;
  const formatField = <FormatPicker lead={leadIs === 'format'} form={effective} update={update} formats={formats} webp={webp} />;
  const dimensionFields = (part?: 'size' | 'more') => (
    <DimensionFields form={effective} errors={errors} update={update} basis={state.natural} showMax={part !== 'size'} print part={part} legend={part === 'size' ? 'Resize to' : undefined} />
  );

  return (
    <section ref={anchor.ref} data-testid="tool" aria-label={label ?? 'Image resizer'} className={panelCls}>
      <h2 className="sr-only">{label ?? 'Resize your image'}</h2>
      <div role="status" aria-live="polite" data-testid="status" className="sr-only">{statusText(state, true)}</div>

      {/* One column, always in this order: the picture, one setting, the result. DOM order is the reading and tab order. */}
      <div className="space-y-4">
        {!inBatch && (
          <Dropzone tall quiet inputRef={inputRef} hasFile={!!state.file || opening} capText={cap ? `Up to ${formatCap(cap)}.` : null} {...(intake ?? { supportedText: 'JPEG, PNG or WebP. Choose several files to process them together.', onPick, onPickMany })}>
            {!state.file && opening && initialFile && (
              <div className="flex min-h-12 min-w-0 items-center gap-3">
                <span className="size-12 flex-none rounded border border-slate-300 bg-slate-100" />
                <p className="min-w-0 truncate text-base font-semibold text-slate-950">{source?.name ?? initialFile.name}</p>
              </div>
            )}
            {chosen && (
              <div className="flex min-h-12 min-w-0 items-center gap-3" data-testid="file-card">
                {state.previewUrl && (
                  <img data-testid="preview" src={state.previewUrl} alt="Preview of the selected image" className="size-12 flex-none rounded border border-slate-300 bg-slate-100 object-contain" />
                )}
                <p className="min-w-0 text-sm text-slate-700" data-testid="file-info">
                  <span className="block truncate text-base font-semibold text-slate-950">{chosen.name}</span>
                  {state.natural ? `${formatDims(state.natural.width, state.natural.height)}, ` : ''}{formatKb(chosen.bytes)}
                </p>
              </div>
            )}
          </Dropzone>
        )}
        {state.file && !state.previewUrl && (
          <p data-testid="no-preview" className="text-sm text-slate-700">{state.previewNote === 'failed' ? 'The preview could not be created; the file may be incomplete or damaged. SizeTune will still try to resize it.' : 'No preview for a very large image; it is still processed normally.'}</p>
        )}
        {state.notice && <p className="text-sm text-slate-800" data-testid="notice">{state.notice}</p>}
        {state.error && !state.file && (
          <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{state.error.message}</div>
        )}

        <Settings lead={{ size: sizeField, format: formatField, dimensions: leadIs === 'dimensions' ? dimensionFields('size') : null }[leadIs]} below={leadIs !== 'size'} forceOpen={hiddenError || linkedMin}>
          {leadIs !== 'size' && sizeField}
          {leadIs !== 'format' && formatField}
          {dimensionFields(leadIs === 'dimensions' ? 'more' : undefined)}
          <MinimumField form={effective} errors={errors} update={update} />
          <StrategyField form={effective} update={update} />
          <NoLimitField form={effective} update={update} sourceKind={state.sniff?.kind ?? null} />
        </Settings>
        <FormatNotes form={effective} errors={errors} update={update} hasAlpha={hasAlpha} hasFile={!!state.file} defaultNote={autoJpeg ? 'Your PNG will be saved as a JPEG: smaller files keep more detail. To keep the format, choose PNG under More options.' : undefined} />
        {state.file && !built.ok && <p className="text-sm font-medium text-red-800" data-testid="form-invalid">Fix the highlighted settings to continue.</p>}

        <div ref={areaRef} data-testid="result-area" className="space-y-4 empty:hidden">
          {inBatch && (
            <BatchPanel
              snapshot={batchState}
              note={batchNote}
              zipError={zipError}
              stale={!batchState.running && ranKey !== settingsKey && batchState.rows.some((r) => r.status !== 'queued')}
              hasTarget={ranHasTarget}
              invalid={!built.ok && batchState.rows.every((r) => r.status === 'queued')}
              onCancel={() => batch.cancel()}
              onZip={() => { void downloadZip(); }}
              onRerun={() => startBatch(optsRef.current, settingsKey)}
              onStartOver={() => { batch.reset(); setBatchNote(null); setZipError(null); setRanKey(null); requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true })); }}
            />
          )}
          {state.phase === 'processing' && (
            <ProgressBar progress={state.progress} onCancel={() => { anchor.hold(); session.cancel(); }} />
          )}

          {state.error && state.file && (
            <div role="alert" data-testid="error" className="space-y-2 rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">
              <p>{state.error.message}</p>
              {state.error.action === 'retry' && <button type="button" data-testid="retry" className={btnSecondary} onClick={() => run()}>Try again</button>}
              {state.error.action === 'use-jpeg' && <button type="button" data-testid="use-jpeg" className={btnSecondary} onClick={useJpeg}>Use JPEG instead</button>}
            </div>
          )}

          {state.result && (
            <ResultPanel
              view={state.result}
              originalName={chosen?.name ?? 'your image'}
              preview={state.previewUrl
                ? <Compare beforeUrl={state.previewUrl} afterUrl={state.result.url} />
                : <img src={state.result.url} alt="Result image" data-testid="result-image" className="mx-auto block max-h-[70vh] max-w-full rounded-lg border border-slate-300" />}
              reveal={reveal.current}
              onReset={reset}
              onTryJpeg={() => { reveal.current = true; setUserFormat('jpeg'); session.clearResult(); }}
              original={state.originalUrl && !source ? { url: state.originalUrl, name: state.file?.name ?? 'original' } : null}
              gps={state.gps}
              next={next}
            />
          )}

          {/* Resizing is automatic. These only appear when a run ended without a result (cancelled, failed). */}
          {state.file && !state.result && state.phase !== 'processing' && attempted && (
            <div className="flex flex-col gap-2 sm:flex-row">
              {built.ok && <button ref={runRef} type="button" data-testid="run" className={btnPrimary} disabled={busy || state.inspecting} onClick={() => run()}>Resize image</button>}
              <button type="button" data-testid="start-over" className={btnSecondary} onClick={reset}>Start over</button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3 text-sm leading-relaxed text-slate-600">
        <p>SizeTune processes your image in your browser. The site's code does not upload it and keeps no copy. By using the tool you agree to the terms of use.</p>
        <p className="-mb-2 flex flex-wrap gap-x-5">
          {[['/terms/', 'Terms of use'], ['/privacy/', 'Privacy policy']].map(([href, text]) => (
            <a key={href} href={href} target="_blank" rel="noopener" className={linkCls}>{text}<span className="sr-only"> (opens in a new tab)</span></a>
          ))}
        </p>
      </div>
    </section>
  );
}
