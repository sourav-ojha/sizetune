import { useEffect, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import ImageTool from './ImageTool';
import { EngineError, getLimits, inspectSize, MAX_CANVAS_PIXELS } from './tool/engine';
import { formatCap, formatDims } from './tool/format';
import { SNIFF_BYTES, sniffImage } from './tool/sniff';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { fitFont } from '../lib/caption';
import { LOGO_SIZE_RANGE_PCT, logoBox, type LogoPosition } from '../lib/effects';
import { EDGE_MARGIN_PCT, MAX_TEXT_LENGTH, OPACITY_RANGE_PCT, TEXT_POSITIONS, TEXT_SIZE_RANGE_PCT, WATERMARK_ANGLE_DEG, alphaOf, fontPx, textBox, tileCenters, type TextPosition } from '../lib/watermark';
import { canvasToBlob } from '../lib/canvas-blob';

class PickError extends Error {}
interface Pic { bitmap: ImageBitmap; name: string }
type Mode = 'watermark' | 'text' | 'logo';
type Slot = 'photo' | 'logo';
type Format = 'jpg' | 'png';

const FONT = 'system-ui, "Segoe UI", Arial, sans-serif';
const COLORS = [['#ffffff', 'White'], ['#111827', 'Black'], ['#6b7280', 'Grey'], ['#b91c1c', 'Red'], ['#fde047', 'Yellow']] as const;
const LOGO_POSITIONS: ReadonlyArray<readonly [LogoPosition, string]> = [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['center', 'Centre']];
const MODES: ReadonlyArray<readonly [Mode, string, string]> = [
  ['watermark', 'Text watermark', 'Type your name or a word and repeat it across the photo in diagonal tiles, or place it once in the middle. Lower the opacity so the picture stays clear.'],
  ['text', 'Add text', 'Type a caption, pick one of nine spots, and add an outline or a shadow so it stays readable on a busy photo.'],
  ['logo', 'Add a logo', 'Choose a second picture, such as your logo, and place it in a corner or the middle at the size and opacity you want.'],
];
const modeNames: Record<Mode, string> = { watermark: 'watermarked', text: 'text', logo: 'logo' };
const contrast = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111827' : '#ffffff'; };

/** Puts a text watermark, a line of text or a logo on a photo, then saves a JPG or PNG or sends it to the KB resizer on this page. Everything runs in the browser. */
export default function WatermarkTool() {
  const photoInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const serial = useRef({ photo: 0, logo: 0 });
  const resizeRef = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<Pic | null>(null);
  const [logo, setLogo] = useState<Pic | null>(null);
  const [errors, setErrors] = useState<Record<Slot, string | null>>({ photo: null, logo: null });
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [mode, setMode] = useState<Mode>('watermark');
  const [wmText, setWmText] = useState('');
  const [wmPlace, setWmPlace] = useState<'tiled' | 'single'>('tiled');
  const [wmOpacity, setWmOpacity] = useState('40');
  const [wmSize, setWmSize] = useState('6');
  const [wmColor, setWmColor] = useState('#ffffff');
  const [txText, setTxText] = useState('');
  const [txPos, setTxPos] = useState<TextPosition>('bc');
  const [txSize, setTxSize] = useState('8');
  const [txColor, setTxColor] = useState('#ffffff');
  const [txEffect, setTxEffect] = useState<'outline' | 'shadow' | 'none'>('outline');
  const [lgPos, setLgPos] = useState<LogoPosition>('br');
  const [lgSize, setLgSize] = useState('20');
  const [lgOpacity, setLgOpacity] = useState('100');
  const [format, setFormat] = useState<Format>('jpg');
  const [quality, setQuality] = useState('92');
  const [info, setInfo] = useState<{ w: number; h: number; logo: string }>({ w: 0, h: 0, logo: 'none' });
  const [resize, setResize] = useState<{ file: File; key: number } | null>(null);
  const cap = getLimits().maxFileBytes;

  const pick = async (slot: Slot, file: File, extra = 0) => {
    const mine = ++serial.current[slot];
    setErrors((e) => ({ ...e, [slot]: null }));
    try {
      if (file.size > cap) throw new PickError(`This file is larger than ${formatCap(cap)}. Choose a smaller picture.`);
      const kind = sniffImage(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer())).kind;
      if (!kind) throw new PickError('This is not a JPEG, PNG or WebP image. Choose one of those formats.');
      const size = await inspectSize(file);
      if (size.width * size.height > MAX_CANVAS_PIXELS) throw new PickError(`This picture has ${formatDims(size.width, size.height)}, more than the ${MAX_CANVAS_PIXELS / 1_000_000} megapixels this page can handle on every device. Shrink it on the home page first.`);
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); // the browser applies the EXIF turn, so the edit goes on the upright side
      if (mine !== serial.current[slot]) { bitmap.close(); return; }
      const pic = { bitmap, name: file.name };
      if (slot === 'photo') setPhoto((old) => { old?.bitmap.close(); return pic; });
      else setLogo((old) => { old?.bitmap.close(); return pic; });
      setResize(null);
      setNotice(null);
      setStatus(`${slot === 'photo' ? 'Photo' : 'Logo'} ready, ${formatDims(bitmap.width, bitmap.height)}.${extra > 0 ? ' Only the first file was used.' : ''}`);
    } catch (e) {
      if (mine !== serial.current[slot]) return;
      setErrors((x) => ({ ...x, [slot]: e instanceof EngineError || e instanceof PickError ? e.message : 'This picture could not be read. It may be damaged, or too large for this device. Try a smaller picture.' }));
    }
  };
  useEffect(() => {
    for (const [slot, ref] of [['photo', photoInput], ['logo', logoInput]] as const) {
      const el = ref.current, f = el?.files?.[0];
      if (el && f) { void pick(slot, f); el.value = ''; } // a file chosen before the island hydrated would otherwise be invisible
    }
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  useEffect(() => () => { serial.current.photo++; serial.current.logo++; }, []);

  const text = (mode === 'watermark' ? wmText : txText).trim();
  const ready = mode === 'logo' ? !!logo : text !== '';

  // Draw the photo and the edit. Runs on every change, so the preview is always live. Transparency is kept here; a JPG is flattened on export.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !photo) return;
    const { bitmap } = photo;
    const W = bitmap.width, H = bitmap.height;
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) { setNotice('This browser cannot draw images on a canvas.'); return; }
    ctx.drawImage(bitmap, 0, 0);
    let logoInfo = 'none';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (mode === 'watermark' && text) {
      const want = fontPx(H, Number(wmSize));
      const measure = (p: number) => { ctx.font = `700 ${p}px ${FONT}`; return ctx.measureText(text).width; };
      const px = fitFont(measure, W * 0.9, want, 6);
      const w = measure(px);
      const centers = wmPlace === 'tiled' ? tileCenters({ canvas: { w: W, h: H }, tile: { w, h: px * 1.2 }, angleDeg: WATERMARK_ANGLE_DEG }) : [{ x: W / 2, y: H / 2 }];
      ctx.globalAlpha = alphaOf(Number(wmOpacity));
      ctx.fillStyle = wmColor;
      ctx.textAlign = 'center';
      for (const t of centers) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate((WATERMARK_ANGLE_DEG * Math.PI) / 180);
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'text' && text) {
      const margin = Math.round((Math.min(W, H) * EDGE_MARGIN_PCT) / 100);
      const want = fontPx(H, Number(txSize));
      const measure = (p: number) => { ctx.font = `700 ${p}px ${FONT}`; return ctx.measureText(text).width; };
      const padOf = (p: number) => (txEffect === 'none' ? 0 : Math.ceil(p / 6));
      let px = fitFont(measure, W - margin * 2 - padOf(want) * 2, want, 6);
      px = fitFont(measure, W - margin * 2 - padOf(px) * 2, px, 6); // the padding depends on the size, so fit once more
      const pad = padOf(px);
      const box = textBox({ canvas: { w: W, h: H }, text: { w: Math.ceil(measure(px)) + pad * 2, h: Math.ceil(px * 1.25) + pad * 2 }, position: txPos, marginPct: EDGE_MARGIN_PCT });
      ctx.font = `700 ${px}px ${FONT}`;
      ctx.textAlign = 'left';
      const x = box.x + pad, y = box.y + box.h / 2;
      if (txEffect === 'outline') { ctx.lineWidth = Math.max(2, px / 6); ctx.strokeStyle = contrast(txColor); ctx.strokeText(text, x, y); }
      if (txEffect === 'shadow') { ctx.shadowColor = contrast(txColor) === '#ffffff' ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)'; ctx.shadowBlur = px / 8; ctx.shadowOffsetX = px / 16; ctx.shadowOffsetY = px / 16; }
      ctx.fillStyle = txColor;
      ctx.fillText(text, x, y);
      ctx.shadowColor = 'transparent';
    } else if (mode === 'logo' && logo) {
      const lb = logoBox({ canvas: { w: W, h: H }, logo: { w: logo.bitmap.width, h: logo.bitmap.height }, position: lgPos, sizePct: Number(lgSize), marginPct: EDGE_MARGIN_PCT });
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = alphaOf(Number(lgOpacity));
      ctx.drawImage(logo.bitmap, lb.x, lb.y, lb.w, lb.h);
      ctx.globalAlpha = 1;
      logoInfo = JSON.stringify(lb);
    }
    setInfo({ w: W, h: H, logo: logoInfo });
  }, [photo, logo, mode, text, wmPlace, wmOpacity, wmSize, wmColor, txPos, txSize, txColor, txEffect, lgPos, lgSize, lgOpacity]);

  /** The picture as a file. A JPG has no transparency, so it is drawn on white first; a PNG keeps it. */
  const toBlob = (kind: Format) => new Promise<Blob | null>((resolve) => {
    const c = canvasRef.current;
    if (!c) { resolve(null); return; }
    try {
      if (kind === 'png') { resolve(canvasToBlob(c, 'image/png')); return; }
      const flat = document.createElement('canvas');
      flat.width = c.width; flat.height = c.height;
      const fx = flat.getContext('2d');
      if (!fx) { resolve(null); return; }
      fx.fillStyle = '#ffffff';
      fx.fillRect(0, 0, flat.width, flat.height);
      fx.drawImage(c, 0, 0);
      const q = Math.min(100, Math.max(50, Number(kind === 'jpg' ? quality : 92) || 92)) / 100;
      resolve(canvasToBlob(flat, 'image/jpeg', q));
    } catch { resolve(null); }
  });
  const download = async () => {
    const blob = await toBlob(format);
    if (!blob) { setNotice('This browser could not save the picture. Try a smaller photo.'); return; }
    setNotice(null);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${(photo?.name ?? 'photo').replace(/\.[^.]+$/, '') || 'photo'}-${modeNames[mode]}.${format}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const toResizer = async () => {
    const blob = await toBlob('jpg');
    if (!blob) { setNotice('This browser could not prepare the picture. Try a smaller photo.'); return; }
    setNotice(null);
    setResize((r) => ({ file: new File([blob], `photo-${modeNames[mode]}.jpg`, { type: 'image/jpeg' }), key: (r?.key ?? 0) + 1 }));
    setStatus('Your edited photo is loaded in the resizer below.');
  };
  useEffect(() => { if (resize) resizeRef.current?.scrollIntoView({ block: 'start' }); }, [resize?.key]);

  const sel = (id: string, label: string, v: string, set: (s: string) => void, opts: ReadonlyArray<readonly [string, string]>) => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <select id={id} data-testid={id} className={inputCls} value={v} onChange={(e) => set((e.target as HTMLSelectElement).value)}>
        {opts.map(([value, l]) => <option key={value} value={value}>{l}</option>)}
      </select>
    </div>
  );
  const slider = (id: string, label: string, v: string, set: (s: string) => void, range: readonly [number, number]) => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}: {v}</label>
      <input id={id} data-testid={id} type="range" min={range[0]} max={range[1]} step={1} className="mt-1 w-full accent-teal-700" value={v} onInput={(e) => set((e.target as HTMLInputElement).value)} />
    </div>
  );
  const textField = (id: string, label: string, v: string, set: (s: string) => void) => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <input id={id} data-testid={id} type="text" maxLength={MAX_TEXT_LENGTH} autoComplete="off" className={inputCls} value={v} onInput={(e) => set((e.target as HTMLInputElement).value)} />
    </div>
  );
  const slot = (s: Slot, label: string, inputRef: typeof photoInput, pic: Pic | null) => (
    <div data-testid={`slot-${s}`} className="space-y-2">
      <h3 className="text-base font-semibold text-slate-950">{label}</h3>
      <Dropzone inputRef={inputRef} hasFile={!!pic} capText={cap ? `Up to ${formatCap(cap)}.` : null} onPick={(f, extra) => { void pick(s, f, extra); }} />
      {errors[s] && <div role="alert" data-testid={`${s}-error`} className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{errors[s]}</div>}
    </div>
  );
  const guide = MODES.find(([m]) => m === mode)![2];

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Photo watermark and text tool" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Add a watermark, text or a logo to your photo</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-5">
          {slot('photo', 'Your photo', photoInput, photo)}
          {notice && <div role="alert" data-testid="notice" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{notice}</div>}
          <fieldset className={fieldsetCls}>
            <legend className={legendCls}>What to add</legend>
            <div className="flex flex-wrap gap-2">
              {MODES.map(([m, label]) => <button key={m} type="button" data-testid={`mode-${m}`} aria-pressed={mode === m} className={mode === m ? btnToggleOn : btnToggleOff} onClick={() => { setMode(m); setResize(null); }}>{label}</button>)}
            </div>
            <p className={hintCls} data-testid="mode-guide">{guide}</p>
          </fieldset>
          {mode === 'logo' && slot('logo', 'Your logo', logoInput, logo)}
          {photo && (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
              <div className="order-2 space-y-4 lg:order-1">
                <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <canvas ref={canvasRef} data-testid="wm-preview" data-logo-box={info.logo} role="img" aria-label={`Preview of your photo, ${formatDims(photo.bitmap.width, photo.bitmap.height)}`} className="block h-auto max-h-[70vh] w-auto max-w-full" />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" data-testid="download" className={btnPrimary} disabled={!ready} onClick={() => void download()}>Download {format === 'png' ? 'PNG' : 'JPG'}</button>
                  <button type="button" data-testid="to-resizer" className={btnSecondary} disabled={!ready} onClick={() => void toResizer()}>Resize to KB</button>
                </div>
                {!ready && <p className={hintCls} data-testid="empty-hint">{mode === 'logo' ? 'Choose a logo above to enable the download.' : 'Type some text to enable the download.'}</p>}
              </div>
              <div className="order-1 space-y-4 lg:order-2">
                {mode === 'watermark' && (
                  <>
                    {textField('wm-text', 'Watermark text', wmText, setWmText)}
                    {sel('wm-place', 'Placement', wmPlace, (v) => setWmPlace(v as 'tiled' | 'single'), [['tiled', 'Repeated diagonal tiles'], ['single', 'Once, in the middle']])}
                    {slider('wm-opacity', 'Opacity (%)', wmOpacity, setWmOpacity, OPACITY_RANGE_PCT)}
                    {slider('wm-size', 'Text size (% of photo height)', wmSize, setWmSize, TEXT_SIZE_RANGE_PCT)}
                    {sel('wm-color', 'Colour', wmColor, setWmColor, COLORS)}
                  </>
                )}
                {mode === 'text' && (
                  <>
                    {textField('tx-text', 'Text', txText, setTxText)}
                    {sel('tx-pos', 'Position', txPos, (v) => setTxPos(v as TextPosition), TEXT_POSITIONS)}
                    {slider('tx-size', 'Text size (% of photo height)', txSize, setTxSize, TEXT_SIZE_RANGE_PCT)}
                    {sel('tx-color', 'Colour', txColor, setTxColor, COLORS)}
                    {sel('tx-effect', 'Legibility', txEffect, (v) => setTxEffect(v as 'outline' | 'shadow' | 'none'), [['outline', 'Outline'], ['shadow', 'Shadow'], ['none', 'None']])}
                  </>
                )}
                {mode === 'logo' && (
                  <>
                    {sel('lg-pos', 'Logo position', lgPos, (v) => setLgPos(v as LogoPosition), LOGO_POSITIONS)}
                    {slider('lg-size', 'Logo width (% of the photo)', lgSize, setLgSize, LOGO_SIZE_RANGE_PCT)}
                    {slider('lg-opacity', 'Logo opacity (%)', lgOpacity, setLgOpacity, OPACITY_RANGE_PCT)}
                    {logo && <button type="button" data-testid="remove-logo" className={btnSecondary} onClick={() => { setLogo((old) => { old?.bitmap.close(); return null; }); setResize(null); }}>Remove the logo</button>}
                  </>
                )}
                {sel('format', 'Save as', format, (v) => setFormat(v as Format), [['jpg', 'JPG'], ['png', 'PNG']])}
                {format === 'jpg' && slider('quality', 'JPG quality', quality, setQuality, [50, 100])}
                <p className={hintCls}>The picture keeps its size. A JPG fills transparent parts with white; a PNG keeps them.</p>
              </div>
            </div>
          )}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune edits your pictures in your browser. The site's code does not upload them, and SizeTune keeps no copy.</p>
      </section>

      {resize && (
        <div ref={resizeRef} data-testid="resize-area" className="space-y-4" aria-labelledby="resize-h">
          <h2 id="resize-h" className="text-2xl font-semibold text-slate-950">Resize to a size in KB</h2>
          <p className={hintCls}>Your edited photo is already loaded. Choose a limit and download the result.</p>
          <ImageTool key={resize.key} initialFile={resize.file} label="Resize the edited photo" />
        </div>
      )}
    </div>
  );
}
