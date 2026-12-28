import type { ComponentChildren, RefObject, TargetedEvent, TargetedDragEvent } from 'preact';
import { useId, useState } from 'preact/hooks';
import { btnPrimary, btnSecondary, focusRing } from './ui';

interface Props {
  inputRef: RefObject<HTMLInputElement | null>;
  hasFile: boolean;
  /** e.g. "Up to 25 MB." (omitted when unknown) */
  capText: string | null;
  disabled?: boolean;
  onPick: (file: File, extraCount: number) => void;
  /** File-picker filter (default: the three formats the resizer reads). */
  accept?: string;
  /** Sentence naming what is supported (default: JPEG, PNG and WebP). */
  supportedText?: string;
  /** When set, several files can be chosen or dropped at once; a selection of two or more goes here instead of to `onPick`. */
  onPickMany?: (files: File[]) => void;
  /** Taller empty state (the tool is the first thing on the page). */
  tall?: boolean;
  /** What the box takes, for its wording (default "image"). */
  noun?: string;
  /** The line shown while the box is empty (default "Drag and drop an image here"). */
  dropText?: string;
  /** Button label once something is chosen (default "Choose a different …"). */
  againText?: string;
  /** What was chosen (thumbnail, name, size). With it the box shrinks to one row: the file, and the button to change it. */
  children?: ComponentChildren;
  /** Leaves out the sentence about the file staying in the browser, for a tool that says it once at the end of its panel. */
  quiet?: boolean;
}

/** Native file input inside a label-button (keyboard + touch friendly) plus a drag-and-drop target. The input is SSR'd so a pre-hydration pick is not lost. */
export default function Dropzone({ inputRef, hasFile, capText, disabled, onPick, accept = 'image/jpeg,image/png,image/webp', supportedText = 'Supported: JPEG, PNG and WebP.', onPickMany, tall = false, noun = 'image', dropText = 'Drag and drop an image here', againText, children, quiet = false }: Props) {
  const hintId = useId();
  const [over, setOver] = useState(false);

  const onChange = (e: TargetedEvent<HTMLInputElement, Event>) => {
    const files = e.currentTarget.files;
    const list = files ? Array.from(files) : [];
    if (onPickMany && list.length > 1) onPickMany(list);
    else if (list[0]) onPick(list[0], list.length - 1);
    e.currentTarget.value = ''; // lets the same file be chosen again
  };
  const onDrop = (e: TargetedDragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setOver(false);
    const files = e.dataTransfer?.files;
    if (disabled || !files || files.length === 0) return;
    if (onPickMany && files.length > 1) onPickMany(Array.from(files));
    else onPick(files[0], files.length - 1);
  };
  const onDragOver = (e: TargetedDragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault(); // required to allow a drop
    e.dataTransfer.dropEffect = 'copy';
    setOver(true);
  };
  const onDragLeave = (e: TargetedDragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
  };

  const row = hasFile && !!children;
  return (
    <div
      data-testid="dropzone"
      data-over={over ? 'true' : 'false'}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`rounded-2xl ${row ? `flex items-center justify-between gap-3 ${over ? 'outline-2 outline-offset-4 outline-teal-700' : ''}` : `border-[1.5px] border-dashed text-center ${hasFile ? 'p-4' : tall ? 'px-4 py-7 sm:py-10' : 'px-4 py-7 sm:py-9'} ${over ? 'border-teal-700 bg-teal-50' : 'border-slate-950 bg-slate-50'}`}`}
    >
      {!hasFile && <p className="mb-3 hidden font-display text-2xl tracking-[-0.02em] text-slate-950 sm:block">{dropText}</p>}
      {row && children}
      <label className={`${hasFile ? btnSecondary : `${btnPrimary} min-h-12 text-[1.0625rem]`} ${row ? 'flex-none !px-3.5 text-center' : ''} cursor-pointer gap-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${disabled ? 'opacity-50' : ''}`}>
        {!hasFile && <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>}
        <span>{row ? <>Change<span className="sr-only"> {noun}</span></> : hasFile ? againText ?? `Choose a different ${noun}` : `Choose ${noun}`}</span>
        <input
          ref={inputRef}
          data-testid="file"
          type="file"
          accept={accept}
          multiple={!!onPickMany}
          className={`sr-only ${focusRing}`}
          aria-describedby={hintId}
          disabled={disabled}
          onChange={onChange}
        />
      </label>
      <p id={hintId} className={row ? 'sr-only' : 'mt-3 text-sm text-slate-600'}>
        {supportedText}{capText ? ` ${capText}` : ''}{quiet ? '' : ` Your ${noun} stays in this browser; the site's code does not upload it.`}
      </p>
    </div>
  );
}
