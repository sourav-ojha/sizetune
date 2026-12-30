import { useEffect, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { EngineError, getLimits, inspectSize, MAX_CANVAS_PIXELS } from './tool/engine';
import { formatCap, formatDims } from './tool/format';
import { SNIFF_BYTES, sniffImage } from './tool/sniff';
import { btnPrimary, btnToggleOff, btnToggleOn, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { DEFAULT_SIZE_PCT, SIZE_RANGE, blockTops, exportSize, fitText, fontPx } from '../lib/meme';
import { canvasToBlob } from '../lib/canvas-blob';

const FILLS = [['#ffffff', 'White'], ['#facc15', 'Yellow'], ['#ef4444', 'Red'], ['#111827', 'Black']] as const;
const OUTLINES = [['#000000', 'Black'], ['#ffffff', 'White'], ['#1e3a8a', 'Navy']] as const;
const FONT = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';

class PickError extends Error {}
interface Loaded { bitmap: ImageBitmap; name: string; gif: boolean }

const isGif = (b: Uint8Array) => b.length >= 6 && String.fromCharCode(...b.slice(0, 4)) === 'GIF8';

/** Puts a top and a bottom line of meme text on a picture, drawn in the browser, then saves a JPG or PNG. */
export default function MemeTool() {
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const serial = useRef(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [top, setTop] = useState('');
  const [bottom, setBottom] = useState('');
  const [sizePct, setSizePct] = useState(String(DEFAULT_SIZE_PCT));
  const [fill, setFill] = useState<string>('#ffffff');
  const [outline, setOutline] = useState<string>('#000000');
  const [format, setFormat] = useState<'jpg' | 'png'>('jpg');
  const [notes, setNotes] = useState<string[]>([]);
  const cap = getLimits().maxFileBytes;

  const pick = async (file: File, extra = 0) => {
    const mine = ++serial.current;
    setError(null);
    try {
      if (file.size > cap) throw new PickError(`This file is larger than ${formatCap(cap)}. Choose a smaller picture.`);
      const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
      const gif = isGif(head);
      if (!gif && !sniffImage(head).kind) throw new PickError('That file is not an image.');
      if (!gif) await inspectSize(file);
      let bitmap: ImageBitmap;
      try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new PickError('Could not open that image. Try a JPG or PNG.'); }
      if (mine !== serial.current) { bitmap.close(); return; }
      setLoaded((old) => { old?.bitmap.close(); return { bitmap, name: file.name, gif }; });
      setStatus(`Picture ready, ${formatDims(bitmap.width, bitmap.height)}.${extra > 0 ? ' Only the first file was used.' : ''}`);
    } catch (e) {
      if (mine !== serial.current) return;
      setError(e instanceof EngineError || e instanceof PickError ? e.message : 'Could not open that image. Try a JPG or PNG.');
    }
  };
  useEffect(() => {
    const el = inputRef.current;
    const f = el?.files?.[0];
    if (el && f) { void pick(f); el.value = ''; } // a file chosen before the island hydrated would otherwise be invisible
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  useEffect(() => () => { serial.current++; }, []);

  // Draw the picture and both texts. Runs on every change, so the preview is always live.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !loaded) return;
    const { bitmap } = loaded;
    const out = exportSize(bitmap.width, bitmap.height, MAX_CANVAS_PIXELS);
    c.width = out.w; c.height = out.h;
    const ctx = c.getContext('2d');
    if (!ctx) { setError('This browser cannot draw images on a canvas.'); return; }
    setError((e) => (e === 'This browser cannot draw images on a canvas.' ? null : e));
    ctx.drawImage(bitmap, 0, 0, out.w, out.h);
    const want = fontPx(out.h, Number(sizePct));
    const margin = Math.round(out.h * 0.03);
    const maxW = out.w - margin * 2;
    const maxH = Math.floor(out.h / 2) - margin * 2;
    const next: string[] = [];
    if (out.scaled) next.push(`The picture was over the size this page can handle, so it is saved smaller, at ${formatDims(out.w, out.h)}.`);
    if (loaded.gif) next.push('This is an animated picture format, so only its first frame is used.');
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    let clipped = false;
    for (const [place, raw] of [['top', top], ['bottom', bottom]] as const) {
      const text = raw.trim().toUpperCase();
      const fit = fitText(text, maxW, maxH, want, (px) => { ctx.font = `900 ${px}px ${FONT}`; return (t) => ctx.measureText(t).width; });
      if (fit.clipped) clipped = true;
      ctx.font = `900 ${fit.px}px ${FONT}`;
      ctx.lineWidth = Math.max(2, fit.px / 7);
      blockTops(place, fit.lines.length, fit.px, out.h, margin).forEach((y, i) => {
        ctx.strokeStyle = outline; ctx.strokeText(fit.lines[i], out.w / 2, y);
        ctx.fillStyle = fill; ctx.fillText(fit.lines[i], out.w / 2, y);
      });
    }
    if (clipped) next.push('Some of the text does not fit even at the smallest size, so it is cut off. Shorten it.');
    setNotes((old) => (old.join('|') === next.join('|') ? old : next));
  }, [loaded, top, bottom, sizePct, fill, outline]);

  const download = () => {
    const c = canvasRef.current;
    if (!c) return;
    const png = format === 'png';
    void canvasToBlob(c, png ? 'image/png' : 'image/jpeg', 0.92).then((blob) => {
      if (!blob) { setError('Could not make the file. Try a smaller picture.'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${(loaded?.name ?? 'meme').replace(/\.[^.]+$/, '') || 'meme'}-meme.${png ? 'png' : 'jpg'}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });
  };

  const sel = (id: string, label: string, v: string, set: (s: string) => void, opts: ReadonlyArray<readonly [string, string]>) => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <select id={id} data-testid={id} className={inputCls} value={v} onChange={(e) => set((e.target as HTMLSelectElement).value)}>
        {opts.map(([value, l]) => <option key={value} value={value}>{l}</option>)}
      </select>
    </div>
  );
  const spoken = [top, bottom].map((t) => t.trim().toUpperCase()).filter(Boolean);
  const alt = spoken.length ? `Your picture with the caption: ${spoken.join(' / ')}` : 'Your picture, with no text yet';

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Meme maker" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Add top and bottom text to your picture</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-5">
          <Dropzone inputRef={inputRef} hasFile={!!loaded} capText={cap ? `Up to ${formatCap(cap)}.` : null} accept="image/jpeg,image/png,image/webp,image/gif" supportedText="Supported: JPEG, PNG, WebP and GIF (first frame)." onPick={(f, extra) => { void pick(f, extra); }} />
          {error && <div role="alert" data-testid="error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          {loaded && (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
              <div className="order-2 space-y-4 lg:order-1">
                <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <canvas ref={canvasRef} data-testid="meme-preview" role="img" aria-label={alt} className="block h-auto max-h-[70vh] w-auto max-w-full" />
                </div>
                {notes.map((n) => <p key={n} data-testid="meme-note" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">{n}</p>)}
                <button type="button" data-testid="download" className={btnPrimary} onClick={download}>Download {format === 'png' ? 'PNG' : 'JPG'}</button>
                <p className={hintCls}>Nothing was uploaded. The picture and the words stay on this device.</p>
              </div>
              <div className="order-1 space-y-4 lg:order-2">
                <div>
                  <label htmlFor="meme-top" className={labelCls}>Top text</label>
                  <input id="meme-top" data-testid="meme-top" type="text" maxLength={200} autoComplete="off" className={inputCls} value={top} onInput={(e) => setTop((e.target as HTMLInputElement).value)} />
                </div>
                <div>
                  <label htmlFor="meme-bottom" className={labelCls}>Bottom text</label>
                  <input id="meme-bottom" data-testid="meme-bottom" type="text" maxLength={200} autoComplete="off" className={inputCls} value={bottom} onInput={(e) => setBottom((e.target as HTMLInputElement).value)} />
                </div>
                <div>
                  <label htmlFor="meme-size" className={labelCls}>Text size: {sizePct}% of the picture height</label>
                  <input id="meme-size" data-testid="meme-size" type="range" min={SIZE_RANGE[0]} max={SIZE_RANGE[1]} step={1} className="block min-h-11 w-full accent-teal-700" value={sizePct} onInput={(e) => setSizePct((e.target as HTMLInputElement).value)} />
                  <p className={hintCls}>Long text shrinks to fit the picture.</p>
                </div>
                {sel('meme-fill', 'Text colour', fill, setFill, FILLS)}
                {sel('meme-outline', 'Outline colour', outline, setOutline, OUTLINES)}
                <fieldset className={fieldsetCls}>
                  <legend className={legendCls}>File type</legend>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" data-testid="format-jpg" aria-pressed={format === 'jpg'} className={format === 'jpg' ? btnToggleOn : btnToggleOff} onClick={() => setFormat('jpg')}>JPG</button>
                    <button type="button" data-testid="format-png" aria-pressed={format === 'png'} className={format === 'png' ? btnToggleOn : btnToggleOff} onClick={() => setFormat('png')}>PNG</button>
                  </div>
                </fieldset>
              </div>
            </div>
          )}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune draws the text in your browser. The site's code does not upload your picture, and SizeTune keeps no copy of it.</p>
      </section>
    </div>
  );
}
