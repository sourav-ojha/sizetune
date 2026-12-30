import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { btnToggleOff, btnToggleOn } from './ui';

const small = (on: boolean) => `${on ? btnToggleOn : btnToggleOff} !px-3 !text-sm`;

interface Props { beforeUrl: string; afterUrl: string; beforeLabel?: string; afterLabel?: string; /** Puts a plain backing behind the second image, for two unrelated pictures: the first must not show through or around it. */ backed?: boolean }

/**
 * Before/after comparison. The result is clipped with a CSS variable set from JS (no inline styles: CSP).
 * Works by pointer (range input) and keyboard (arrow keys on the range, or the three buttons).
 */
export default function Compare({ beforeUrl, afterUrl, beforeLabel = 'Original', afterLabel = 'Result', backed = false }: Props) {
  const id = useId();
  const [pos, setPos] = useState(50); // % of the width showing the ORIGINAL (left part)
  const [zoom, setZoom] = useState(1); // 1 = fit; 2 and 4 enlarge inside a scrollable frame
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  // Before the first paint: without the variable the clip is invalid and the second image covers the first for a moment.
  useLayoutEffect(() => { box.current?.style.setProperty('--cmp', `${pos}%`); }, [pos]);
  const fitW = useRef(0);
  const before = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = before.current;
    if (zoom !== 1 || !img || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { fitW.current = img.getBoundingClientRect().width; });
    ro.observe(img);
    fitW.current = img.getBoundingClientRect().width;
    return () => ro.disconnect();
  }, [zoom, beforeUrl]);
  useEffect(() => { inner.current?.style.setProperty('--cz', fitW.current > 0 ? `${Math.round(fitW.current * zoom)}px` : `${zoom * 100}%`); }, [zoom]);
  const zoomed = zoom > 1;
  const text = pos <= 0 ? `Showing only the ${afterLabel.toLowerCase()}` : pos >= 100 ? `Showing only the ${beforeLabel.toLowerCase()}` : `${beforeLabel} on the left, ${afterLabel.toLowerCase()} on the right (split at ${pos}%)`;
  return (
    <div data-testid="compare" className="space-y-2">
      <div ref={box} data-testid="compare-frame" className={`mx-auto max-w-full rounded-lg border border-slate-300 bg-slate-100 ${zoomed ? 'max-h-[70vh] w-full overflow-auto' : 'w-fit overflow-hidden'}`}>
        <div ref={inner} className={zoomed ? 'relative w-[var(--cz)]' : 'relative w-fit max-w-full'}>
        <img ref={before} src={beforeUrl} alt={`${beforeLabel} image`} data-testid="compare-before" className={zoomed ? 'block h-auto w-full select-none' : 'block max-h-[min(70vh,28rem)] max-w-full select-none'} draggable={false} />
        <img
          src={afterUrl}
          alt={`${afterLabel} image`}
          data-testid="compare-after"
          className={`absolute inset-0 size-full select-none object-contain [clip-path:inset(0_0_0_var(--cmp))] ${backed ? 'bg-slate-100' : ''}`}
          draggable={false}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[var(--cmp)] w-0.5 bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.6)]" />
        <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 rounded bg-slate-900/80 px-2 py-0.5 text-xs font-medium text-white">{beforeLabel}</span>
        <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 rounded bg-slate-900/80 px-2 py-0.5 text-xs font-medium text-white">{afterLabel}</span>
        </div>
      </div>
      <label htmlFor={`${id}-r`} className="sr-only">Comparison slider: {beforeLabel.toLowerCase()} on the left, {afterLabel.toLowerCase()} on the right</label>
      <input
        id={`${id}-r`}
        data-testid="compare-slider"
        type="range"
        min={0}
        max={100}
        step={1}
        value={pos}
        aria-valuetext={text}
        className="h-11 w-full accent-teal-700"
        onChange={(e) => setPos(Number(e.currentTarget.value))}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex gap-1" role="group" aria-label="Quick comparison views">
          <button type="button" data-testid="compare-show-before" aria-pressed={pos >= 100} className={small(pos >= 100)} onClick={() => setPos(100)}><span className="sr-only">Show </span>{beforeLabel}</button>
          <button type="button" data-testid="compare-show-split" aria-pressed={pos > 0 && pos < 100} className={small(pos > 0 && pos < 100)} onClick={() => setPos(50)}>Split<span className="sr-only"> view</span></button>
          <button type="button" data-testid="compare-show-after" aria-pressed={pos <= 0} className={small(pos <= 0)} onClick={() => setPos(0)}><span className="sr-only">Show </span>{afterLabel}</button>
        </div>
        <div className="flex gap-1" role="group" aria-label="Zoom">
          {[1, 2, 4].map((z) => (
            <button key={z} type="button" data-testid={`compare-zoom-${z}`} aria-pressed={zoom === z} className={small(zoom === z)} onClick={() => setZoom(z)}>{z === 1 ? 'Fit' : `${z}×`}</button>
          ))}
        </div>
        {zoomed && <span className="text-xs text-slate-600">Scroll the picture to inspect detail.</span>}
      </div>
    </div>
  );
}
