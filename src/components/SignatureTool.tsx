import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { OutputFormat, ProcessOptions } from '../lib/engine/types';
import { DimensionFields, MinimumField, Settings, StrategyField } from './tool/Advanced';
import CleanPreview from './tool/CleanPreview';
import CropEditor from './tool/CropEditor';
import Dropzone from './tool/Dropzone';
import FormatPicker, { FormatNotes } from './tool/FormatPicker';
import ProgressBar from './tool/Progress';
import ResultPanel from './tool/ResultPanel';
import type { NextTool } from './tool/NextSteps';
import SizePicker, { NoLimitField } from './tool/SizePicker';
import { aspectOf, coversMostOf, fitAspectKeeping, fullRect, isFullRect, padRect, setRectField, type Rect, type RectField } from './tool/crop';
import { getLimits } from './tool/engine';
import { formatCap, formatDims, formatSize } from './tool/format';
import { ensureVisible, useForm, useScrollAnchor, useWebpSupport } from './tool/hooks';
import { buildOptions, parseNumber, type FormState } from './tool/options';
import { canvasBlob, cropFile, whitenCanvas } from './tool/sheet';
import { findInkBounds, scaleRect } from './tool/trim';
import { statusText, useIntake } from './tool/useIntake';
import { useToolSession } from './tool/useSession';
import SelectBox, { selectCls } from './tool/SelectBox';
import { btnPrimary, btnSecondary, errCls, focusRing, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';

export interface SignatureToolProps {
  defaultMaxKb?: number;
  /** Optional preset output size. Nothing is prefilled unless the page asks for it. */
  defaultWidthPx?: number;
  defaultHeightPx?: number;
  /** A picture to load as if the visitor had chosen it (used by the signature maker on the same page). */
  initialFile?: File | null;
  /** Offer the "Make paper white" switch (pages that start from a photo of paper; a drawn signature has no paper). */
  paperSwitch?: boolean;
  /** Related tools offered after a result. */
  next?: NextTool[];
}

const ADVANCED_FIELDS = ['minKb', 'width', 'height'] as const;
const CROP_FIELDS: Array<[RectField, string]> = [['x', 'Left (px)'], ['y', 'Top (px)'], ['width', 'Crop width (px)'], ['height', 'Crop height (px)']];

const SIGNATURE_HINTS = {
  below_min: 'A small, simple signature holds very little data, and SizeTune will not pad a file with filler to reach a minimum. Crop less tightly, scan at a larger size, choose a larger output width and height, or lower the minimum.',
} as const;

export default function SignatureTool({ defaultMaxKb = 20, defaultWidthPx, defaultHeightPx, initialFile = null, paperSwitch = false, next }: SignatureToolProps) {
  const { session, state } = useToolSession();
  const [form, setForm] = useForm({
    maxKb: String(defaultMaxKb),
    format: 'jpeg',
    width: defaultWidthPx ? String(defaultWidthPx) : '',
    height: defaultHeightPx ? String(defaultHeightPx) : '',
  });
  const [userFormat, setUserFormat] = useState<OutputFormat | null>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [lockCrop, setLockCrop] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [margin, setMargin] = useState(0.03);
  const marginRef = useRef(margin); // read when Auto-trim answers, so a margin chosen while it was reading counts
  const [pan, setPan] = useState(true);
  const [draft, setDraft] = useState<Partial<Record<RectField, string>>>({});
  const [trimMsg, setTrimMsg] = useState('');
  /** Auto-trim is still reading the file. Resize waits for it, so that it never uses the box from before the trim. */
  const [trimming, setTrimming] = useState(false);
  const trimId = useRef(0);
  const [clean, setClean] = useState(false);
  const webp = useWebpSupport();
  const anchor = useScrollAnchor();
  const { inputRef, onPick } = useIntake(session);
  useEffect(() => { if (initialFile) void session.selectFile(initialFile); }, [initialFile, session]);
  const cropImg = useRef<HTMLImageElement>(null);
  const runRef = useRef<HTMLButtonElement>(null);
  const cap = getLimits().maxFileBytes;

  /** Makes an Auto-trim that has not answered yet void. */
  const voidTrim = () => { trimId.current++; setTrimming(false); };
  // New picture (natural is reset to null on every selection): the crop starts as the whole picture.
  useEffect(() => { setCrop(state.natural ? fullRect(state.natural) : null); setDraft({}); setTrimMsg(''); setZoom(1); setPan(true); setClean(false); return voidTrim; }, [state.natural]);

  const hasAlpha = state.result?.data.source.hasAlpha ?? state.alpha;
  const format: OutputFormat = userFormat ?? (hasAlpha === true ? 'png' : 'jpeg'); // JPEG unless the picture has transparency
  const effective: FormState = { ...form, format };
  const sendCrop = crop && state.natural && !isFullRect(crop, state.natural) ? crop : undefined;
  const built = buildOptions(effective, { crop: sendCrop });
  const errors = built.ok ? {} : built.errors;
  const busy = state.phase === 'processing';
  const basis = crop ? { width: crop.width, height: crop.height } : null;

  const update = useCallback((patch: Partial<FormState>) => {
    const { format: f, ...rest } = patch;
    if (f) setUserFormat(f);
    setForm(rest);
    anchor.hold();
    session.clearResult();
    session.dismissError();
  }, [session, setForm, anchor.hold]);

  const changeCrop = useCallback((r: Rect) => { setCrop(r); session.clearResult(); session.dismissError(); }, [session]);

  // Escape cancels a run from anywhere. Attached once at mount and checked against the live session state at key time,
  // so it works from the very first moment of a run (no wait for a render or an effect).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && session.getSnapshot().phase === 'processing') { anchor.hold(); session.cancel(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [session, anchor.hold]);

  const wasProcessing = useRef(false);
  useEffect(() => {
    if (wasProcessing.current && state.phase === 'ready') {
      // Cancel just unmounted. After a failed run focus the remedy ("Try again" / "Use JPEG instead") if there is one, else Resize.
      const remedy = state.error ? anchor.ref.current?.querySelector<HTMLElement>('[data-testid=retry],[data-testid=use-jpeg]') : null;
      (remedy ?? runRef.current)?.focus({ preventScroll: true });
    }
    wasProcessing.current = state.phase === 'processing';
  }, [state.phase, state.error]);

  const run = (overrideFormat?: OutputFormat) => {
    const b = buildOptions(overrideFormat ? { ...effective, format: overrideFormat } : effective, { crop: sendCrop });
    if (!b.ok) return;
    anchor.hold();
    void session.run(b.options, clean ? { prepare: () => cleaned(b.options) } : undefined);
  };
  /** The cropped sheet with white paper, ready for the engine. If the device cannot do it, the original goes through and the page says so. */
  const cleaned = async (options: ProcessOptions) => {
    const file = state.file!;
    try {
      const { crop: _done, ...rest } = options; // the crop is applied here
      const sheet = await canvasBlob(whitenCanvas(await cropFile(file, state.natural!, crop)));
      if (cap && sheet.size > cap) throw new Error('cleaned picture is too large for the engine');
      return { file: sheet, options: rest, notes: ['The paper was made white. Compare the strokes with your original before you use the file.'] };
    } catch {
      return { file, options, notes: ['The paper could not be cleaned on this device, so this file was made from your original picture.'] };
    }
  };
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
    if (hasAlpha === true) session.clearResult();
    else run('jpeg');
  };

  const editField = (f: RectField, raw: string) => {
    if (!crop || !state.natural) return;
    setDraft((d) => ({ ...d, [f]: raw }));
    const pn = parseNumber(raw, 'px');
    if (pn.kind === 'ok' && Number.isInteger(pn.value)) {
      const next = setRectField(crop, f, pn.value, state.natural, lockCrop && (f === 'width' || f === 'height'));
      manualCrop(next);
      if (next[f] !== pn.value) setDraft((d) => ({ ...d, [f]: String(next[f]) })); // show the value that was actually applied
    }
  };

  /** Message for a crop number field whose typed text is not a whole number of pixels (it is ignored, and the old value returns when the field loses focus). */
  const cropFieldError = (f: RectField): string | null => {
    const raw = draft[f];
    if (raw === undefined) return null;
    const pn = parseNumber(raw, 'px');
    return pn.kind === 'empty' || (pn.kind === 'ok' && Number.isInteger(pn.value)) ? null : 'Enter a whole number of pixels, 0 or more. Other values are ignored.';
  };

  // any hand edit ends the 'auto-trimmed' state, so changing the margin later never overwrites it
  const manualCrop = (r: Rect) => { voidTrim(); setTrimMsg(''); changeCrop(r); };
  const SHAPES: Array<[string, string, number | null]> = [['free', 'Free', null], ['2', '2 : 1 (wide)', 2], ['3', '3 : 1 (wider)', 3], ['4', '4 : 1 (widest)', 4], ['1', '1 : 1 (square)', 1]];
  const MARGINS: Array<[string, string]> = [['0', 'None'], ['0.03', 'Small'], ['0.06', 'Medium'], ['0.1', 'Large']];
  // shown shape is derived from the real crop, so it can never disagree with the box
  const shape = crop ? (SHAPES.find(([, , r]) => r !== null && Math.abs(aspectOf(crop) / r - 1) < 0.015)?.[0] ?? 'free') : 'free';
  const applyShape = (key: string) => {
    const ratio = SHAPES.find((x) => x[0] === key)?.[2];
    if (!ratio) { setLockCrop(false); return; }
    if (!crop || !state.natural) return;
    const fitted = fitAspectKeeping(crop, ratio, state.natural);
    if (!fitted) {
      // this shape would cut part of the crop: leave the box alone and say why
      setTrimMsg('That shape would cut off part of your signature. Choose a different shape, or leave it on Free.');
      return;
    }
    manualCrop(fitted);
    setDraft({});
    setLockCrop(true);
  };

  /**
   * Reads the file, not the preview on the page: right after a pick, WebKit can draw that one blank.
   * An answer that arrives after a newer picture, a newer trim or a crop set by hand is ignored.
   */
  const autoTrim = async () => {
    const file = state.file;
    const nat = state.natural;
    if (!file || !nat) return;
    const mine = ++trimId.current;
    setTrimming(true);
    try {
      const small = await cropFile(file, nat, null, 800);
      if (mine !== trimId.current) return;
      const { width: cw, height: ch } = small;
      const ink = findInkBounds(small.getContext('2d')!.getImageData(0, 0, cw, ch).data, cw, ch);
      if (!ink) { setTrimMsg('No signature was found to trim. Drag the crop box by hand instead.'); return; }
      const frac = marginRef.current;
      const trimmed = padRect(scaleRect(ink, nat.width / cw, nat.height / ch, nat), frac, nat, frac === 0 ? 0 : 2);
      changeCrop(trimmed);
      setDraft({});
      if (coversMostOf(trimmed, nat)) { setTrimMsg('Nothing could be trimmed automatically, so the whole picture is still selected. Drag the crop box around your signature by hand.'); return; }
      setTrimMsg(frac === 0 ? 'Cropped tight to the ink. Adjust it if needed.' : 'Cropped to the ink with a margin. Adjust it if needed.');
    } catch {
      if (mine === trimId.current) setTrimMsg('Automatic trimming is not available here. Drag the crop box by hand instead.');
    } finally {
      if (mine === trimId.current) setTrimming(false);
    }
  };

  return (
    <section ref={anchor.ref} data-testid="tool" aria-label="Signature resizer" className={`space-y-5 ${panelCls}`}>
      <h2 className="sr-only">Resize your signature</h2>
      <div role="status" aria-live="polite" data-testid="status" className="sr-only">{statusText(state)}</div>

      <Dropzone inputRef={inputRef} hasFile={!!state.file} capText={cap ? `Up to ${formatCap(cap)}.` : null} onPick={onPick} />
      {state.notice && <p className="text-sm text-slate-800" data-testid="notice">{state.notice}</p>}
      {state.error && !state.file && (
        <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{state.error.message}</div>
      )}
      {!state.file && (
        <details data-testid="signature-guidance" className="text-sm text-slate-900">
          <summary className={`inline-flex min-h-11 cursor-pointer items-center font-semibold underline decoration-slate-400 underline-offset-4 ${focusRing}`}>Tips for a clean signature</summary>
          <ul className="ml-5 list-disc space-y-0.5 pb-2">
            <li>Sign with dark ink (black or dark blue) on plain white paper.</li>
            <li>Scan it, or photograph it straight on in even light, with no shadows.</li>
            <li>Crop tight around the signature and keep a small margin.</li>
            <li>Leave the output size blank unless your form states a pixel size.</li>
          </ul>
        </details>
      )}

      {state.file && (
        <fieldset className="min-w-0 space-y-3" data-testid="crop-section">
          <legend className={legendCls}>Crop the signature</legend>
          <p className="text-sm text-slate-800" data-testid="file-info">
            <span className="font-medium">{state.file.name}</span>{' '}
            {state.natural ? `${formatDims(state.natural.width, state.natural.height)}, ` : ''}{formatSize(state.file.size)}
          </p>
          {state.previewUrl ? (
            <>
            <CropEditor
              src={state.previewUrl}
              natural={state.natural}
              rect={crop}
              lockAspect={lockCrop}
              imgRef={cropImg}
              onChange={(r) => { manualCrop(r); setDraft({}); }}
              zoom={zoom}
              pan={pan}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="crop-zoom" className={labelCls}>Zoom the picture</label> <span aria-hidden="true" className="text-sm text-slate-700">{Math.round(zoom * 100)}%</span>
                <input id="crop-zoom" data-testid="crop-zoom" type="range" min={1} max={4} step={0.25} value={zoom} aria-valuetext={`${Math.round(zoom * 100)} percent`} className="h-11 w-full accent-teal-700" onChange={(e) => setZoom(Number(e.currentTarget.value))} />
              </div>
              <div>
                <label htmlFor="crop-shape" className={labelCls}>Crop shape</label>
                <SelectBox><select id="crop-shape" data-testid="crop-shape" className={`${inputCls} ${selectCls}`} value={shape} disabled={!crop} onChange={(e) => applyShape(e.currentTarget.value)}>
                  {SHAPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select></SelectBox>
              </div>
              <div>
                <label htmlFor="crop-margin" className={labelCls}>Margin for Auto-trim</label>
                <SelectBox><select id="crop-margin" data-testid="crop-margin" className={`${inputCls} ${selectCls}`} value={String(margin)} onChange={(e) => { const m = Number(e.currentTarget.value); setMargin(m); marginRef.current = m; if (trimMsg.startsWith('Cropped')) void autoTrim(); }}>
                  {MARGINS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select></SelectBox>
              </div>
            </div>
            {zoom > 1 && (
              <label className="flex min-h-11 items-center gap-2 text-sm text-slate-900">
                <input type="checkbox" data-testid="crop-pan" className="size-5 accent-teal-700" checked={pan} onChange={(e) => setPan(e.currentTarget.checked)} />
                <span>On a touch screen, a finger on the box scrolls the picture; use the round handles to resize it</span>
              </label>
            )}
            </>
          ) : (
            <p data-testid="no-preview" className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800">{state.previewNote === 'failed' ? 'The preview could not be created; the file may be incomplete or damaged. You can still use the number fields and try Resize.' : 'This picture is too large to show here. Use the number fields to crop it.'}</p>
          )}
          <p className={hintCls}>Drag the box or its handles. Zoom in to place the edges precisely, then scroll the picture with the wheel, scrollbars or a finger. With the keyboard: focus the box, then arrow keys move it, Alt plus arrow keys resize it, and Shift makes bigger steps. Or type exact numbers below.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CROP_FIELDS.map(([f, label]) => (
              <div key={f}>
                <label htmlFor={`crop-${f}`} className={labelCls}>{label}</label>
                <input
                  id={`crop-${f}`}
                  data-testid={`crop-${f}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className={`${inputCls} mt-1`}
                  value={draft[f] ?? (crop ? String(crop[f]) : '')}
                  disabled={!crop}
                  aria-invalid={cropFieldError(f) ? true : undefined}
                  aria-describedby={cropFieldError(f) ? `crop-${f}-err` : undefined}
                  onChange={(e) => editField(f, e.currentTarget.value)}
                  onBlur={() => setDraft((d) => { const { [f]: _gone, ...rest } = d; return rest; })}
                />
                {cropFieldError(f) && <p id={`crop-${f}-err`} role="alert" data-testid={`crop-${f}-error`} className={errCls}>{cropFieldError(f)}</p>}
              </div>
            ))}
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-900">
            <input type="checkbox" data-testid="lock-crop" className="size-5 accent-teal-700" checked={lockCrop} onChange={(e) => setLockCrop(e.currentTarget.checked)} />
            <span>Keep the crop box’s shape when resizing it</span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" data-testid="auto-trim" className={btnSecondary} onClick={() => void autoTrim()} disabled={!crop || !state.previewUrl}>Auto-trim whitespace</button>
            <button type="button" data-testid="crop-reset" className={btnSecondary} onClick={() => { if (state.natural) { manualCrop(fullRect(state.natural)); setDraft({}); } }} disabled={!crop}>Use the whole picture</button>
          </div>
          <p role="status" className={hintCls} data-testid="trim-status">{trimMsg}</p>
          {paperSwitch && (
            <CleanPreview
              on={clean}
              onChange={(on) => { setClean(on); anchor.hold(); session.clearResult(); session.dismissError(); }}
              file={state.file}
              natural={state.natural}
              crop={crop}
              transparent={hasAlpha === true}
              disabled={!state.previewUrl}
            />
          )}
          {crop && <p className="text-sm text-slate-800" data-testid="crop-summary">Crop: {formatDims(crop.width, crop.height)} (shape {aspectOf(crop).toFixed(2)} : 1)</p>}
        </fieldset>
      )}

      <Settings lead={<SizePicker form={effective} errors={errors} update={update} />} forceOpen={ADVANCED_FIELDS.some((k) => errors[k])}>
        <DimensionFields form={effective} errors={errors} update={update} basis={basis} showMax={false} legend="Output size in pixels (optional)" />
        <FormatPicker
          form={effective}
          update={update}
          formats={['jpeg', 'png']}
          webp={webp}
          intro="JPEG is the usual choice for a signature upload. If your scan has transparent areas, PNG is preselected so they are not filled without asking."
        />
        <MinimumField form={effective} errors={errors} update={update} />
        <StrategyField form={effective} update={update} />
        <NoLimitField form={effective} update={update} />
      </Settings>
      <FormatNotes form={effective} errors={errors} update={update} hasAlpha={hasAlpha} hasFile={!!state.file} />

      {state.phase === 'processing' ? (
        <ProgressBar progress={state.progress} onCancel={() => { anchor.hold(); session.cancel(); }} />
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <button ref={runRef} type="button" data-testid="run" className={btnPrimary} disabled={!state.file || busy || state.inspecting || trimming || !built.ok} onClick={() => run()}>
            Resize signature
          </button>
          {state.file && <button type="button" data-testid="start-over" className={btnSecondary} onClick={reset}>Start over</button>}
        </div>
      )}
      {state.file && !built.ok && <p className="text-sm font-medium text-red-800" data-testid="form-invalid">Fix the highlighted settings to continue.</p>}

      {state.error && state.file && (
        <div role="alert" data-testid="error" className="space-y-2 rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">
          <p>{state.error.message}</p>
          {state.error.action === 'retry' && <button type="button" data-testid="retry" className={btnSecondary} disabled={trimming} onClick={() => run()}>Try again</button>}
          {state.error.action === 'use-jpeg' && <button type="button" data-testid="use-jpeg" className={btnSecondary} disabled={trimming} onClick={useJpeg}>Use JPEG instead</button>}
        </div>
      )}

      {state.result && (
        <ResultPanel
          view={state.result}
          originalName={state.file?.name ?? 'your signature'}
          hints={SIGNATURE_HINTS}
          resetLabel="Process another signature"
          onReset={reset}
          onTryJpeg={() => { setUserFormat('jpeg'); session.clearResult(); }}
          original={state.originalUrl ? { url: state.originalUrl, name: state.file?.name ?? 'original' } : null}
          gps={state.gps}
          next={next}
          preview={(
            <div data-testid="signature-preview" className="rounded-lg border border-slate-300 bg-white p-3">
              <p className="mb-2 text-sm text-slate-800">Preview on white paper, at its real pixel size (reduced only if it does not fit the screen).</p>
              <img src={state.result.url} alt="Your resized signature on a white background" className="mx-auto block max-w-full bg-white" data-testid="signature-result-image" />
            </div>
          )}
        />
      )}

      <div className="text-sm text-slate-700">
        <p>
          SizeTune processes your signature in your browser. The site's code does not upload it, and SizeTune keeps no copy of it; your browser releases it when you close the tab. By using the tool you agree to the terms of use.
        </p>
        <p className="mt-1 flex flex-wrap gap-x-5">
          {[['/terms/', 'Terms of use'], ['/privacy/', 'Privacy policy']].map(([href, label]) => (
            <a key={href} href={href} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-medium text-teal-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              {label}<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </p>
      </div>
    </section>
  );
}
