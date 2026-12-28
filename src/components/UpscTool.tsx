import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { UPSC, type FileSpec } from '../data/upsc';
import { fileRules, parseLimits, sheetBox, type LimitField, type RawLimits, type RuleStatus } from '../lib/upload-rules';
import type { ProcessOptions } from '../lib/engine/types';
import CleanPreview from './tool/CleanPreview';
import CropEditor from './tool/CropEditor';
import Dropzone from './tool/Dropzone';
import ProgressBar from './tool/Progress';
import { fitAspect, fullRect, isFullRect, padRect, type Rect, type Size } from './tool/crop';
import { getLimits } from './tool/engine';
import { formatCap, formatDims, formatSize } from './tool/format';
import { revealResult } from './tool/hooks';
import { canvasBlob, cropCanvas, cropFile, onWhite, whitenCanvas } from './tool/sheet';
import { findInkBounds, scaleRect } from './tool/trim';
import { useIntake } from './tool/useIntake';
import { useToolSession } from './tool/useSession';
import { btnPrimary, btnSecondary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';

type Kind = 'photo' | 'signature';

/** A portrait shape to start the photo crop from. The visitor can pull it into any shape. */
const PORTRAIT = 3.5 / 4.5;
/** Longest side of the photo. The instruction names no pixel size; an older UPSC FAQ says 550 to 1000, and this stays inside that too. */
const PHOTO_SIDE = 1000;
/** The sheet is cleaned at this size before it is reduced, so thin strokes stay whole. */
const SHEET_SIDE = 2000;

const FIELDS: Record<LimitField, string> = { minKb: 'Smallest size (KB)', maxKb: 'Largest size (KB)', minPx: 'Smallest side (px)', maxPx: 'Largest side (px)' };
const STATUS: Record<RuleStatus, { mark: string; word: string; cls: string }> = {
  pass: { mark: '✓', word: 'Pass', cls: 'text-emerald-900' },
  fail: { mark: '✕', word: 'Fail', cls: 'text-red-800' },
  check: { mark: '?', word: 'Check yourself', cls: 'text-amber-900' },
};

const startLimits = (s: FileSpec): RawLimits => ({ minKb: String(s.minKb), maxKb: String(s.maxKb), ...(s.minPx ? { minPx: String(s.minPx) } : {}), ...(s.maxPx ? { maxPx: String(s.maxPx) } : {}) });

function Step({ kind, step }: { kind: Kind; step: number }) {
  const spec = UPSC[kind];
  const id = useId();
  const { session, state } = useToolSession();
  const { inputRef, onPick } = useIntake(session);
  const cropImg = useRef<HTMLImageElement>(null);
  const prepare = useRef<HTMLButtonElement>(null);
  const [ran, setRan] = useState(false); // an error after Prepare is shown beside it, an error about the chosen file beside the chooser
  /** Focus is nowhere, which is where it goes when the pressed Prepare or Cancel button disappears. */
  const mayMoveFocus = () => { const a = document.activeElement; return !a || a === document.body; };
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [clean, setClean] = useState(false);
  const [trimMsg, setTrimMsg] = useState('');
  const [raw, setRaw] = useState<RawLimits>(() => startLimits(spec));
  const parsed = parseLimits(raw);
  const errors = parsed.ok ? {} : parsed.errors;
  /** The picture the box belongs to. Until that is the chosen one, the box is still being placed and Prepare has to wait. */
  const [placedOn, setPlacedOn] = useState<Size | null>(null);
  const placeId = useRef(0);
  const cap = getLimits().maxFileBytes;
  const natural = state.natural;

  /**
   * The crop box around everything written on the sheet, with a small margin. Reads the file, not the preview on the page:
   * right after a pick, WebKit can draw that one blank and Firefox can still draw the picture before it.
   */
  const boxAroundInk = async (current: () => boolean) => {
    const file = state.file;
    if (!file || !natural) return;
    try {
      const small = await cropFile(file, natural, null, 800);
      if (!current()) return;
      const ink = findInkBounds(small.getContext('2d')!.getImageData(0, 0, small.width, small.height).data, small.width, small.height);
      if (!ink) { setTrimMsg('No ink was found. Draw the box around your signatures by hand.'); return; }
      setCrop(padRect(scaleRect(ink, natural.width / small.width, natural.height / small.height, natural), 0.05, natural));
      setTrimMsg('The box was set around the ink. Make sure all three signatures are inside it.');
    } catch { if (current()) setTrimMsg('The ink could not be found on this device. Draw the box around your signatures by hand.'); }
  };
  /** Puts the box around the ink. Prepare waits for it, and a newer picture or a box set by hand makes it void. */
  const trimToInk = () => {
    const mine = ++placeId.current;
    const current = () => mine === placeId.current;
    setPlacedOn(null);
    void boxAroundInk(current).finally(() => { if (current()) setPlacedOn(natural); });
  };

  useEffect(() => {
    setClean(false); setTrimMsg('');
    setCrop(!natural ? null : kind === 'photo' && state.previewUrl ? fitAspect(fullRect(natural), PORTRAIT, natural) : fullRect(natural));
    if (kind !== 'signature' || !natural || !state.previewUrl) { setPlacedOn(natural); return; } // nothing to look for
    trimToInk();
    return () => { placeId.current++; };
  }, [natural]);

  useEffect(() => {
    if (!state.result) return;
    if (!mayMoveFocus()) return; // the visitor has moved on, for example to the other step
    resultHeading.current?.focus({ preventScroll: true });
    revealResult(resultHeading.current, download.current);
  }, [state.result?.url]);

  // Prepare is replaced by the progress bar during a run. After a cancel or a failure it comes back, and so does the focus.
  const wasRunning = useRef(false);
  useEffect(() => {
    const running = state.phase === 'processing';
    if (wasRunning.current && !running && !state.result && mayMoveFocus()) prepare.current?.focus({ preventScroll: true });
    wasRunning.current = running;
  }, [state.phase]);

  const changed = () => { session.clearResult(); session.dismissError(); };
  const moveCrop = (r: Rect) => { placeId.current++; setPlacedOn(natural); setCrop(r); setTrimMsg(''); changed(); };

  const run = () => {
    if (!parsed.ok || !natural || !state.file) return;
    setRan(true);
    const { minKb, maxKb, minPx, maxPx } = parsed.limits;
    const base: ProcessOptions = { format: 'jpeg', strategy: 'quality-first', lockAspect: true, fit: 'contain', background: 'white', minKb, maxKb };
    if (kind === 'photo') {
      void session.run({ ...base, maxWidth: PHOTO_SIDE, maxHeight: PHOTO_SIDE, ...(crop && state.previewUrl && !isFullRect(crop, natural) ? { crop } : {}) }, { filename: spec.file });
      return;
    }
    const file = state.file;
    void session.run(base, {
      filename: spec.file,
      prepare: async () => {
        const cut = await cropFile(file, natural, crop);
        const box = sheetBox(cut.width, cut.height, minPx!, maxPx!);
        const real = crop ?? natural; // a very large photo is decoded smaller, so `cut` can have fewer pixels than the crop
        const sheet = clean ? whitenCanvas(cropCanvas(cut, cut, fullRect(cut), SHEET_SIDE)) : cut;
        const notes = [
          ...(sheetBox(real.width, real.height, minPx!, maxPx!).enlarged ? [`The crop is only ${formatDims(Math.round(real.width), Math.round(real.height))}, so it was enlarged. That does not add detail. A closer or sharper photo gives a better file.`] : []),
          ...(box.w < box.width || box.h < box.height ? ['White was added around the crop to reach the smallest side. The signatures were not stretched.'] : []),
          ...(clean ? ['The paper was made white. Compare the strokes with your sheet.'] : []),
        ];
        return { file: await canvasBlob(onWhite(sheet, box)), options: { ...base, width: box.width, height: box.height }, notes };
      },
    });
  };

  const result = state.result;
  const rules = result && parsed.ok ? fileRules({ mime: result.data.mime, bytes: result.data.bytes, width: result.data.width, height: result.data.height, name: result.filename }, parsed.limits, spec) : [];
  const failed = rules.filter((r) => r.status === 'fail');
  const tooSmall = !!result && result.data.window.minBytes != null && result.data.bytes < result.data.window.minBytes;
  const noun = kind === 'photo' ? 'photo' : 'signature sheet';
  const heading = `Step ${step}: ${kind === 'photo' ? 'your photo' : 'your three signatures'}`;
  const verdict = failed.length ? `${spec.file} does not meet every limit` : `${spec.file} meets the measured limits`;
  // aria-label, not aria-labelledby, on both sections: the latter crashes Firefox's page process here when the accessibility of the page is read (see RelatedTools.astro).
  return (
    <section data-testid={`step-${kind}`} aria-label={heading} className={`${panelCls} mx-auto max-w-4xl space-y-5`}>
      <div>
        <h2 className="text-2xl font-bold text-slate-950">{heading}</h2>
        <p className="mt-1 text-slate-700">
          {kind === 'photo'
            ? 'Choose a recent colour photo with a plain white background.'
            : 'Sign three times on one sheet, one below another, and photograph the whole sheet. This tool works on that one picture and never copies a signature.'}
        </p>
      </div>
      <div role="status" aria-live="polite" className="sr-only">{state.phase === 'processing' ? 'Preparing your file.' : result ? `${spec.file} is ready. ${failed.length ? `${failed.length} limit not met.` : 'All measured limits are met.'}` : ''}</div>

      <Dropzone inputRef={inputRef} hasFile={!!state.file} capText={cap ? `Up to ${formatCap(cap)}.` : null} onPick={(f, extra) => { setRan(false); onPick(f, extra); }} noun={noun} dropText={`Drag and drop your ${noun} here`} />
      {state.notice && <p className="text-sm text-slate-800" data-testid="notice">{state.notice}</p>}
      {state.error && !ran && <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{state.error.message}</div>}

      {state.file && (
        <div className="space-y-3" data-testid="crop-section">
          <p className="text-sm text-slate-800"><span className="font-medium">{state.file.name}</span>{natural ? `, ${formatDims(natural.width, natural.height)}` : ''}, {formatSize(state.file.size)}</p>
          {state.previewUrl ? (
            <CropEditor src={state.previewUrl} natural={natural} rect={crop} lockAspect={false} imgRef={cropImg} onChange={moveCrop} faceGuide={kind === 'photo'} alt={kind === 'photo' ? 'Your photo, with the crop box on top' : 'Your signed sheet, with the crop box on top'} />
          ) : (
            <p className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800">This picture cannot be shown here, so it cannot be cropped. The whole picture will be used.</p>
          )}
          <p className={hintCls}>
            {kind === 'photo'
              ? 'Drag the box so your face fills the dashed oval. The oval covers three quarters of the box. With the keyboard, use the arrow keys to move the box and Alt plus arrow keys to resize it.'
              : 'The box should hold all three signatures and a little paper around them. With the keyboard, use the arrow keys to move the box and Alt plus arrow keys to resize it.'}
          </p>
          {kind === 'signature' && (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" data-testid="auto-trim" className={btnSecondary} disabled={!crop || !state.previewUrl} onClick={() => { changed(); trimToInk(); }}>Set the box around the ink</button>
                <button type="button" data-testid="crop-reset" className={btnSecondary} disabled={!crop} onClick={() => { if (natural) moveCrop(fullRect(natural)); }}>Use the whole picture</button>
              </div>
              <p role="status" className={hintCls} data-testid="trim-status">{trimMsg}</p>
              <CleanPreview on={clean} onChange={(on) => { setClean(on); changed(); }} file={state.file} natural={natural} crop={crop} transparent={state.alpha === true} disabled={!state.previewUrl} />
            </>
          )}
        </div>
      )}

      <fieldset className="min-w-0">
        <legend className="text-sm font-semibold text-slate-900">Limits (change them if your notice says something else)</legend>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.keys(raw) as LimitField[]).map((f) => (
            <div key={f}>
              <label htmlFor={`${id}-${f}`} className={labelCls}>{FIELDS[f]}</label>
              <input
                id={`${id}-${f}`} data-testid={f} type="text" inputMode="numeric" autoComplete="off" className={`${inputCls} mt-1`} value={raw[f]}
                aria-invalid={errors[f] ? true : undefined} aria-describedby={errors[f] ? `${id}-${f}-err` : undefined}
                onInput={(e) => { const v = e.currentTarget.value; setRaw((r) => ({ ...r, [f]: v })); changed(); }}
              />
              {errors[f] && <p id={`${id}-${f}-err`} role="alert" className={errCls}>{errors[f]}</p>}
            </div>
          ))}
        </div>
      </fieldset>

      {state.error && ran && <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{state.error.message}</div>}
      {state.phase === 'processing'
        ? <ProgressBar progress={state.progress} onCancel={() => session.cancel()} />
        : <button ref={prepare} type="button" data-testid="prepare" className={btnPrimary} disabled={!state.file || placedOn !== natural || state.inspecting || !parsed.ok} onClick={run}>Prepare {kind === 'photo' ? 'photo' : 'signatures'}</button>}

      {result && (
        <section data-testid="result" data-status={failed.length ? 'fail' : 'ok'} aria-label={verdict} className={`space-y-4 rounded-xl border-2 p-4 sm:p-5 ${failed.length ? 'border-amber-700 bg-amber-50 text-amber-950' : 'border-emerald-700 bg-emerald-50 text-emerald-950'}`}>
          <h3 ref={resultHeading} tabIndex={-1} className="scroll-mt-4 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            {verdict}
          </h3>
          {tooSmall && (
            <p data-testid="too-small-advice">
              {kind === 'photo'
                ? 'This photo holds too little detail to reach the smallest size, and SizeTune does not add filler. Use the original photo from your camera, or crop less.'
                : `A mostly white sheet holds little detail, and SizeTune does not add filler.${clean ? ' Turn off Make paper white, or' : ' You can'} crop closer to the signatures so the strokes are larger, or use a sharper photo.`}
            </p>
          )}
          <a ref={download} data-testid={failed.length ? 'download-anyway' : 'download'} href={result.url} download={result.filename} className={failed.length ? btnSecondary : btnPrimary}>
            {failed.length ? 'Download anyway' : `Download ${spec.file}`}
          </a>
          <img src={result.url} alt={kind === 'photo' ? 'Your prepared photo' : 'Your prepared signature sheet'} data-testid="result-image" className="block max-h-80 max-w-full border border-slate-300 bg-white" />
          <ul className="space-y-2" data-testid="rules">
            {rules.map((r) => (
              <li key={r.id} data-rule={r.id} data-status={r.status} className="sm:grid sm:grid-cols-[8.5rem_1fr] sm:gap-2">
                <span className={`block font-semibold ${STATUS[r.status].cls}`}><span aria-hidden="true">{STATUS[r.status].mark} </span>{STATUS[r.status].word}</span>
                <span className="block">{r.text}</span>
              </li>
            ))}
          </ul>
          {result.data.notes.length > 0 && <ul className="ml-5 list-disc text-sm" data-testid="notes">{result.data.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          <p className="text-sm">Your browser may add a number to the name if a file called {spec.file} is already in your downloads. Rename it before you upload.</p>
        </section>
      )}
    </section>
  );
}

/** Prepares the two files the UPSC portal asks for. Each step has its own picture, settings and result, and both run on the visitor's device. */
export default function UpscTool() {
  return (
    <div data-testid="tool" className="space-y-6">
      <Step kind="photo" step={1} />
      <Step kind="signature" step={2} />
    </div>
  );
}
