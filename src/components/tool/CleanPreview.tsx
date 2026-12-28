import { useEffect, useRef, useState } from 'preact/hooks';
import Compare from './Compare';
import type { Rect, Size } from './crop';
import { canvasBlob, cropCanvas, cropFile, whitenCanvas } from './sheet';
import { SMALL_PIXELS } from './thumb';
import { hintCls } from './ui';

const PREVIEW_SIDE = 900;

/** The whole picture from the file, with at most SMALL_PIXELS pixels (about 6 MB in memory), however large the photo is. */
const readPicture = (file: Blob, natural: Size) =>
  cropFile(file, natural, null, Math.max(natural.width, natural.height) * Math.min(1, Math.sqrt(SMALL_PIXELS / (natural.width * natural.height))));

interface Props {
  on: boolean;
  onChange: (on: boolean) => void;
  /** The chosen file. It is read itself, not the preview on the page: right after a pick, WebKit can draw that one blank. */
  file: Blob | null;
  natural: Size | null;
  crop: Rect | null;
  /** The picture has see-through areas, so there is no paper to clean. */
  transparent: boolean;
  /** No preview could be made, so before and after cannot be shown. */
  disabled: boolean;
  testId?: string;
  /** What to look for in the before and after view. */
  advice?: string;
}

/** The "Make paper white" switch with its before and after view (FEATURE-077, FEATURE-075). */
export default function CleanPreview({ on, onChange, file, natural, crop, transparent, disabled, testId = 'clean-paper', advice = 'Check that every stroke is still whole. If thin or pale strokes are missing, switch this off.' }: Props) {
  const [urls, setUrls] = useState<{ before: string; after: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const live = useRef<string[]>([]);
  const drop = () => { live.current.forEach((u) => URL.revokeObjectURL(u)); live.current = []; };
  /** One reduced decode per file, shared by every crop move and released with the file or the switch. */
  const picture = useRef<{ file: Blob; canvas: Promise<HTMLCanvasElement> } | null>(null);
  const release = () => {
    picture.current?.canvas.then((c) => { c.width = 0; c.height = 0; }, () => undefined);
    picture.current = null;
  };
  useEffect(() => () => { drop(); release(); }, []);
  useEffect(() => setFailed(false), [natural]); // a new picture

  useEffect(() => {
    if (picture.current && picture.current.file !== file) release();
    if (!on || !file || !natural || !crop) { drop(); release(); setUrls(null); return; }
    let current = true;
    const t = setTimeout(async () => { // wait for a pause while the crop box is being dragged
      try {
        picture.current ??= { file, canvas: readPicture(file, natural) };
        const whole = await picture.current.canvas;
        if (!current) return; // the canvas may have been released
        const cut = cropCanvas(whole, natural, crop, PREVIEW_SIDE);
        const before = await canvasBlob(cut);
        const after = await canvasBlob(whitenCanvas(cut));
        if (!current) return;
        const old = live.current;
        live.current = [URL.createObjectURL(before), URL.createObjectURL(after)];
        setUrls({ before: live.current[0], after: live.current[1] });
        setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 1000); // the old pictures are still on screen until the next paint
        setFailed(false);
      } catch {
        if (current) { setFailed(true); onChange(false); }
      }
    }, urls ? 200 : 0);
    return () => { current = false; clearTimeout(t); };
  }, [on, file, natural, crop]);

  const off = disabled || transparent || !crop;
  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-2 text-base font-medium text-slate-900">
        <input type="checkbox" data-testid={testId} className="size-5 accent-teal-700" checked={on && !off} disabled={off} onChange={(e) => { setFailed(false); onChange(e.currentTarget.checked); }} />
        <span>Make paper white</span>
      </label>
      <p className={hintCls}>
        {transparent
          ? 'This picture already has a see-through background, so there is no paper to clean.'
          : 'For a photo with grey, yellow or shaded paper. The ink keeps its colour and gets darker. Printed lines and hard shadow edges can stay.'}
      </p>
      {failed && <p role="alert" data-testid={`${testId}-failed`} className="text-sm font-medium text-red-800">The paper could not be cleaned on this device, so your original picture is used.</p>}
      {on && !off && urls && (
        <div data-testid={`${testId}-preview`} className="space-y-2">
          <p className="text-sm text-slate-800">{advice}</p>
          <Compare beforeUrl={urls.before} afterUrl={urls.after} afterLabel="Cleaned" />
        </div>
      )}
    </div>
  );
}
