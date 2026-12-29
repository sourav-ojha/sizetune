import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { revealResult } from './hooks';
import NextSteps, { type NextTool } from './NextSteps';
import type { ResultStatus } from '../../lib/engine/types';
import { describeWindow, formatChange, formatDims, formatInt, formatKb, formatSize } from './format';
import { largerIsExpected } from './larger';
import type { ResultView } from './session';
import { btnPrimary, btnSecondary } from './ui';

const FORMAT_NAME: Record<string, string> = { 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP' };

/** "121 bytes" for tiny files, "1.6 KB, 1,643 bytes" otherwise (never the same number twice). */
const bothUnits = (n: number): string => (n < 1024 ? `${formatInt(n)} bytes` : `${formatKb(n)}, ${formatInt(n)} bytes`);

const isSuccess = (s: ResultStatus): boolean => s === 'ok' || s === 'raised';

const HEADING: Record<ResultStatus, string> = {
  ok: 'Your image is ready',
  raised: 'Your image is ready (raised to meet your minimum)',
  below_min: 'Minimum size not reached',
  above_max: 'Still larger than your maximum',
  above_max_fixed: 'Still larger than your maximum (size was fixed)',
};

const HINT: Partial<Record<ResultStatus, string>> = {
  below_min: 'SizeTune does not pad files with filler to reach a minimum. This is the largest honest result for the settings you chose. You can lower the minimum, allow more pixels, or use a larger or more detailed image.',
  above_max: 'This is the smallest result SizeTune could make with the allowed settings. You can raise the maximum, allow smaller dimensions, or try “Dimensions first”.',
  above_max_fixed: 'You fixed the output size, so SizeTune did not shrink the pixels further. Raise the maximum, or clear the width and height so they can shrink.',
};

interface Props {
  view: ResultView;
  originalName: string;
  /** The user's original file (blob URL + name), offered for download when the result is larger than it. */
  original?: { url: string; name: string } | null;
  /** Extra preview content (before/after compare or signature-on-white). */
  preview: ComponentChildren;
  onReset: () => void;
  /** Offered for non-success results when the output is not JPEG. */
  onTryJpeg?: () => void;
  resetLabel?: string;
  /** Tool-specific replacements for the generic explanation of non-success statuses. */
  hints?: Partial<Record<ResultStatus, string>>;
  /** The original file contains EXIF location (GPS) data (from its header). */
  gps?: boolean;
  /** Focus the heading when this panel appears. */
  autoFocus?: boolean;
  /** Scroll to the result when Download is off screen. Off while the visitor is changing settings, which stand above it. */
  reveal?: boolean;
  /** Two related tools and Share, shown at the end (FEATURE-080). */
  next?: NextTool[];
}

export default function ResultPanel({ view, originalName, original, preview, onReset, onTryJpeg, resetLabel = 'Process another image', autoFocus = true, reveal = true, hints, gps = false, next }: Props) {
  const { data, options } = view;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    // move focus to the result only from the control that started the run; never steal it from a control the user has moved on to
    const a = document.activeElement;
    const trigger = !a || a === document.body || ['run', 'retry', 'use-jpeg', 'cancel'].includes(a.getAttribute('data-testid') ?? '');
    if (trigger) headingRef.current?.focus({ preventScroll: true });
    if (reveal) revealResult(headingRef.current, downloadRef.current); // only scrolls when the heading or Download is off-screen
  }, [autoFocus, view.url]);
  const ok = isSuccess(data.status);
  const plainOk = data.status === 'ok'; // the engine's one-liner for plain success just repeats the numbers below
  const { minBytes, maxBytes } = data.window;
  const over = maxBytes != null && data.bytes > maxBytes ? data.bytes - maxBytes : 0;
  const under = minBytes != null && data.bytes < minBytes ? minBytes - data.bytes : 0;
  const typedW = options.width, typedH = options.height;
  const bigger = data.bytes > data.source.bytes;
  const larger = bigger && !largerIsExpected(view); // a warning
  const keepOriginal = larger && data.originalFits === true && !!original;
  const dimsMissed = !!(typedW && typedH && (data.width !== typedW || data.height !== typedH));
  const good = ok && !larger && !dimsMissed;
  const fmt = FORMAT_NAME[data.mime] ?? data.mime;
  const basis = describeWindow(data.window, options.minKb, options.maxKb);
  const notes = [...data.notes];
  if (dimsMissed) {
    notes.push(`${options.lockAspect ? 'Aspect lock kept the shape' : 'The size was adjusted'}: the result is ${formatDims(data.width, data.height)}, not the ${formatDims(typedW, typedH)} you typed.`);
  }
  const savedPct = Math.round((1 - data.bytes / data.source.bytes) * 100);
  const saved = good && savedPct >= 1 ? `, ${savedPct >= 100 ? 'over 99' : savedPct}% smaller` : '';
  const dlLabel = !ok ? 'Download anyway' : larger ? 'Download the larger result anyway' : `Download ${fmt === 'JPEG' ? 'JPG' : fmt}`;
  const hint = hints?.[data.status] ?? HINT[data.status];
  // Lossless PNG can only reach a small size by shrinking the pixels; for a picture without transparency JPEG usually keeps more detail.
  const pngShrunk = ok && data.mime === 'image/png' && !data.source.hasAlpha && data.width < data.source.width;
  const offerJpeg = data.mime !== 'image/jpeg' && (!ok || pngShrunk);
  return (
    <section
      data-testid="result"
      data-status={data.status}
      data-mode={data.mode}
      aria-labelledby="sizetune-result-heading"
      className={`@container ${good ? 'border-t border-slate-200 pt-4' : 'rounded-2xl border-[1.5px] border-amber-700 bg-amber-50 p-4 text-amber-950 [&_dt]:!text-amber-950'}`}
    >
      {/* Wide panels: the picture on the left, the numbers and Download on the right. Narrow ones: Download first, then the picture. */}
      <div className="grid gap-x-8 gap-y-5 @3xl:grid-cols-2 @3xl:grid-rows-[auto_1fr]">
      <div className="min-w-0 space-y-3 @3xl:col-start-2">
      <h3 id="sizetune-result-heading" ref={headingRef} tabIndex={-1} className="scroll-mt-4 text-base font-semibold outline-none" data-testid="result-heading">
        <span aria-hidden="true" className={good ? 'text-teal-700' : undefined}>{good ? '✓ ' : '⚠ '}</span>{larger && ok ? 'The result is larger than your original' : ok && dimsMissed ? 'Resized, but not to the exact dimensions you typed' : HEADING[data.status]}
      </h3>
      <p className="flex flex-wrap items-baseline gap-x-3" data-testid="result-headline">
        <span className={`text-4xl font-bold tracking-tight tabular-nums text-slate-950 ${good ? 'bg-mark px-1.5' : ''}`}>{formatKb(data.bytes)}</span>
        <span>was {formatKb(data.source.bytes)}{saved}</span>
      </p>
      <p className="text-sm" data-testid="result-summary">{formatDims(data.width, data.height)}, {fmt}</p>

      {data.message && !plainOk && <p data-testid="result-message">{data.message}</p>}
      {hint && <p data-testid="result-hint">{hint}</p>}
      {larger && (
        <p data-testid="larger-note">
          Your original ({bothUnits(data.source.bytes)}) is already smaller than this result ({bothUnits(data.bytes)}). Re-saving can make a small or already-compressed file bigger.{' '}
          {data.originalFits === true
            ? (gps
              ? 'Your original contains location data; the SizeTune result does not. The original already fits your limit, so keep it only if you are happy to share that location.'
              : 'Your original already fits your limit, so you can keep it. Note that an original can still contain camera details and sometimes location data; the SizeTune result does not.')
            : data.originalFits === false ? 'Your original does not fit your limit either, so neither file meets it.' : ''}
        </p>
      )}

      {bigger && good && data.status === 'ok' && (
        <p className="text-sm text-slate-600" data-testid="bigger-note">
          {data.width * data.height > data.source.width * data.source.height
            ? 'The file is larger than your original because the picture now has more pixels.'
            : `This ${fmt === 'JPEG' ? 'JPG' : fmt} is larger than your original, which was already compressed more. Need a smaller file? Set a size limit.`}
        </p>
      )}

      {!ok && <p className="text-sm" data-testid="not-success-note">This file does not meet your target. Download it only if you can still use it.</p>}
      <div className="flex flex-col gap-2">
        {keepOriginal && original && (
          <a data-testid="keep-original" href={original.url} download={original.name} className={btnSecondary}>
            Keep your original instead<span className="sr-only">: {original.name}</span>
          </a>
        )}
        <a
          ref={downloadRef}
          data-testid={ok ? 'download' : 'download-anyway'}
          href={view.url}
          download={view.filename}
          className={good ? `${btnPrimary} min-h-14 gap-2.5 text-lg` : btnSecondary}
        >
          {good && <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>}
          <span>{dlLabel}</span>
          <span className="sr-only">: {view.filename}</span>
        </a>
        {offerJpeg && onTryJpeg && (
          <button type="button" data-testid="try-jpeg" className={btnSecondary} onClick={onTryJpeg}>
            Try JPEG instead
          </button>
        )}
      </div>
      {notes.length > 0 && (
        <div data-testid="result-notes">
          <h4 className="text-sm font-semibold">Please note</h4>
          <ul className="ml-5 list-disc text-sm">
            {notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      )}
      </div>

      <div className="min-w-0 @3xl:col-start-1 @3xl:row-span-2 @3xl:row-start-1">{preview}</div>

      <div className="min-w-0 space-y-3 @3xl:col-start-2">
      <dl className="divide-y divide-slate-200 border-y border-slate-200 text-sm [&>div]:grid [&>div]:grid-cols-[4.25rem_minmax(0,1fr)] [&>div]:gap-3 [&>div]:py-2 [&_dt]:font-medium [&_dt]:text-slate-600">
        <div>
          <dt>Original</dt>
          <dd data-testid="original-info">{formatDims(data.source.width, data.source.height)}, {formatSize(data.source.bytes)}</dd>
        </div>
        <div>
          <dt>Result</dt>
          <dd>
            {formatDims(data.width, data.height)},{' '}
            <strong data-testid="result-size" data-bytes={data.bytes} data-status={data.status}>{formatSize(data.bytes)}</strong>, {fmt}{data.quality != null ? ` at quality ${data.quality}` : ''}
          </dd>
        </div>
        <div>
          <dt>Change</dt>
          <dd data-testid="result-change">{formatChange(data.source.bytes, data.bytes)}</dd>
        </div>
        {basis && (
          <div>
            <dt>Target</dt>
            <dd data-testid="result-target">
              {basis}.{' '}
              {over > 0 && <span data-testid="result-gap">Over by {formatInt(over)} bytes.</span>}
              {under > 0 && <span data-testid="result-gap">Under by {formatInt(under)} bytes.</span>}
              {over === 0 && under === 0 && <span data-testid="result-gap">Within the target.</span>}
            </dd>
          </div>
        )}
      </dl>
      {pngShrunk && <p className="text-sm" data-testid="png-tip">PNG keeps every pixel exactly, so it had to shrink the picture to reach this size. For a photograph, JPEG usually keeps more detail at the same size.</p>}
      <p className="text-sm">Saved as <span data-testid="download-name">{view.filename}</span> from “{originalName}”. <span data-testid="kb-basis">Here 1 KB is 1,024 bytes; the exact byte counts are always shown.</span></p>
      <button type="button" data-testid="reset" className={btnSecondary} onClick={onReset}>{resetLabel}</button>
      </div>
      </div>
      {next && <div className="mt-5"><NextSteps tools={next} /></div>}
    </section>
  );
}
