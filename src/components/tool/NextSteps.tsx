import { useEffect, useRef, useState } from 'preact/hooks';
import { btnSecondary, focusRing } from './ui';

export interface NextTool { href: string; title: string }

/** Title and public address of this page: the only things that are ever shared (never the file, its name or the settings). */
const pageLink = () => ({ title: document.title, url: document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href ?? location.origin + location.pathname });

/** What to do after a download: two related tools, and Share for this page (FEATURE-080). */
export default function NextSteps({ tools }: { tools: NextTool[] }) {
  const [address, setAddress] = useState('');
  const [press, setPress] = useState(0); // counts presses, so a second press copies again
  const [said, setSaid] = useState('');
  const field = useRef<HTMLInputElement>(null);

  const share = async () => {
    const link = pageLink();
    if (typeof navigator.share === 'function') {
      try { await navigator.share(link); return; } catch (e) {
        if ((e as { name?: string } | null)?.name === 'AbortError') return; // the person closed the share sheet
      }
    }
    setAddress(link.url);
    setPress((n) => n + 1);
  };

  // Without a share sheet the address is shown in a field and copied from there through a selection. The site does not use the clipboard API.
  useEffect(() => {
    const el = field.current;
    if (!press || !el) return;
    el.focus({ preventScroll: true });
    el.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    setSaid(ok ? 'Page address copied.' : 'Copy this address:');
  }, [press]);

  return (
    <div data-testid="next-steps" className="flex flex-col gap-2 border-t border-slate-300 pt-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
      {tools.length > 0 && <span className="font-semibold">Next:</span>}
      {tools.map((t) => <a key={t.href} href={t.href} className={`inline-flex min-h-11 items-center font-medium text-teal-800 underline underline-offset-4 ${focusRing}`}>{t.title}</a>)}
      <button type="button" data-testid="share" className={`${btnSecondary} sm:ml-auto`} onClick={() => void share()}>Share this page</button>
      {/* Exists only after Share fell back to copying, so the result panel has no live region of its own next to the tool's. */}
      {address && (
        <div className="sm:basis-full">
          <span role="status" data-testid="share-status">{said}</span>
          <input ref={field} data-testid="share-address" readOnly aria-label="Address of this page" value={address} className={`mt-1 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3 text-slate-900 ${focusRing}`} />
        </div>
      )}
    </div>
  );
}
