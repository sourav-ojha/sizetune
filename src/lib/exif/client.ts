/** The page's side of the metadata reader: starts a worker for one file and always ends it, also when the file keeps it busy for too long. */
import type { Answer } from './exif.worker';
import type { ReadableKind } from './locate';

const TIMEOUT_MS = 15_000;
export type Outcome = Answer | { ok: false; code: 'failed' };

export function readMetadata(file: Blob, kind: ReadableKind): { done: Promise<Outcome>; stop: () => void } {
  let stop = () => {};
  const done = new Promise<Outcome>((resolve) => {
    let worker: Worker | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const end = (o: Outcome) => { clearTimeout(timer); worker?.terminate(); resolve(o); };
    stop = () => end({ ok: false, code: 'failed' });
    timer = setTimeout(stop, TIMEOUT_MS);
    try {
      worker = new Worker(new URL('./exif.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<Answer>) => end(e.data);
      worker.onerror = (e) => { e.preventDefault(); stop(); };
      worker.onmessageerror = stop;
      worker.postMessage({ file, kind });
    } catch { stop(); }
  });
  return { done, stop };
}
