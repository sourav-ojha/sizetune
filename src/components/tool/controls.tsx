import { useEffect, useRef, useState } from 'preact/hooks';
import { btnSecondary, btnToggleOff, btnToggleOn, fieldsetCls, hintCls, inputCls, labelCls, legendCls } from './ui';

/** Small form controls and an output box with Copy and Download, shared by the data converter and the code formatter. */

export function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-base text-slate-900">
      <input id={id} data-testid={id} type="checkbox" className="h-5 w-5 accent-teal-700" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      {label}
    </label>
  );
}

export function Choice<T extends string>({ name, legend, options, value, onPick }: { name: string; legend: string; options: Array<[T, string]>; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className={fieldsetCls}>
      <legend className={legendCls}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([k, label]) => (
          <button key={k} type="button" data-testid={`${name}-${k}`} aria-pressed={value === k} className={value === k ? btnToggleOn : btnToggleOff} onClick={() => onPick(k)}>{label}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** Copies the text of a textarea through a selection (no clipboard API), so the text stays in the page. */
function copySelected(el: HTMLTextAreaElement | null): boolean {
  if (!el) return false;
  el.focus(); el.select();
  try { return document.execCommand('copy'); } catch { return false; }
}

export function OutputBox({ id, label, value, filename, mime, rows = 10, describedBy }: {
  id: string; label: string; value: string; filename: string; mime: string; rows?: number; describedBy?: string;
}) {
  const [msg, setMsg] = useState('');
  const [url, setUrl] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setMsg(''); }, [value]);
  useEffect(() => {
    if (!value) { setUrl(''); return; }
    const u = URL.createObjectURL(new Blob([value], { type: `${mime};charset=utf-8` }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [value, mime]);
  const copy = () => setMsg(copySelected(ref.current) ? 'Copied.' : 'This browser blocked copying. The text is selected: press Ctrl+C, or Cmd+C on a Mac.');
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <textarea id={id} ref={ref} data-testid={id} rows={rows} readOnly spellcheck={false} aria-describedby={describedBy} className={`${inputCls} resize-y bg-slate-50 font-mono text-sm`} value={value} />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className={btnSecondary} data-testid={`${id}-copy`} disabled={value === ''} onClick={copy}>Copy</button>
        <a data-testid={`${id}-download`} href={url || undefined} download={filename} aria-disabled={!url} className={btnSecondary}>Download {filename}</a>
        <span role="status" aria-live="polite" className={hintCls} data-testid={`${id}-status`}>{msg}</span>
      </div>
    </div>
  );
}
