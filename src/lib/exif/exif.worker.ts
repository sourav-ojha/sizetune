/** Reads the metadata of one file and answers once. The page starts it when a file is added, so exifr is not downloaded before that. */
import { ExifError, locateExif, type ReadableKind } from './locate';
import { readTags } from './read-tags';
import type { FileReport } from './report';

export type Answer = { ok: true; report: FileReport } | { ok: false; code: ExifError['code'] };
interface Scope { onmessage: ((e: MessageEvent<{ file: Blob; kind: ReadableKind }>) => void) | null; postMessage(m: Answer): void }
const scope = self as unknown as Scope;

scope.onmessage = async ({ data }) => {
  try {
    const { width, height, tiff } = await locateExif(data.file, data.kind);
    scope.postMessage({ ok: true, report: { width, height, exif: tiff && await readTags(tiff) } });
  } catch (e) {
    scope.postMessage({ ok: false, code: e instanceof ExifError ? e.code : 'damaged' });
  }
};
