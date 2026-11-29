// Consent-gated ad loader. Runs ONLY on guide pages that carry an ad slot (see src/components/AdSlot.astro).
// Order: Google's consent tool first -> read the IAB TCF consent state -> only then load the AdSense tag.
// Any failure (consent tool blocked/slow, consent declined, ad script blocked) leaves the slot hidden and the page unchanged.
const TCF_WAIT_MS = 8000;

type TcData = { gdprApplies?: boolean; eventStatus?: string; listenerId?: number; purpose?: { consents?: Record<string, boolean> } };
type Tcf = (cmd: string, version: number, cb: (d: TcData, ok: boolean) => void, id?: number) => void;
const w = window as unknown as { __tcfapi?: Tcf; adsbygoogle?: unknown[] };

function addScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.async = true; s.src = src; s.crossOrigin = 'anonymous';
    s.onload = () => resolve(); s.onerror = () => reject(new Error('blocked'));
    document.head.appendChild(s);
  });
}

function onConsentResolved(): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const poll = () => {
      const api = w.__tcfapi;
      if (typeof api !== 'function') { if (Date.now() - started > TCF_WAIT_MS) resolve(false); else setTimeout(poll, 100); return; }
      api('addEventListener', 2, (d, ok) => {
        if (!ok || (d.eventStatus !== 'tcloaded' && d.eventStatus !== 'useractioncomplete')) return;
        if (d.listenerId !== undefined) api('removeEventListener', 2, () => {}, d.listenerId);
        resolve(d.gdprApplies === false || d.purpose?.consents?.['1'] === true);
      });
    };
    poll();
  });
}

async function start() {
  const box = document.querySelector<HTMLElement>('[data-ad-box]');
  const client = box?.dataset.client;
  if (!box || !client) return;
  try {
    await addScript(`https://fundingchoicesmessages.google.com/i/${client.replace(/^ca-/, '')}?ers=1`);
    if (!(await onConsentResolved())) return;
    await addScript(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`);
    box.hidden = false;
    (w.adsbygoogle = w.adsbygoogle || []).push({});
  } catch { /* consent tool or ad script unavailable: no ads, page keeps working */ }
}
void start();
