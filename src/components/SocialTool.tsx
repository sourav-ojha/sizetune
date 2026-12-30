import { useEffect, useId, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { EngineError, getLimits, inspectSize, processImage } from './tool/engine';
import { formatCap, formatDims, formatSize, normalizeHex } from './tool/format';
import { HEIC_HELP } from './tool/errors';
import { revealResult } from './tool/hooks';
import { Settings } from './tool/Advanced';
import NextSteps, { type NextTool } from './tool/NextSteps';
import { SNIFF_BYTES, sniffImage } from './tool/sniff';
import { btnPrimary, btnSecondary, hintCls, inputCls, labelCls, panelCls } from './tool/ui';
import { compose, type Fit } from './social/compose';
import { detectKind } from '../lib/avif';
import { decodeSize, type Focus } from './social/layout';
import { presetsFor, type PlatformId } from '../data/socialPresets';
import { canvasToBlob } from '../lib/canvas-blob';

/** A message written for the user. Anything else that goes wrong is replaced by a generic one so raw browser errors never reach the page. */
class PickError extends Error {}

interface Props { platform: PlatformId; next?: NextTool[] }
interface Out { url: string; blob: Blob; width: number; height: number; fit: Fit; note: string | null; enlarged: boolean }

const FOCI: Array<[Focus, string]> = [['center', 'Centre'], ['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']];

/** Fit one picture to a platform's image size in the browser. The file is never sent anywhere. */
export default function SocialTool({ platform, next }: Props) {
  const presets = presetsFor(platform);
  const uid = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);
  const fileRef = useRef<File | null>(null);
  const serial = useRef(0);
  const [hasFile, setHasFile] = useState(false);
  const [presetId, setPresetId] = useState(presets[0].id);
  const preset = presets.find((p) => p.id === presetId) ?? presets[0];
  const [fit, setFit] = useState<Fit>(presets[0].fit ?? 'crop');
  const [focus, setFocus] = useState<Focus>('center');
  const [pad, setPad] = useState<'white' | 'black' | 'custom'>('white');
  const [hex, setHex] = useState('#ffffff');
  const [maxKb, setMaxKb] = useState(preset.maxKb ? String(preset.maxKb) : '');
  const [out, setOut] = useState<Out | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickNote, setPickNote] = useState<string | null>(null);
  const [rev, setRev] = useState(0); // bumped for every picture picked, so the result is made again even when the settings did not change
  const lastUrl = useRef<string | null>(null);
  const cap = getLimits().maxFileBytes;
  const bg = pad === 'white' ? '#ffffff' : pad === 'black' ? '#000000' : normalizeHex(hex) ?? '#ffffff';
  const capKb = maxKb.trim() === '' ? null : Number(maxKb);
  const capInvalid = capKb !== null && !(/^\d{1,6}$/.test(maxKb.trim()) && capKb > 0);

  const choosePreset = (id: string) => {
    setPresetId(id);
    const next = presets.find((p) => p.id === id);
    setMaxKb(next?.maxKb ? String(next.maxKb) : '');
    // A size that is about keeping the whole picture starts in colour-bars mode; leaving it returns to crop. Otherwise the person's choice stays.
    if (next?.fit) setFit(next.fit);
    else if (preset.fit) setFit('crop');
  };

  const pick = async (file: File, extra = 0) => {
    const mine = ++serial.current;
    setError(null);
    try {
      if (file.size > cap) throw new PickError(`This file is larger than ${formatCap(cap)}. Choose a smaller image.`);
      const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
      if (!sniffImage(head).kind) throw new PickError(detectKind(head) === 'heic' ? HEIC_HELP : 'This is not a JPEG, PNG or WebP image. Choose one of those formats.');
      const size = await inspectSize(file);
      const big = presets.reduce((m, p) => ({ w: Math.max(m.w, p.width), h: Math.max(m.h, p.height) }), { w: 0, h: 0 });
      const d = decodeSize(size.width, size.height, big.w, big.h);
      // The browser applies the EXIF orientation while decoding, so the picture is turned once and matches the system viewer.
      let bmp = await createImageBitmap(file, { imageOrientation: 'from-image', ...(d ? { resizeWidth: d.width, resizeHeight: d.height, resizeQuality: 'high' as const } : {}) });
      // Some browsers size a rotated photo before turning it, which squashes it. If the shape is off, decode again at full size.
      if (d && Math.abs(bmp.width / bmp.height - size.width / size.height) > 0.02 * (size.width / size.height)) {
        bmp.close();
        bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      }
      if (mine !== serial.current) { bmp.close(); return; }
      run.current++; // a render still running for the old picture must not touch its closed bitmap or show an error
      bitmapRef.current?.close();
      bitmapRef.current = bmp;
      fileRef.current = file;
      setHasFile(true);
      setRev((n) => n + 1);
      setPickNote(extra > 0 ? 'Only the first file was used.' : null);
    } catch (e) {
      if (mine === serial.current) setError(e instanceof EngineError || e instanceof PickError ? e.message : 'This image could not be read. It may be damaged, or too large for this device.');
    }
  };

  useEffect(() => {
    const el = inputRef.current;
    const f = el?.files?.[0];
    if (el && f) { void pick(f); el.value = ''; }
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);

  // The result is made again whenever the picture or a setting changes. `run` ignores a result that arrives after a newer request started.
  const run = useRef(0);
  useEffect(() => {
    const bmp = bitmapRef.current;
    if (!hasFile || !bmp || capInvalid) return;
    const mine = ++run.current;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const canvasEl = compose(bmp, preset.width, preset.height, fit, focus, bg);
        let blob = await canvasToBlob(canvasEl, 'image/jpeg', 0.92);
        if (!blob || blob.type !== 'image/jpeg') throw new EngineError('encode_failed', 'This browser could not save the picture. Try another browser.');
        let note: string | null = null;
        if (capKb !== null && blob.size > capKb * 1000) {
          const r = await processImage(blob, { format: 'jpeg', strategy: 'quality-first', lockAspect: true, fit: 'contain', background: 'white', width: preset.width, height: preset.height, maxKb: capKb });
          blob = r.blob;
          const fits = r.status === 'ok' || r.status === 'raised';
          note = `${fits ? 'Quality was lowered to fit your size limit.' : 'Your size limit could not be reached at this size.'}${r.message ? ` ${r.message}` : ''}${r.notes.length ? ` ${r.notes.join(' ')}` : ''}`;
        }
        if (mine !== run.current) return;
        const need = Math.max(preset.width / bmp.width, preset.height / bmp.height);
        const enlarged = (fit === 'crop' ? need : Math.min(preset.width / bmp.width, preset.height / bmp.height)) > 1;
        const url = URL.createObjectURL(blob);
        lastUrl.current = url;
        setOut((old) => { if (old) URL.revokeObjectURL(old.url); return { url, blob, width: preset.width, height: preset.height, fit, note, enlarged }; });
        setError(null);
      } catch (e) {
        if (mine === run.current) setError(e instanceof EngineError ? e.message : 'The picture could not be made. Try a smaller picture or another browser.');
      } finally {
        if (mine === run.current) setBusy(false);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [hasFile, rev, preset.id, fit, focus, bg, capKb, capInvalid]);

  // A new picture brings its result into view once. A changed setting does not: the person is working on the settings above it.
  const shownRev = useRef(0);
  useEffect(() => {
    if (!out || shownRev.current === rev) return;
    shownRev.current = rev;
    revealResult(resultRef.current, downloadRef.current);
  }, [out]);

  useEffect(() => () => { run.current++; serial.current++; bitmapRef.current?.close(); if (lastUrl.current) URL.revokeObjectURL(lastUrl.current); }, []);

  const name = (fileRef.current?.name ?? 'image').replace(/\.[^.]+$/, '') || 'image';
  const radio = 'size-4 accent-teal-700';
  return (
    <section data-testid="tool" aria-label={`${platform === 'youtube' ? 'YouTube' : platform === 'linkedin' ? 'LinkedIn' : 'Instagram'} image resizer`} className={`${panelCls} lg:p-6`}>
      <h2 className="sr-only">Fit your image to a size</h2>
      <div role="status" aria-live="polite" data-testid="status" className="sr-only">{out ? `Ready, ${formatDims(out.width, out.height)}.` : busy ? 'Working.' : ''}</div>
      {/* Always in this order: the picture, one setting, the result. */}
      <div className="space-y-5">
          <Dropzone tall inputRef={inputRef} hasFile={hasFile} capText={cap ? `Up to ${formatCap(cap)}.` : null} onPick={(f, extra) => { void pick(f, extra); }}>
            {hasFile && fileRef.current && (
              <p className="min-w-0 text-sm text-slate-700" data-testid="file-info">
                <span className="block truncate text-base font-semibold text-slate-950">{fileRef.current.name}</span>
                {formatSize(fileRef.current.size)}
              </p>
            )}
          </Dropzone>
          {error && <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          {pickNote && <p role="note" data-testid="notice" className="text-sm text-slate-800">{pickNote}</p>}
          <Settings below forceOpen={capInvalid} lead={(
          <div>
            <label htmlFor={`${uid}-preset`} className={labelCls}>Size</label>
            <select id={`${uid}-preset`} data-testid="preset" className={inputCls} value={preset.id} onChange={(e) => choosePreset(e.currentTarget.value)}>
              {presets.map((p) => <option key={p.id} value={p.id}>{p.label}, {formatDims(p.width, p.height)}</option>)}
            </select>
            <p className={hintCls}>{preset.note}</p>
            <p className={hintCls}>
              Source: <a data-testid="preset-source" className="font-medium text-teal-800 underline underline-offset-4" href={`/guides/social-image-sizes/#${preset.source.id}`}>{preset.source.name}</a>.
              {' '}<span data-testid="preset-checked">Last checked {preset.checkedOn}.</span>
            </p>
          </div>
          )}>
          <fieldset className="min-w-0 space-y-2" data-testid="fit-picker">
            <legend className="mb-2 text-base font-semibold text-slate-950">If the picture has a different shape</legend>
            {([['crop', 'Crop to fill the frame'], ['pad', 'Fit whole picture, add colour bars'], ['blur', 'Fit whole picture, blurred background']] as Array<[Fit, string]>).map(([v, label]) => (
              <label key={v} className="flex min-h-11 items-center gap-2 text-base text-slate-900">
                <input type="radio" name={`${uid}-fit`} data-testid={`fit-${v}`} className={radio} checked={fit === v} onChange={() => setFit(v)} />{label}
              </label>
            ))}
          </fieldset>

          {fit === 'crop' && (
            <div>
              <label htmlFor={`${uid}-focus`} className={labelCls}>Keep this part of the picture</label>
              <select id={`${uid}-focus`} data-testid="focus" className={inputCls} value={focus} onChange={(e) => setFocus(e.currentTarget.value as Focus)}>
                {FOCI.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </div>
          )}

          {fit === 'pad' && (
            <fieldset className="min-w-0 space-y-2" data-testid="pad-picker">
              <legend className="mb-2 text-base font-semibold text-slate-950">Bar colour</legend>
              {([['white', 'White'], ['black', 'Black'], ['custom', 'Custom colour']] as Array<['white' | 'black' | 'custom', string]>).map(([v, label]) => (
                <label key={v} className="flex min-h-11 items-center gap-2 text-base text-slate-900">
                  <input type="radio" name={`${uid}-pad`} data-testid={`pad-${v}`} className={radio} checked={pad === v} onChange={() => setPad(v)} />{label}
                </label>
              ))}
              {pad === 'custom' && (
                <div>
                  <label htmlFor={`${uid}-hex`} className={labelCls}>Colour (hex, such as #ffcc00)</label>
                  <input id={`${uid}-hex`} data-testid="pad-hex" className={inputCls} value={hex} onInput={(e) => setHex(e.currentTarget.value)} aria-invalid={normalizeHex(hex) ? undefined : 'true'} />
                  {!normalizeHex(hex) && <p className="mt-1 text-sm font-medium text-red-800">Enter a colour such as #ffcc00. White is used until it is valid.</p>}
                </div>
              )}
            </fieldset>
          )}

          <div>
            <label htmlFor={`${uid}-max`} className={labelCls}>Maximum file size, in KB (optional)</label>
            <input id={`${uid}-max`} data-testid="max-kb" type="text" inputMode="numeric" autoComplete="off" className={inputCls} value={maxKb} aria-invalid={capInvalid ? 'true' : undefined} onInput={(e) => setMaxKb(e.currentTarget.value)} />
            {capInvalid ? <p className="mt-1 text-sm font-medium text-red-800">Enter a whole number above zero, or leave it empty.</p> : <p className={hintCls}>Leave empty for no limit. If a result is larger, the quality is lowered to fit.</p>}
          </div>
          </Settings>

          {out && (
            <div ref={resultRef} data-testid="social-result" data-width={out.width} data-height={out.height} data-fit={out.fit} data-bytes={out.blob.size} data-busy={busy ? 'true' : 'false'} className="scroll-mt-4 space-y-3">
              <p className="text-sm text-slate-800" data-testid="social-info">{formatDims(out.width, out.height)}, JPEG, {formatSize(out.blob.size)}</p>
              {out.note && <p className="text-sm text-slate-800" data-testid="lowered-note">{out.note}</p>}
              {busy && <p className="text-sm text-slate-700" data-testid="updating">Updating the preview.</p>}
              {out.enlarged && <p role="note" className="rounded-lg border border-amber-600 bg-amber-50 p-3 text-sm text-amber-950" data-testid="enlarge-note">Your picture is smaller than this size, so it was enlarged and may look soft. A larger original gives a sharper result.</p>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <a data-testid="download" role="button" href={out.url} download={`${name}-${preset.id}.jpg`} aria-disabled={busy ? 'true' : undefined} onClick={(e) => { if (busy) e.preventDefault(); }} ref={downloadRef} className={`${btnPrimary} ${busy ? 'opacity-50' : ''}`}>Download image</a>
                <a data-testid="resize-link" className={btnSecondary} href="/">Resize to a KB limit</a>
              </div>
              <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                <img data-testid="social-preview" src={out.url} width={out.width} height={out.height} alt={`Preview, ${formatDims(out.width, out.height)}`} className="block h-auto max-h-[70vh] w-auto max-w-full" />
              </div>
              <button type="button" className={btnSecondary} data-testid="start-over" onClick={() => { run.current++; serial.current++; setBusy(false); bitmapRef.current?.close(); bitmapRef.current = null; setHasFile(false); setOut((o) => { if (o) URL.revokeObjectURL(o.url); return null; }); setError(null); inputRef.current?.focus(); }}>Start over</button>
              {next && <NextSteps tools={next} />}
            </div>
          )}
      </div>
      <p className="mt-5 text-sm text-slate-700">SizeTune fits your image in your browser. The site's code does not upload it, and SizeTune keeps no copy of it.</p>
    </section>
  );
}
