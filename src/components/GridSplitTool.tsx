import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import Dropzone from './tool/Dropzone';
import { EngineError, getLimits, inspectSize, MAX_CANVAS_PIXELS } from './tool/engine';
import { formatCap, formatDims } from './tool/format';
import { SNIFF_BYTES, sniffImage } from './tool/sniff';
import { btnPrimary, btnSecondary, btnToggleOff, btnToggleOn, fieldsetCls, hintCls, inputCls, labelCls, legendCls, panelCls } from './tool/ui';
import { GRID_COLS, GRID_ROWS, MIN_TILE_PX, gridLayout, tileName, type Fit, type Format, type Tile } from '../lib/grid-split';
import { makeZip, uniqueNames } from '../lib/zip';
import { canvasToBlob } from '../lib/canvas-blob';

class PickError extends Error {}
const PREVIEW_MAX_W = 1200;
const JPG_QUALITY = 0.92;
const ZIP_NAME = 'instagram-grid.zip';

/** Splits one picture into 3, 6 or 9 square tiles for an Instagram grid and saves them as one ZIP. Everything runs in the browser. */
export default function GridSplitTool() {
  const input = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const serial = useRef(0);
  const [pic, setPic] = useState<{ bitmap: ImageBitmap; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<number>(3);
  const [fit, setFit] = useState<Fit>('crop');
  const [format, setFormat] = useState<Format>('jpg');
  const [busy, setBusy] = useState(false);
  const cap = getLimits().maxFileBytes;

  const pick = async (file: File, extra = 0) => {
    const mine = ++serial.current;
    setError(null);
    try {
      if (file.size > cap) throw new PickError(`This file is larger than ${formatCap(cap)}. Choose a smaller picture.`);
      const kind = sniffImage(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer())).kind;
      if (!kind) throw new PickError('This is not a JPEG, PNG or WebP image. Choose one of those formats.');
      const size = await inspectSize(file);
      if (size.width * size.height > MAX_CANVAS_PIXELS) throw new PickError(`This picture has ${formatDims(size.width, size.height)}, more than the ${MAX_CANVAS_PIXELS / 1_000_000} megapixels this page can handle on every device. Shrink it on the home page first.`);
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); // the browser applies the EXIF turn, so the grid follows the upright picture
      if (mine !== serial.current) { bitmap.close(); return; }
      setPic((old) => { old?.bitmap.close(); return { bitmap, name: file.name }; });
      setNotice(null);
      setStatus(`Picture ready, ${formatDims(bitmap.width, bitmap.height)}.${extra > 0 ? ' Only the first file was used.' : ''}`);
    } catch (e) {
      if (mine !== serial.current) return;
      setError(e instanceof EngineError || e instanceof PickError ? e.message : 'This picture could not be read. It may be damaged, or too large for this device. Try a smaller picture.');
    }
  };
  useEffect(() => {
    const el = input.current, f = el?.files?.[0];
    if (el && f) { void pick(f); el.value = ''; } // a file chosen before the island hydrated would otherwise be invisible
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  useEffect(() => () => { serial.current++; }, []);

  const layout = useMemo(() => (pic ? gridLayout({ width: pic.bitmap.width, height: pic.bitmap.height, rows, fit }) : null), [pic, rows, fit]);
  const tooSmall = !!layout && layout.minSide < MIN_TILE_PX;
  const minSize = `${MIN_TILE_PX * GRID_COLS} px wide and ${MIN_TILE_PX * rows} px tall`;

  // The preview is the picture (and any padding) at screen size, with the tile lines and posting numbers drawn on top. Tiles are not cut here.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !pic || !layout || tooSmall) return;
    const { area, tiles, side } = layout;
    const k = Math.min(1, PREVIEW_MAX_W / area.w);
    c.width = Math.max(1, Math.round(area.w * k)); c.height = Math.max(1, Math.round(area.h * k));
    const ctx = c.getContext('2d');
    if (!ctx) { setNotice('This browser cannot draw images on a canvas.'); return; }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pic.bitmap, (0 - area.x) * k, (0 - area.y) * k, pic.bitmap.width * k, pic.bitmap.height * k);
    const line = Math.max(2, Math.round(c.width / 300));
    ctx.lineWidth = line;
    for (let i = 1; i < GRID_COLS; i++) mark(ctx, i * side * k, 0, i * side * k, c.height);
    for (let i = 1; i < rows; i++) mark(ctx, 0, i * side * k, c.width, i * side * k);
    ctx.font = `700 ${Math.max(14, Math.round(side * k * 0.2))}px system-ui, sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    for (const t of tiles) label(ctx, String(t.n), (t.x - area.x) * k + line * 3, (t.y - area.y) * k + line * 3, line);
  }, [pic, layout, tooSmall, rows]);

  const tileBlob = async (t: Tile): Promise<Blob | null> => {
    if (!pic) return null;
    const c = document.createElement('canvas');
    c.width = t.w; c.height = t.h;
    try {
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      if (format === 'jpg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, t.w, t.h); } // a JPG has no transparency; a PNG keeps it
      const { width: W, height: H } = pic.bitmap;
      const sx = Math.max(0, t.x), sy = Math.max(0, t.y), ex = Math.min(W, t.x + t.w), ey = Math.min(H, t.y + t.h);
      if (ex > sx && ey > sy) ctx.drawImage(pic.bitmap, sx, sy, ex - sx, ey - sy, sx - t.x, sy - t.y, ex - sx, ey - sy); // only the part inside the picture; the tile canvas is the only big buffer
      return await canvasToBlob(c, format === 'png' ? 'image/png' : 'image/jpeg', format === 'jpg' ? JPG_QUALITY : undefined);
    } catch { return null; } finally { c.width = 0; c.height = 0; }
  };
  const save = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const failed = 'This browser could not make the tiles. Try a smaller picture.';
  const downloadZip = async () => {
    if (!layout || tooSmall || busy) return;
    setBusy(true); setNotice(null);
    try {
      const names = uniqueNames(layout.tiles.map((t) => tileName(t.n, format)));
      const files: Array<{ name: string; data: Uint8Array }> = [];
      for (const [i, t] of layout.tiles.entries()) { // one tile at a time, so memory stays bounded
        const blob = await tileBlob(t);
        if (!blob) { setNotice(failed); return; } // no partial ZIP is offered
        files.push({ name: names[i], data: new Uint8Array(await blob.arrayBuffer()) });
      }
      save(new Blob([makeZip(files) as BlobPart], { type: 'application/zip' }), ZIP_NAME);
      setStatus(`Saved ${files.length} tiles in ${ZIP_NAME}.`);
    } finally { setBusy(false); }
  };
  const downloadTile = async (t: Tile) => {
    if (busy) return;
    const blob = await tileBlob(t);
    if (!blob) { setNotice(failed); return; }
    setNotice(null);
    save(blob, tileName(t.n, format));
    setStatus(`Saved ${tileName(t.n, format)}.`);
  };

  const count = rows * GRID_COLS;
  const byPosition = layout ? [...layout.tiles].sort((a, b) => a.row - b.row || a.col - b.col) : [];

  return (
    <div className="space-y-8">
      <section data-testid="tool" aria-label="Instagram grid splitter" className={`${panelCls} lg:p-8`}>
        <h2 className="sr-only">Split a picture into an Instagram grid</h2>
        <div role="status" aria-live="polite" data-testid="status" className="sr-only">{status}</div>
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-slate-950">Your picture</h3>
            <Dropzone inputRef={input} hasFile={!!pic} capText={cap ? `Up to ${formatCap(cap)}.` : null} onPick={(f, extra) => { void pick(f, extra); }} />
            {error && <div role="alert" data-testid="photo-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{error}</div>}
          </div>
          {notice && <div role="alert" data-testid="notice" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">{notice}</div>}
          {pic && layout && (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
              <div className="order-2 space-y-4 lg:order-1">
                {tooSmall
                  ? <div role="alert" data-testid="small-error" className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950">This picture is too small to split into {count} tiles. Each tile needs at least {MIN_TILE_PX} px, so the picture must be at least {minSize}. Choose a larger picture or fewer tiles.</div>
                  : (
                    <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <canvas ref={canvasRef} data-testid="grid-preview" data-tiles={count} data-area={JSON.stringify(layout.area)} role="img" aria-label={`Preview of your picture cut into ${count} tiles, numbered in the order to post them`} className="block h-auto max-h-[70vh] w-auto max-w-full" />
                    </div>
                  )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" data-testid="download-zip" className={btnPrimary} disabled={tooSmall || busy} onClick={() => void downloadZip()}>Download all {count} tiles (ZIP)</button>
                </div>
              </div>
              <div className="order-1 space-y-4 lg:order-2">
                <fieldset className={fieldsetCls}>
                  <legend className={legendCls}>Number of tiles</legend>
                  <div className="flex flex-wrap gap-2">
                    {GRID_ROWS.map((r) => <button key={r} type="button" data-testid={`rows-${r}`} aria-pressed={rows === r} className={rows === r ? btnToggleOn : btnToggleOff} onClick={() => setRows(r)}>{r * GRID_COLS} tiles</button>)}
                  </div>
                  <p className={hintCls}>{GRID_COLS} columns by {rows} {rows === 1 ? 'row' : 'rows'}.</p>
                </fieldset>
                <div>
                  <label htmlFor="fit" className={labelCls}>When the picture is not the grid shape</label>
                  <select id="fit" data-testid="fit" className={inputCls} value={fit} onChange={(e) => setFit((e.target as HTMLSelectElement).value as Fit)}>
                    <option value="crop">Crop the edges (centre)</option>
                    <option value="pad">Add a border instead of cutting</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="format" className={labelCls}>Save tiles as</label>
                  <select id="format" data-testid="format" className={inputCls} value={format} onChange={(e) => setFormat((e.target as HTMLSelectElement).value as Format)}>
                    <option value="jpg">JPG</option>
                    <option value="png">PNG</option>
                  </select>
                </div>
                <p className={hintCls}>A JPG fills transparent parts and borders with white; a PNG keeps them see-through.</p>
                {!tooSmall && (
                  <fieldset className={fieldsetCls}>
                    <legend className={legendCls}>Or save one tile</legend>
                    <p className={hintCls}>Post tile 1 first and the last tile last. The tiles are laid out as they will look on your profile.</p>
                    <div className="grid grid-cols-3 gap-2" data-testid="tile-grid">
                      {byPosition.map((t) => <button key={t.n} type="button" data-testid={`tile-${t.n}`} aria-label={`Download ${tileName(t.n, format)}, row ${t.row + 1} column ${t.col + 1}`} className={btnSecondary} disabled={busy} onClick={() => void downloadTile(t)}>{t.n}</button>)}
                    </div>
                  </fieldset>
                )}
              </div>
            </div>
          )}
        </div>
        <p className="mt-5 text-sm text-slate-700">SizeTune cuts your picture in your browser. The site's code does not upload it, and SizeTune keeps no copy.</p>
      </section>
    </div>
  );
}

/** A grid line that shows on both light and dark pictures: a dark stroke under a white one. */
function mark(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  const w = ctx.lineWidth;
  for (const [style, width] of [['rgba(0,0,0,0.65)', w + 2], ['#ffffff', w]] as const) {
    ctx.strokeStyle = style; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.lineWidth = w;
}
function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, line: number) {
  ctx.lineJoin = 'round'; ctx.lineWidth = line * 2; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#ffffff'; ctx.fillText(text, x, y);
}
