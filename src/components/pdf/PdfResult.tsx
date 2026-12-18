import { useEffect, useRef, useState } from 'preact/hooks';
import { formatSize } from '../tool/format';
import { btnPrimary, hintCls } from '../tool/ui';

export interface PdfOut { url: string; filename: string; bytes: number; pages: number; parts?: number; note?: string }

/** Holds the one result a tool has made. A new Blob URL replaces the old one, and the old one is revoked, as is the last one on unmount. */
export function useOutput() {
  const [out, setOut] = useState<PdfOut | null>(null);
  const ref = useRef<PdfOut | null>(null);
  ref.current = out;
  useEffect(() => () => { if (ref.current) URL.revokeObjectURL(ref.current.url); }, []);
  const clear = () => { if (ref.current) URL.revokeObjectURL(ref.current.url); setOut(null); };
  const set = (data: Uint8Array, mime: string, o: Omit<PdfOut, 'url' | 'bytes'>) => {
    if (ref.current) URL.revokeObjectURL(ref.current.url);
    const blob = new Blob([data as BlobPart], { type: mime });
    const next = { ...o, url: URL.createObjectURL(blob), bytes: blob.size };
    setOut(next);
    return next;
  };
  return { out, set, clear };
}

/** "Your PDF is ready" with the page count and size, and the download link. */
export default function PdfResult({ out, what = 'PDF' }: { out: PdfOut; what?: string }) {
  return (
    <div data-testid="pdf-result" className="space-y-3 rounded-xl border border-teal-700 bg-teal-50 p-4">
      <h3 className="text-lg font-semibold text-slate-950">Your {what} is ready</h3>
      <p className="text-slate-900" data-testid="pdf-summary">
        <span data-testid="pdf-pages">{out.pages} page{out.pages === 1 ? '' : 's'}</span>
        {out.parts !== undefined && <>{' in '}<span data-testid="pdf-parts">{out.parts} file{out.parts === 1 ? '' : 's'}</span></>}
        {', '}<span data-testid="pdf-size" data-bytes={out.bytes}>{formatSize(out.bytes)}</span>.
      </p>
      {out.note && <p className={hintCls}>{out.note}</p>}
      <a data-testid="pdf-download" className={btnPrimary} href={out.url} download={out.filename}>Download {out.filename}</a>
    </div>
  );
}
