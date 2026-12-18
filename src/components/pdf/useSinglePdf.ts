import { useRef, useState } from 'preact/hooks';
import { PickError, readPdfFile, usePdfIntake } from './intake';

export interface Loaded { file: File; pageCount: number }

/** The state the three one-PDF tools share: the chosen file and its page count, the note when a file is refused, and the drop-box wiring. */
export function useSinglePdf(onChange: () => void) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState(false);
  const busyRef = useRef(false);
  const accept = async (files: File[]) => {
    const f = files[0];
    if (!f || busyRef.current) return;
    busyRef.current = true; setReading(true);
    try {
      const { pageCount } = await readPdfFile(f);
      setLoaded({ file: f, pageCount }); setMessages([]); onChange();
      setStatus(`${f.name} added: ${pageCount} page${pageCount === 1 ? '' : 's'}.`);
    } catch (e) { onChange(); setMessages([e instanceof PickError ? e.message : `${f.name}: could not be read. It may be damaged.`]); }
    finally { busyRef.current = false; setReading(false); }
  };
  const inputRef = usePdfIntake((fs) => { void accept(fs); });
  return { loaded, messages, status, setStatus, reading, accept, inputRef };
}
