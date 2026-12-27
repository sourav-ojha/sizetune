import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { THUMB } from '../data/thumb-impression';
import { addsWhite, parseThumb, thumbBox, thumbCrop, thumbRules, type Area, type RawThumb, type ThumbField } from '../lib/thumb-impression';
import CleanPreview from './tool/CleanPreview';
import CropEditor from './tool/CropEditor';
import Dropzone from './tool/Dropzone';
import ProgressBar from './tool/Progress';
import { fullRect, padRect, type Rect, type Size } from './tool/crop';
import { getLimits } from './tool/engine';
import { formatCap, formatDims, formatSize } from './tool/format';
import { revealResult } from './tool/hooks';
import type { ToolOptions } from './tool/options';
import { canvasBlob, cropCanvas, cropFile, decodeScale, onWhite, whitenCanvas } from './tool/sheet';
import { findInkBounds, scaleRect } from './tool/trim';
import { useIntake } from './tool/useIntake';
import { useToolSession } from './tool/useSession';
import { btnPrimary, btnSecondary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';

/** The print is cleaned and reduced from at most this many pixels a side, unless the file itself is larger. */
const WORK_SIDE = 2000;
const FIELDS: Array<[ThumbField, string]> = [['width', 'Width (px)'], ['height', 'Height (px)'], ['minKb', 'Smallest size (KB)'], ['maxKb', 'Largest size (KB)']];
const NOT_FOUND = 'The print could not be found on this device. Move the box onto it by hand.';
const START: RawThumb = { width: String(THUMB.width), height: String(THUMB.height), minKb: String(THUMB.minKb), maxKb: String(THUMB.maxKb) };

/** Halves the picture until it is near its final size, so that thin ridges are averaged and not skipped, whatever the browser's own scaling does. */
function reduce(c: HTMLCanvasElement, longSide: number): HTMLCanvasElement {
  let out = c;
  for (let side = Math.max(c.width, c.height) / 2; side >= longSide; side /= 2) out = cropCanvas(out, out, fullRect(out), Math.round(side));
  return out;
}

/** Prepares one thumb impression for an upload form (FEATURE-083). */
export default function ThumbImpressionTool() {
  const id = useId();
  const { session, state } = useToolSession();
  const { inputRef, onPick } = useIntake(session);
  const cropImg = useRef<HTMLImageElement>(null);
  const prepare = useRef<HTMLButtonElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  const [ran, setRan] = useState(false); // an error after Prepare is shown beside it, an error about the chosen file beside the chooser
  /** The part of the picture to frame, and the box around it in the shape of the file. A new shape starts again from the first. */
  const [area, setArea] = useState<Area>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [clean, setClean] = useState(false);
  const [trimMsg, setTrimMsg] = useState('');
  const [raw, setRaw] = useState<RawThumb>(START);
  const parsed = parseThumb(raw);
  const errors = parsed.ok ? {} : parsed.errors;
  const shape = useRef<number>(THUMB.width / THUMB.height); // read by the automatic placing too, which can finish after a number was typed
  /** The picture the box belongs to. Until that is the chosen one, the box is still being placed and Prepare has to wait. */
  const [placedOn, setPlacedOn] = useState<Size | null>(null);
  const placeId = useRef(0);
  const cap = getLimits().maxFileBytes;
  const natural = state.natural;
  /** Focus is nowhere, which is where it goes when the pressed Prepare or Cancel button disappears. */
  const mayMoveFocus = () => { const a = document.activeElement; return !a || a === document.body; };

  const changed = () => { session.clearResult(); session.dismissError(); };
  const frame = (r: Area) => { if (!natural) return; setArea(r); setCrop(thumbCrop(r, shape.current, natural)); };

  /** Reads the file, not the preview on the page: right after a pick, WebKit can draw that one blank and Firefox can still draw the picture before it. */
  const boxAroundPrint = async (current: () => boolean) => {
    const file = state.file;
    if (!file || !natural) return;
    try {
      const small = await cropFile(file, natural, null, 800);
      if (!current()) return;
      const ink = findInkBounds(small.getContext('2d')!.getImageData(0, 0, small.width, small.height).data, small.width, small.height);
      if (!ink) { frame(null); setTrimMsg('No print was found. Move the box onto your thumb impression by hand.'); return; }
      frame(padRect(scaleRect(ink, natural.width / small.width, natural.height / small.height, natural), 0.05, natural));
      setTrimMsg('The box was set around the ink. If it also holds writing or a line, pull it in so that only the print is inside.');
    } catch { if (current()) { frame(null); setTrimMsg(NOT_FOUND); } }
  };
  /** Puts the box around the print. Prepare waits for it, and a newer picture makes it void. */
  const place = () => {
    const mine = ++placeId.current;
    const current = () => mine === placeId.current;
    setPlacedOn(null);
    void boxAroundPrint(current).finally(() => { if (current()) setPlacedOn(natural); });
  };

  useEffect(() => {
    setClean(false); setTrimMsg('');
    if (!natural) { setArea(null); setCrop(null); return; }
    if (!state.previewUrl) { setArea(null); setCrop(fullRect(natural)); setPlacedOn(natural); return; } // it cannot be cropped without seeing it
    frame(null);
    place();
    return () => { placeId.current++; };
  }, [natural]);

  useEffect(() => {
    if (!state.result || !mayMoveFocus()) return;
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

  const edit = (f: ThumbField, v: string) => {
    const next = { ...raw, [f]: v };
    setRaw(next);
    changed();
    const p = parseThumb(next);
    const ratio = p.ok ? p.spec.width / p.spec.height : shape.current;
    if (ratio === shape.current) return;
    shape.current = ratio;
    if (natural && state.previewUrl) setCrop(thumbCrop(area, ratio, natural));
  };

  const box = parsed.ok && crop ? thumbBox(crop, parsed.spec.width, parsed.spec.height) : null;
  // A very large photo is decoded smaller, so the crop can have fewer real pixels than its own size says.
  const real = natural && crop ? { width: Math.round(crop.width * decodeScale(natural)), height: Math.round(crop.height * decodeScale(natural)) } : null;
  const enlarged = !!box && !!real && Math.max(box.w, box.h) > Math.max(real.width, real.height);

  const run = () => {
    if (!parsed.ok || !natural || !state.file || !crop || !box || !real) return;
    setRan(true);
    const file = state.file;
    const { width, height, minKb, maxKb } = parsed.spec;
    const options: ToolOptions = { format: 'jpeg', strategy: 'quality-first', lockAspect: true, fit: 'contain', background: 'white', width, height, minKb, maxKb, dpi: THUMB.dpi };
    void session.run(options, {
      filename: THUMB.file,
      prepare: async () => {
        const notes: string[] = [];
        try {
          const cut = await cropFile(file, natural, crop);
          let print = cropCanvas(cut, cut, fullRect(cut), Math.max(WORK_SIDE, width, height));
          if (clean) {
            try {
              print = whitenCanvas(cropCanvas(print, print, fullRect(print)));
              notes.push('The paper was made white. Compare the ridges with your original.');
            } catch { notes.push('The paper could not be cleaned on this device, so this file was made from your original picture.'); }
          }
          if (enlarged) notes.push(`The crop has only ${formatDims(real.width, real.height)} to work with, so it was enlarged and the print may look blurred. A closer or sharper photo gives a better file.`);
          if (addsWhite(box)) notes.push('White was added beside the crop to reach the shape you asked for. The print was not stretched.');
          return { file: await canvasBlob(onWhite(reduce(print, Math.max(box.w, box.h)), box)), options, notes };
        } catch {
          // The picture was already shown, so it can be read: what fails here is a canvas or a decode that is too big for the device.
          throw { name: 'EngineError', code: state.previewUrl ? 'out_of_memory' : 'corrupt' };
        }
      },
    });
  };

  const result = state.result;
  const rules = result && parsed.ok ? thumbRules(result.data, parsed.spec) : [];
  const failed = rules.filter((r) => r.status === 'fail');
  const tooSmall = !!result && parsed.ok && result.data.bytes < parsed.spec.minKb * 1024;
  const tooLarge = !!result && parsed.ok && result.data.bytes > parsed.spec.maxKb * 1000;
  const verdict = failed.length ? `${THUMB.file} does not meet your limits` : `${THUMB.file} meets your limits`;
  // aria-label, not aria-labelledby: the latter crashes Firefox's page process when the accessibility of the page is read (see RelatedTools.astro).
  return (
    <section data-testid="tool" aria-label="Thumb impression resizer" className={`${panelCls} mx-auto max-w-4xl space-y-5`}>
      <h2 className="sr-only">Prepare your thumb impression</h2>
      <div role="status" aria-live="polite" data-testid="status" className="sr-only">{state.phase === 'processing' ? 'Preparing your file.' : result ? `${verdict}. ${formatDims(result.data.width, result.data.height)}, ${formatSize(result.data.bytes)}.` : ''}</div>

      <Dropzone inputRef={inputRef} hasFile={!!state.file} capText={cap ? `Up to ${formatCap(cap)}.` : null} onPick={(f, extra) => { setRan(false); onPick(f, extra); }} noun="thumb impression" dropText="Drag and drop your thumb impression here" />
      {state.notice && <p className="text-sm text-slate-800" data-testid="notice">{state.notice}</p>}
      {state.error && !ran && <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{state.error.message}</div>}

      {state.file && (
        <div className="space-y-3" data-testid="crop-section">
          <p className="text-sm text-slate-800"><span className="font-medium break-all">{state.file.name}</span>{natural ? `, ${formatDims(natural.width, natural.height)}` : ''}, {formatSize(state.file.size)}</p>
          {state.previewUrl ? (
            <>
              <CropEditor src={state.previewUrl} natural={natural} rect={crop} lockAspect aspect={shape.current} imgRef={cropImg} onChange={(r) => { placeId.current++; setPlacedOn(natural); setArea(r); setCrop(r); setTrimMsg(''); changed(); }} alt="Your thumb impression, with the crop box on top" />
              <p className={hintCls}>The box should hold the whole print and a little paper around it. Drag it or its handles. With the keyboard, use the arrow keys to move the box and Alt plus arrow keys to resize it.</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" data-testid="auto-trim" className={btnSecondary} disabled={!crop} onClick={() => { changed(); place(); }}>Set the box around the print</button>
                <button type="button" data-testid="crop-reset" className={btnSecondary} disabled={!crop} onClick={() => { if (!natural) return; placeId.current++; setPlacedOn(natural); frame(null); setTrimMsg(''); changed(); }}>Use the largest box</button>
              </div>
              <p role="status" className={hintCls} data-testid="trim-status">{trimMsg}</p>
              {box && addsWhite(box) && <p className={hintCls} data-testid="adds-white">The box does not have the shape of the file, so white is added beside it. The print is not stretched.</p>}
              {enlarged && <p className="text-sm font-medium text-amber-900" data-testid="enlarged">The box has fewer pixels than the file you asked for, so the print may look blurred. A closer photo helps.</p>}
              <CleanPreview on={clean} onChange={(on) => { setClean(on); changed(); }} file={state.file} natural={natural} crop={crop} transparent={state.alpha === true} disabled={!state.previewUrl} advice="Check that the ridges are still there. If thin or pale lines are missing, switch this off." />
            </>
          ) : (
            <p className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800">This picture cannot be shown here, so it cannot be cropped. The whole picture will be used.</p>
          )}
        </div>
      )}

      <fieldset className="min-w-0">
        <legend className="text-sm font-semibold text-slate-900">Size of the file</legend>
        <p id={`${id}-check`} className="mt-1 text-sm text-slate-800" data-testid="check-notice">These are common starting numbers, not the rule of your form. Check your form’s notice for the size and for which thumb to use, and change the numbers if it says something else.</p>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FIELDS.map(([f, label]) => (
            <div key={f}>
              <label htmlFor={`${id}-${f}`} className={labelCls}>{label}</label>
              <input
                id={`${id}-${f}`} data-testid={f} type="text" inputMode="numeric" autoComplete="off" className={`${inputCls} mt-1`} value={raw[f]}
                aria-invalid={errors[f] ? true : undefined} aria-describedby={errors[f] ? `${id}-${f}-err` : `${id}-check`}
                onInput={(e) => edit(f, e.currentTarget.value)}
              />
              {errors[f] && <p id={`${id}-${f}-err`} role="alert" className={errCls}>{errors[f]}</p>}
            </div>
          ))}
        </div>
      </fieldset>

      {state.error && ran && <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{state.error.message}</div>}
      {state.phase === 'processing'
        ? <ProgressBar progress={state.progress} onCancel={() => session.cancel()} />
        : <button ref={prepare} type="button" data-testid="prepare" className={btnPrimary} disabled={!state.file || !crop || placedOn !== natural || state.inspecting || !parsed.ok} onClick={run}>Prepare thumb impression</button>}

      {result && (
        <section data-testid="result" data-status={failed.length ? 'fail' : 'ok'} aria-label={verdict} className={`space-y-4 rounded-xl border-2 p-4 sm:p-5 ${failed.length ? 'border-amber-700 bg-amber-50 text-amber-950' : 'border-emerald-700 bg-emerald-50 text-emerald-950'}`}>
          <h3 ref={resultHeading} tabIndex={-1} className="scroll-mt-4 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{verdict}</h3>
          <ul className="space-y-2" data-testid="rules">
            {rules.map((r) => (
              <li key={r.id} data-rule={r.id} data-status={r.status} className="flex gap-3">
                <span className={`w-14 shrink-0 font-semibold ${r.status === 'pass' ? 'text-emerald-900' : 'text-red-800'}`}><span aria-hidden="true">{r.status === 'pass' ? '✓' : '✕'} </span>{r.status === 'pass' ? 'Pass' : 'Fail'}</span>
                <span>{r.text}</span>
              </li>
            ))}
          </ul>
          {tooSmall && <p data-testid="too-small-advice">This print cannot reach your smallest size at {formatDims(result.data.width, result.data.height)}, and SizeTune does not add filler. Type a larger width and height, or a lower smallest size, if your form allows it.{clean ? ' Turning off Make paper white can help too.' : ''}</p>}
          {tooLarge && <p data-testid="too-large-advice">This print cannot get below your largest size at {formatDims(result.data.width, result.data.height)}. Type a smaller width and height, or a higher largest size, if your form allows it.</p>}
          <img src={result.url} alt="Your prepared thumb impression" data-testid="result-image" className="block max-h-80 max-w-full border border-slate-300 bg-white" />
          <a ref={download} data-testid={failed.length ? 'download-anyway' : 'download'} href={result.url} download={result.filename} className={failed.length ? btnSecondary : btnPrimary}>
            {failed.length ? 'Download anyway' : `Download ${THUMB.file}`}
          </a>
          {result.data.notes.length > 0 && <ul className="ml-5 list-disc text-sm" data-testid="notes">{result.data.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          <p className="text-sm">These checks cover the file only. Look at the picture yourself: the ridges should be clear and the whole print inside.</p>
        </section>
      )}

      <p className="text-sm text-slate-700">Your thumb impression is read and changed in this browser tab. The site’s code does not upload it, and it is gone when you close or reload the tab.</p>
    </section>
  );
}
