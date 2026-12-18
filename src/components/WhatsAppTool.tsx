import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { buildMatrix, toPixels } from '../lib/qr';
import { whatsappLink } from '../lib/whatsapp';
import { btnPrimary, btnSecondary, errCls, hintCls, inputCls, labelCls, panelCls } from './tool/ui';

/** Builds a wa.me click-to-chat link. It only writes text: nothing is sent to WhatsApp or anywhere else until you open the link yourself. */
export default function WhatsAppTool() {
  const [country, setCountry] = useState('');
  const [number, setNumber] = useState('');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const linkRef = useRef<HTMLTextAreaElement>(null);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const { link, error } = useMemo(() => whatsappLink({ country, number, message }), [country, number, message]);
  const matrix = useMemo(() => (link ? buildMatrix(link, 'M') : null), [link]);

  useEffect(() => {
    setNote('');
    const cv = qrRef.current;
    if (!matrix || !cv) return;
    const px = toPixels(matrix, Math.max(1, Math.floor(256 / (matrix.length + 8))), 4);
    cv.width = px.width; cv.height = px.height;
    cv.getContext('2d')?.putImageData(new ImageData(px.data, px.width, px.height), 0, 0);
  }, [matrix, link]);

  const copy = () => {
    const el = linkRef.current;
    if (!el) return;
    el.focus(); el.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    setNote(ok ? 'Copied.' : 'This browser blocked copying. The link is selected: press Ctrl+C, or Cmd+C on a Mac.');
  };

  return (
    <section data-testid="tool" aria-label="WhatsApp link generator" className={`${panelCls} lg:p-8`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
            <div>
              <label htmlFor="wa-country" className={labelCls}>Country code</label>
              <input id="wa-country" data-testid="wa-country" type="text" inputMode="tel" autoComplete="off" placeholder="91" className={inputCls} value={country} aria-invalid={error ? true : undefined} aria-describedby={error ? 'wa-number-err' : undefined} onInput={(e) => setCountry((e.target as HTMLInputElement).value)} />
            </div>
            <div>
              <label htmlFor="wa-number" className={labelCls}>Phone number</label>
              <input id="wa-number" data-testid="wa-number" type="tel" autoComplete="off" placeholder="98765 43210" className={inputCls} value={number}
                aria-invalid={error ? true : undefined} aria-describedby={error ? 'wa-number-hint wa-number-err' : 'wa-number-hint'} onInput={(e) => setNumber((e.target as HTMLInputElement).value)} />
            </div>
          </div>
          <p id="wa-number-hint" className={hintCls}>Spaces, dashes, brackets and a leading + or 00 are ignored. You can also type the whole number with its country code in the phone box.</p>
          {error && <p id="wa-number-err" data-testid="wa-error" className={errCls}>{error}</p>}
          <div>
            <label htmlFor="wa-message" className={labelCls}>Message (optional)</label>
            <textarea id="wa-message" data-testid="wa-message" rows={4} className={`${inputCls} resize-y`} value={message} onInput={(e) => setMessage((e.target as HTMLTextAreaElement).value)} />
          </div>
        </div>

        <div className="space-y-4">
          <div role="status" aria-live="polite">
            {!link && !error && <p className={hintCls} data-testid="wa-empty">Enter a phone number to build the link.</p>}
            {link && !matrix && <p className={errCls} data-testid="wa-qr-error">The link is too long to fit in a QR code. Shorten the message to get one. The link itself still works.</p>}
            {note && <p className={hintCls} data-testid="wa-note">{note}</p>}
          </div>
          {link && (
            <div>
              <label htmlFor="wa-link" className={labelCls}>Your link</label>
              <textarea id="wa-link" ref={linkRef} data-testid="wa-link" rows={3} readOnly className={`${inputCls} resize-y bg-slate-50`} value={link} />
              <div className="mt-2 flex flex-wrap gap-3">
                <button type="button" data-testid="wa-copy" className={btnPrimary} onClick={copy}>Copy link</button>
                <a data-testid="wa-open" href={link} target="_blank" rel="noopener noreferrer" className={btnSecondary}>Open link</a>
              </div>
            </div>
          )}
          <div className={matrix ? 'space-y-2' : 'hidden'}>
            <p className={hintCls}>The same link as a QR code, to print or show on a screen:</p>
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-4">
              <canvas ref={qrRef} data-testid="wa-qr" role="img" aria-label="QR code of the link" className="size-48 max-w-full [image-rendering:pixelated]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
