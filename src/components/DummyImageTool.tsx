import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { formatDims, formatInt, formatSize } from './tool/format';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, errCls, fieldsetCls, focusRing, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import {
  COMMON_SIZES, DUMMY_LIMITS, ZIP_NAME, addSize, dummyName, exactProblem, hexColour, imageSet, layoutText, parseExact, parseSize, sameSize, sizeLabel,
  toExactSize, zipTotalError, type Format, type Ink, type Size, type Unit,
} from '../lib/dummy-image';
import { zipParts } from '../lib/zip';
import { canvasToBlob } from '../lib/canvas-blob';

/** Everything but the size, which is all that differs between the images of a set. */
interface Look { bg: string; fg: string; textOn: boolean; /** Empty for the size itself. */ text: string }
interface Job extends Look { format: Format; /** Exact file size in bytes, or null. */ bytes: number | null }
/** A failure with a message for the visitor. */
class MakeError extends Error {}

const PREVIEW_MAX = 1200;
const JPG_QUALITY = 0.92;
const FORMATS: Array<[Format, string]> = [['png', 'PNG'], ['jpg', 'JPG']];
const alertCls = 'rounded-lg border border-red-700 bg-red-50 p-3 text-red-950';
const fontOf = (px: number) => `600 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

function layoutFor(ctx: CanvasRenderingContext2D, size: Size, look: Look) {
  if (!look.textOn) return null;
  const inkAt = (px: number) => (line: string): Ink => {
    ctx.font = fontOf(px);
    ctx.textAlign = 'center';
    const m = ctx.measureText(line);
    return { width: Math.max(m.width, 2 * m.actualBoundingBoxLeft, 2 * m.actualBoundingBoxRight), ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent };
  };
  return layoutText(look.text || sizeLabel(size), size, inkAt, !look.text);
}

/** Draws the picture over the whole canvas, which may be a smaller copy (the preview). False when the text did not fit and was left out. */
function paint(ctx: CanvasRenderingContext2D, size: Size, look: Look): boolean {
  const { width, height } = ctx.canvas;
  const layout = layoutFor(ctx, size, look);
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, width, height);
  if (!layout) return !look.textOn;
  ctx.scale(width / size.w, height / size.h);
  ctx.font = fontOf(layout.px); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = look.fg;
  for (const l of layout.lines) ctx.fillText(l.text, size.w / 2, l.y);
  return true;
}

/** Some browsers return an empty or scrambled canvas instead of an error when it is too large or its content is protected. */
function wasPainted(ctx: CanvasRenderingContext2D, size: Size, bg: string): boolean {
  const px = ctx.getImageData(size.w - 1, size.h - 1, 1, 1).data;
  return px[3] === 255 && [1, 3, 5].every((at, i) => Math.abs(px[i] - parseInt(bg.slice(at, at + 2), 16)) <= 8);
}

async function encode(size: Size, job: Job): Promise<{ file: Uint8Array; textFits: boolean } | null> {
  const c = document.createElement('canvas');
  try {
    c.width = size.w; c.height = size.h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const textFits = paint(ctx, size, job);
    if (!wasPainted(ctx, size, job.bg)) return null;
    const blob = await canvasToBlob(c, job.format === 'png' ? 'image/png' : 'image/jpeg', job.format === 'jpg' ? JPG_QUALITY : undefined);
    return blob && blob.size > 0 ? { file: new Uint8Array(await blob.arrayBuffer()), textFits } : null;
  } catch { return null; } finally { c.width = 0; c.height = 0; }
}

/** One finished file, in parts. */
async function makeImage(size: Size, job: Job): Promise<{ parts: Uint8Array[]; textFits: boolean }> {
  const made = await encode(size, job);
  if (!made) throw new MakeError(`This browser could not make the ${sizeLabel(size)} image. Try a smaller width and height.`);
  if (job.bytes === null) return { parts: [made.file], textFits: made.textFits };
  const exact = toExactSize(made.file, job.format, job.bytes);
  if (!exact.ok) throw new MakeError(exactProblem(size, exact));
  return { parts: exact.parts, textFits: made.textFits };
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Makes placeholder pictures of any size, one or a set, optionally with an exact file size. Everything runs in the browser. */
export default function DummyImageTool() {
  const [main, setMain] = useState({ w: '300', h: '250' });
  const [next, setNext] = useState({ w: '', h: '' });
  const [extras, setExtras] = useState<Size[]>([]);
  const [bgText, setBgText] = useState('#cbd5e1');
  const [fgText, setFgText] = useState('#1e293b');
  const [textOn, setTextOn] = useState(true);
  const [text, setText] = useState('');
  const [format, setFormat] = useState<Format>('png');
  const [exactOn, setExactOn] = useState(false);
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<Unit>('MB');
  const [addError, setAddError] = useState<{ text: string; bad: { w: boolean; h: boolean } } | null>(null);
  /** How the last download ended, shown beside its button. */
  const [outcome, setOutcome] = useState<{ from: 'one' | 'set'; failed: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState({ text: '', turn: false });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const nextWidth = useRef<HTMLInputElement>(null);
  const focusAfterRemove = useRef<number | null>(null);
  const firstPreview = useRef(true);

  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Goes up with every change of a setting, so a running job can tell that its message is about earlier ones. */
  const settings = useRef(0);

  /** The same words twice in a row are read again, because the text differs by an invisible space. A waiting preview message must not replace newer news. */
  const say = (t: string) => { clearTimeout(previewTimer.current); setSaid((s) => ({ text: t, turn: !s.turn })); };

  const parsed = parseSize(main.w, main.h);
  const size = 'size' in parsed ? parsed.size : null;
  const sizeError = 'error' in parsed ? parsed : null;
  const bg = hexColour(bgText), fg = hexColour(fgText);
  const exact = exactOn ? parseExact(amount, unit) : null;
  const exactError = exact && 'error' in exact ? exact.error : null;
  const bytes = exact && 'bytes' in exact ? exact.bytes : null;
  const ownText = text.trim();
  const set = size ? imageSet(size, extras) : [];
  const zipError = bytes === null ? null : zipTotalError(set.length, set.length * bytes);
  const ready = !!size && !!bg && (!textOn || !!fg) && !exactError;
  const look = useMemo<Look | null>(() => (bg ? { bg, fg: fg ?? bg, textOn: textOn && !!fg, text: ownText } : null), [bg, fg, textOn, ownText]);
  const w = size?.w, h = size?.h;

  // A message about the last download says nothing about the new settings. A layout effect, because one that runs after the paint could
  // clear the message of a job that ended in between.
  useLayoutEffect(() => { settings.current++; setOutcome(null); }, [w, h, look, format, bytes, extras]);
  // Whether a size is already in the set, or the set is full, depends on the main size too. An error about the typed numbers stays.
  useLayoutEffect(() => { setAddError((e) => (e && (e.bad.w || e.bad.h) ? e : null)); }, [w, h]);

  const [textFits, setTextFits] = useState(true);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !w || !h || !look) return;
    const k = Math.min(1, PREVIEW_MAX / Math.max(w, h));
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext('2d');
    if (!ctx) { setOutcome({ from: 'one', failed: true, text: 'This browser cannot draw images on a canvas.' }); return; }
    setTextFits(paint(ctx, { w, h }, look));
  }, [w, h, look]);

  const noFit = !!look?.textOn && !textFits && !!size;
  useEffect(() => {
    if (!w || !h) return;
    if (firstPreview.current) { firstPreview.current = false; return; }
    previewTimer.current = setTimeout(() => say(`Preview changed to ${w} by ${h} pixels.${noFit ? ' The text did not fit and was left out.' : ''}`), 600); // after a pause, not on every key
    return () => clearTimeout(previewTimer.current);
  }, [w, h, noFit]);

  // In the same step as the list changes: a later effect could still be waiting from the size added before and see the old list.
  useLayoutEffect(() => {
    const at = focusAfterRemove.current;
    if (at === null) return;
    focusAfterRemove.current = null;
    const buttons = listRef.current?.querySelectorAll('button') ?? [];
    (buttons[Math.min(at, buttons.length - 1)] ?? nextWidth.current)?.focus();
  }, [extras]);

  const inSet = (others: Size[]) => { const count = size ? imageSet(size, others).length : others.length + 1; return `${count} ${count === 1 ? 'image' : 'images'} in the set.`; };
  const add = () => {
    const p = parseSize(next.w, next.h);
    const refuse = (text: string, bad = { w: false, h: false }) => { setAddError({ text, bad }); say(text); };
    if ('error' in p) { refuse(p.error, p.bad); return; }
    const r = addSize(size, extras, p.size);
    if ('error' in r) { refuse(r.error); return; }
    setExtras(r.extras);
    setNext({ w: '', h: '' });
    setAddError(null);
    const dropped = r.extras.length > extras.length ? '' : ` The second ${sizeLabel(size!)} was taken off the list to make room.`;
    say(`${sizeLabel(p.size)} added. ${inSet(r.extras)}${dropped}`);
  };
  const remove = (i: number) => {
    focusAfterRemove.current = i;
    const others = extras.filter((_, j) => j !== i);
    setExtras(others);
    setAddError(null);
    say(`${sizeLabel(extras[i])} removed. ${inSet(others)}`);
  };

  /** Runs one download with the settings of this moment; later changes on the page do not reach it. */
  const run = async (from: 'one' | 'set', button: HTMLButtonElement, make: (job: Job) => Promise<string>) => {
    if (busy || !ready || !look) return;
    const started = settings.current;
    const hadFocus = document.activeElement === button;
    setBusy(true); setOutcome(null);
    try {
      const done = await make({ ...look, format, bytes });
      setOutcome({ from, failed: false, text: done }); say(done);
    } catch (e) {
      const text = e instanceof MakeError ? e.message : 'This browser ran out of room for the file. Try a smaller width and height, or a smaller file size.';
      setOutcome({ from, failed: true, text: started === settings.current ? text : `With the settings from before your last change: ${text}` });
    } finally {
      setBusy(false);
      // Disabling a button drops the keyboard focus, so put it back unless the visitor has moved on.
      if (hadFocus) requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) button.focus(); });
    }
  };
  const downloadOne = (button: HTMLButtonElement) => run('one', button, async (job) => {
    const one = size!, name = dummyName(one, job.format);
    const { parts, textFits: fits } = await makeImage(one, job);
    const blob = new Blob(parts as BlobPart[], { type: job.format === 'png' ? 'image/png' : 'image/jpeg' });
    save(blob, name);
    return `Saved ${name}, ${formatSize(blob.size)}.${fits ? '' : ' The text did not fit and was left out.'}`;
  });
  const downloadSet = (button: HTMLButtonElement) => run('set', button, async (job) => {
    const files: Array<{ name: string; parts: Uint8Array[] }> = [];
    const bare: string[] = [];
    let total = 0;
    for (const s of set) { // one at a time, so only one canvas is in memory
      const { parts, textFits: fits } = await makeImage(s, job);
      if (!fits) bare.push(sizeLabel(s));
      total += parts.reduce((sum, p) => sum + p.length, 0);
      const over = zipTotalError(set.length, total);
      if (over) throw new MakeError(over);
      files.push({ name: dummyName(s, job.format), parts });
    }
    save(new Blob(zipParts(files) as BlobPart[], { type: 'application/zip' }), ZIP_NAME);
    return `Saved ${ZIP_NAME} with ${files.length} ${files.length === 1 ? 'image' : 'images'}${job.bytes === null ? '' : ` of ${formatSize(job.bytes)} each`}.${bare.length ? ` The text did not fit on ${bare.join(', ')} and was left out there.` : ''}`;
  });

  const message = outcome && (outcome.failed
    ? <div role="alert" data-testid="failure" className={alertCls}>{outcome.text}</div>
    : <p data-testid="saved" className="font-medium text-slate-900">{outcome.text}</p>);
  const besideSet = outcome?.from === 'set' && extras.length > 0;

  return (
    <section data-testid="tool" aria-label="Dummy image generator" className={`${panelCls} lg:p-8`}>
      <h2 className="sr-only">Make a dummy image</h2>
      <div role="status" aria-live="polite" data-testid="status" className="sr-only">{said.text}{said.turn ? '\u00a0' : ''}</div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-6">
          <fieldset className={fieldsetCls}>
            <legend className={legendCls}>Size</legend>
            <SizeFields id="main" value={main} onChange={setMain} bad={sizeError?.bad} labels={['Common sizes', 'Width (px)', 'Height (px)']} />
            {sizeError && <p id="main-error" role="alert" data-testid="size-error" className={errCls}>{sizeError.error}</p>}
          </fieldset>

          <fieldset className={fieldsetCls}>
            <legend className={legendCls}>Colour and text</legend>
            <Colour id="bg" label="Background colour" value={bgText} hex={bg} onChange={setBgText} />
            <label className="flex min-h-11 items-center gap-2 text-base text-slate-900">
              <input type="checkbox" data-testid="text-on" className={`size-5 accent-teal-700 ${focusRing}`} checked={textOn} onChange={(e) => setTextOn(e.currentTarget.checked)} />
              Write text on the image
            </label>
            {textOn && (
              <>
                <div>
                  <label htmlFor="dummy-text" className={labelCls}>Text</label>
                  <input id="dummy-text" data-testid="text" type="text" autoComplete="off" maxLength={DUMMY_LIMITS.maxText} className={inputCls} value={text} placeholder={size ? sizeLabel(size) : undefined} aria-describedby="dummy-text-hint" onInput={(e) => setText(e.currentTarget.value.slice(0, DUMMY_LIMITS.maxText))} />
                  <p id="dummy-text-hint" className={hintCls}>Leave it empty to show the size.</p>
                </div>
                <Colour id="fg" label="Text colour" value={fgText} hex={fg} onChange={setFgText} />
                {bg && bg === fg && <p data-testid="same-colour" role="status" className={hintCls}>The text has the same colour as the background, so it will not be visible.</p>}
              </>
            )}
          </fieldset>

          <fieldset className={fieldsetCls}>
            <legend className={legendCls}>File</legend>
            <div className="flex gap-2" role="group" aria-label="Format">
              {FORMATS.map(([f, label]) => <button key={f} type="button" data-testid={`format-${f}`} aria-pressed={format === f} className={format === f ? btnToggleOn : btnToggleOff} onClick={() => setFormat(f)}>{label}</button>)}
            </div>
            <label className="flex min-h-11 items-center gap-2 text-base text-slate-900">
              <input type="checkbox" data-testid="exact-on" className={`size-5 accent-teal-700 ${focusRing}`} checked={exactOn} onChange={(e) => setExactOn(e.currentTarget.checked)} />
              Make an exact file size
            </label>
            {exactOn && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="exact-amount" className={labelCls}>File size</label>
                    <input id="exact-amount" data-testid="exact-amount" type="text" inputMode="decimal" autoComplete="off" className={inputCls} value={amount} aria-invalid={exactError ? true : undefined} aria-describedby={exactError ? 'exact-error' : 'exact-bytes'} onInput={(e) => setAmount(e.currentTarget.value)} />
                  </div>
                  <div>
                    <label htmlFor="exact-unit" className={labelCls}>Unit</label>
                    <select id="exact-unit" data-testid="exact-unit" className={inputCls} value={unit} onChange={(e) => setUnit(e.currentTarget.value as Unit)}>
                      <option value="bytes">bytes</option>
                      <option value="KB">KB (1,024 bytes)</option>
                      <option value="MB">MB (1,024 KB)</option>
                    </select>
                  </div>
                </div>
                {exactError
                  ? <p id="exact-error" role="alert" data-testid="exact-error" className={errCls}>{exactError}</p>
                  : <p id="exact-bytes" data-testid="exact-bytes" className={hintCls}>Each file will be exactly {formatInt(bytes!)} {bytes === 1 ? 'byte' : 'bytes'}.</p>}
                <p data-testid="filler-note" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
                  The size is reached by adding filler data that does not change the picture. Use it for test files, not for photos you send to a real form.
                </p>
              </div>
            )}
          </fieldset>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="space-y-3">
            {size && look
              ? (
                <figure className="space-y-2">
                  <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <canvas ref={canvasRef} data-testid="preview" role="img" aria-label={`Preview, ${size.w} by ${size.h} pixels, ${!look.textOn || noFit ? 'without text' : `with the text ${ownText || sizeLabel(size)}`}`} className="block h-auto max-h-[60vh] w-auto max-w-full" />
                  </div>
                  <figcaption data-testid="caption" className="text-center text-sm text-slate-600">{formatDims(size.w, size.h)}, {format === 'png' ? 'PNG' : 'JPG'}</figcaption>
                </figure>
              )
              : <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-700">The preview appears here once the {size ? 'background colour' : 'size'} is right.</p>}
            {noFit && <p data-testid="no-fit" className="text-sm text-slate-700">The text did not fit, so this image is made without it. {ownText ? 'Use shorter text or a larger size.' : 'Use a larger size to show it.'}</p>}
            <button type="button" data-testid="download" className={`${btnPrimary} w-full sm:w-auto`} disabled={!ready || busy} onClick={(e) => void downloadOne(e.currentTarget)}>Download {size ? sizeLabel(size) : ''} {format === 'png' ? 'PNG' : 'JPG'}</button>
            {!besideSet && message}
          </div>

          <fieldset className={`${fieldsetCls} border-t border-slate-200 pt-6`}>
            <legend className="sr-only">More sizes</legend>
            <h3 aria-hidden="true" className="text-base font-semibold text-slate-950">Need more sizes?</h3>
            <p className={hintCls}>Add up to {DUMMY_LIMITS.maxImages - 1} more and save the whole set as one ZIP. Colours, text, format and file size are the same for every image.</p>
            <SizeFields id="next" value={next} onChange={(v) => { setNext(v); setAddError(null); }} bad={addError?.bad} described={!!addError} widthRef={nextWidth} onEnter={add} labels={['Common sizes to add', 'Width to add (px)', 'Height to add (px)']} />
            {addError && <p id="next-error" data-testid="add-error" className={errCls}>{addError.text}</p>}
            <button type="button" data-testid="add" className={btnSecondary} onClick={add}>Add this size</button>
            {extras.length > 0 && (
              <div className="space-y-3">
                <ul ref={listRef} data-testid="set" aria-label="Sizes in the set" className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {size && <li className="flex min-h-14 items-center px-4 py-1.5 text-slate-900">{sizeLabel(size)}<span className="ml-2 text-sm text-slate-600">the image above</span></li>}
                  {extras.map((s, i) => (
                    <li key={sizeLabel(s)} className="flex min-h-14 items-center justify-between gap-3 px-4 py-1.5 text-slate-900">
                      <span>{sizeLabel(s)}{size && sameSize(s, size) && <span className="ml-2 text-sm text-slate-600">same as above, saved once</span>}</span>
                      <button type="button" className={btnSecondary} aria-label={`Remove ${sizeLabel(s)}`} onClick={() => remove(i)}>Remove</button>
                    </li>
                  ))}
                </ul>
                {zipError && <p role="alert" data-testid="zip-error" className={errCls}>{zipError}</p>}
                <button type="button" data-testid="download-zip" className={`${btnPrimary} w-full sm:w-auto`} disabled={!ready || !!zipError || busy} onClick={(e) => void downloadSet(e.currentTarget)}>Download {set.length > 1 ? `all ${set.length} images` : 'the set'} (ZIP)</button>
                {besideSet && message}
              </div>
            )}
          </fieldset>
        </div>
      </div>
      <p className="mt-6 text-sm text-slate-700">The images are made in your browser. Nothing you type is sent anywhere.</p>
    </section>
  );
}

type Pair = { w: string; h: string };
/** A list of common sizes with the two fields it fills in. */
function SizeFields({ id, value, onChange, bad, described = !!bad, labels, widthRef, onEnter }: {
  id: string; value: Pair; onChange: (v: Pair) => void; bad?: { w: boolean; h: boolean }; described?: boolean; labels: [string, string, string];
  widthRef?: RefObject<HTMLInputElement | null>; onEnter?: () => void;
}) {
  const field = (key: 'w' | 'h', label: string) => (
    <div>
      <label htmlFor={`${id}-${key}`} className={labelCls}>{label}</label>
      <input
        id={`${id}-${key}`} data-testid={`${id}-${key}`} ref={key === 'w' ? widthRef : undefined} type="text" inputMode="numeric" autoComplete="off" className={inputCls} value={value[key]}
        aria-invalid={bad?.[key] ? true : undefined} aria-describedby={described ? `${id}-error` : undefined}
        onInput={(e) => onChange({ ...value, [key]: e.currentTarget.value })}
        onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } }}
      />
    </div>
  );
  const picked = COMMON_SIZES.find((s) => String(s.w) === value.w.trim() && String(s.h) === value.h.trim());
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${id}-common`} className={labelCls}>{labels[0]}</label>
        <select id={`${id}-common`} data-testid={`${id}-common`} className={inputCls} value={picked ? sizeLabel(picked) : ''} onChange={(e) => { const s = COMMON_SIZES.find((c) => sizeLabel(c) === e.currentTarget.value); if (s) onChange({ w: String(s.w), h: String(s.h) }); }}>
          <option value="" disabled>Choose a size, or type one</option>
          {COMMON_SIZES.map((s) => <option key={sizeLabel(s)} value={sizeLabel(s)}>{sizeLabel(s)} ({s.use})</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">{field('w', labels[1])}{field('h', labels[2])}</div>
    </div>
  );
}

function Colour({ id, label, value, hex, onChange }: { id: string; label: string; value: string; hex: string | null; onChange: (v: string) => void }) {
  const last = useRef('#000000');
  if (hex) last.current = hex;
  return (
    <div>
      <label htmlFor={`${id}-hex`} className={labelCls}>{label}</label>
      <div className="flex items-center gap-3">
        <input type="color" data-testid={`${id}-colour`} aria-label={`${label}, picker`} value={last.current} className={`h-11 w-16 flex-none cursor-pointer rounded-lg border border-slate-500 bg-white p-1 ${focusRing}`} onInput={(e) => onChange(e.currentTarget.value)} />
        <input id={`${id}-hex`} data-testid={`${id}-hex`} type="text" autoComplete="off" spellcheck={false} className={`${inputCls} max-w-36`} value={value} aria-invalid={hex ? undefined : true} aria-describedby={hex ? undefined : `${id}-error`} onInput={(e) => onChange(e.currentTarget.value)} />
      </div>
      {!hex && <p id={`${id}-error`} role="alert" data-testid={`${id}-error`} className={errCls}>Type a hex colour, for example #336699.</p>}
    </div>
  );
}
