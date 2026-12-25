/** Module worker of the ZIP tool. It does one job; the client ends it when the job is done, cancelled or stuck. */
import { ArchiveError } from './archive';
import type { ArchiveJob, FromArchiveWorker } from './archive-client';
import { createArchive, extractAll, extractEntry, isMemoryError, openArchive } from './archive-engine';

interface Scope { onmessage: ((e: MessageEvent<ArchiveJob>) => void) | null; postMessage(m: FromArchiveWorker): void }
const scope = self as unknown as Scope;

/** Reports at most ten times a second, whatever the size of the pieces. */
function counter(total: number) {
  let done = 0;
  let last = 0;
  return (n: number) => {
    done += n;
    const now = Date.now();
    if (now - last < 100) return;
    last = now;
    scope.postMessage({ type: 'progress', done, total });
  };
}

async function run(job: ArchiveJob) {
  if (job.type === 'create') return createArchive(job.files, counter(job.files.reduce((n, f) => n + f.file.size, 0)));
  const archive = await openArchive(job.file);
  if (job.type === 'list') return { folders: archive.folders, hidden: archive.hidden, entries: archive.entries.map(({ name, size, problem }) => ({ name, size, problem })) };
  if (job.type === 'entry') return extractEntry(job.file, archive.entries[job.index], counter(archive.entries[job.index].size));
  return extractAll(job.file, archive, counter(2 * archive.entries.reduce((n, x) => n + (x.problem ? 0 : x.size), 0)));
}

function describe(e: unknown): { kind: ArchiveError['kind']; message: string } {
  if (e instanceof ArchiveError) return { kind: e.kind, message: e.message };
  if (isMemoryError(e)) return { kind: 'failed', message: 'The browser ran out of memory. Close other tabs, or use a smaller file.' };
  if (e instanceof DOMException) return { kind: 'failed', message: 'A file could not be read. It may have been moved or changed, or it may be a folder. Add it again.' };
  return { kind: 'failed', message: 'Something went wrong while working on the files. Nothing was saved.' };
}

scope.onmessage = async (e) => {
  try { scope.postMessage({ type: 'done', result: await run(e.data) }); }
  catch (err) { scope.postMessage({ type: 'error', ...describe(err) }); }
};
