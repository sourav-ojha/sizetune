import { useEffect, useRef, useState } from 'preact/hooks';
import { NOTE_LIMIT, clampNote, clearNote, loadNote, saveNote, type NoteStore } from '../lib/notepad';
import { btnSecondary, hintCls, labelCls, inputCls, panelCls } from './tool/ui';

/** The one place the site uses the browser's local storage: the note text, under one key, on this device only. */
function store(): NoteStore | null {
  try { return window.localStorage; } catch { return null; }
}

type Status = 'empty' | 'saved' | 'failed';

export default function Notepad() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>('empty');
  const [confirming, setConfirming] = useState(false);
  const [ready, setReady] = useState(false);
  const pending = useRef<string | null>(null);
  const keepBtn = useRef<HTMLButtonElement>(null);
  const clearBtn = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const wasConfirming = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = () => {
    clearTimeout(timer.current);
    if (pending.current === null) return;
    const ok = saveNote(store(), pending.current);
    pending.current = null;
    setStatus(ok ? 'saved' : 'failed');
  };

  useEffect(() => {
    const saved = loadNote(store());
    setText(saved);
    if (!store()) setStatus('failed');
    else if (saved) setStatus('saved');
    setReady(true);
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    return () => { window.removeEventListener('pagehide', onHide); flush(); };
  }, []);

  const edit = (value: string) => {
    const next = clampNote(value);
    setText(next);
    setConfirming(false);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 400);
  };

  const clear = () => {
    clearTimeout(timer.current);
    pending.current = null;
    const ok = clearNote(store());
    setText('');
    setConfirming(false);
    setStatus(ok ? 'empty' : 'failed');
  };

  // Keep keyboard focus on something that exists when the Clear button and its confirmation swap places.
  useEffect(() => {
    if (confirming) keepBtn.current?.focus();
    else if (wasConfirming.current) (text === '' ? area : clearBtn).current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  const atLimit = text.length >= NOTE_LIMIT;
  const message =
    status === 'failed' ? 'Could not save on this device. Copy your text before leaving.'
    : status === 'saved' ? 'Saved on this device'
    : 'Nothing saved yet';

  return (
    <section data-testid="notepad" aria-labelledby="notepad-h" className={`${panelCls} mt-6 space-y-4`}>
      <h2 id="notepad-h" className="text-xl font-semibold text-slate-950">Notepad</h2>
      <div>
        <label htmlFor="notepad-text" className={labelCls}>Your notes</label>
        <textarea
          ref={area} id="notepad-text" data-testid="notepad-text" rows={10} maxLength={NOTE_LIMIT} spellcheck={false} disabled={!ready}
          className={`${inputCls} resize-y`} value={text} onInput={(e) => edit((e.target as HTMLTextAreaElement).value)}
        />
        <p className={hintCls}>
          Saved automatically in this browser on this device only. It is not encrypted, so anyone who uses this browser profile can read it. Do not keep passwords here.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700">
        <span data-testid="notepad-count">{text.length.toLocaleString('en-US')} characters</span>
        <span role="status" data-testid="notepad-status" className={status === 'failed' ? 'font-medium text-red-800' : ''}>{message}</span>
        {atLimit && <span data-testid="notepad-limit" className="font-medium text-red-800">The limit of {NOTE_LIMIT.toLocaleString('en-US')} characters is reached.</span>}
      </div>
      {confirming ? (
        <div role="group" aria-label="Confirm clear" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-400 bg-amber-50 p-3" data-testid="notepad-confirm">
          <p className="text-sm text-slate-900">Delete all of this note from this device? This cannot be undone.</p>
          <button type="button" className={btnSecondary} data-testid="notepad-confirm-yes" onClick={clear}>Yes, clear it</button>
          <button type="button" ref={keepBtn} className={btnSecondary} data-testid="notepad-confirm-no" onClick={() => setConfirming(false)}>Keep it</button>
        </div>
      ) : (
        <button type="button" ref={clearBtn} className={btnSecondary} data-testid="notepad-clear" disabled={text === ''} onClick={() => setConfirming(true)}>Clear</button>
      )}
      <p className={hintCls}>If you open this page in two tabs, the last one to save wins.</p>
    </section>
  );
}
