import { ArchiveError, type Listing, type RepackResult, type Source } from './archive';

export type ArchiveJob =
  | { type: 'create'; files: Source[] }
  | { type: 'list'; file: Blob }
  | { type: 'entry'; file: Blob; index: number }
  | { type: 'all'; file: Blob };
export interface ArchiveResults { create: Blob; list: Listing; entry: Blob; all: RepackResult }
export type FromArchiveWorker =
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; result: ArchiveResults[keyof ArchiveResults] }
  | { type: 'error'; kind: ArchiveError['kind']; message: string };

type WorkerLike = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror' | 'onmessageerror'>;
/** The bundler recognises this exact pattern. The worker, and fflate with it, is fetched only when the first job starts. */
const startWorker = (): WorkerLike => new Worker(new URL('./archive.worker.ts', import.meta.url), { type: 'module' });

interface Hooks {
  signal: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  /** Give up when the worker says nothing for this long. Packing one large file is a single step without reports, up to half a minute on a computer and more on a phone. */
  stallMs?: number;
  createWorker?: () => WorkerLike;
}

/**
 * Runs one job in a worker of its own and always ends that worker, so cancelling is immediate and all memory is given back.
 * Rejects with an ArchiveError, or with the signal's reason when cancelled.
 */
export function runArchiveJob<T extends ArchiveJob>(job: T, { signal, onProgress, stallMs = job.type === 'create' || job.type === 'all' ? 300_000 : 60_000, createWorker = startWorker }: Hooks): Promise<ArchiveResults[T['type']]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const broken = (message: string) => new ArchiveError('failed', message);
    let worker: WorkerLike;
    try { worker = createWorker(); } catch { reject(broken('This browser could not start the part that works on ZIP files. Update the browser or try another one.')); return; }
    let timer: ReturnType<typeof setTimeout>;
    const end = (settle: () => void) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      worker.terminate();
      settle();
    };
    const onAbort = () => end(() => reject(signal.reason));
    const watch = () => { clearTimeout(timer); timer = setTimeout(() => end(() => reject(broken('This took too long without any progress, so it was stopped. Try a smaller file.'))), stallMs); };
    signal.addEventListener('abort', onAbort, { once: true });
    const crashed = () => end(() => reject(broken('The part of this page that works on ZIP files could not be loaded or stopped working. Reload the page, or try a smaller file.')));
    worker.onerror = (e: ErrorEvent) => { e.preventDefault?.(); crashed(); };
    worker.onmessageerror = crashed;
    worker.onmessage = (e: MessageEvent<FromArchiveWorker>) => {
      const m = e.data;
      if (m.type === 'progress') { watch(); onProgress?.(m.done, m.total); }
      else if (m.type === 'done') end(() => resolve(m.result as ArchiveResults[T['type']]));
      else end(() => reject(new ArchiveError(m.kind, m.message)));
    };
    watch();
    worker.postMessage(job);
  });
}
