import { useEffect, useRef } from 'preact/hooks';
import { formatCap } from '../tool/format';
import { MAX_PDF_BYTES, PROCESS_FAILED, PdfError, inspectPdf } from '../../lib/pdf-pages';

/** A file that cannot be used; the message names it and is shown as it is. */
export class PickError extends Error {}

/** Checks the size cap, then reads the PDF to count its pages; throws a `PickError` naming the file when it is not usable. */
export async function readPdfFile(file: File): Promise<{ pageCount: number }> {
  if (file.size > MAX_PDF_BYTES) throw new PickError(`${file.name}: larger than ${formatCap(MAX_PDF_BYTES)}. Choose a smaller PDF.`);
  try { return await inspectPdf(new Uint8Array(await file.arrayBuffer()), file.name); }
  catch (e) { throw new PickError(e instanceof PdfError ? e.message : `${file.name}: could not be read. It may be damaged.`); }
}

/** The text to show for anything that went wrong while making a result. */
export const failText = (e: unknown): string => (e instanceof PickError || e instanceof PdfError ? e.message : PROCESS_FAILED);

/** The file name without its ".pdf", for naming what the tool makes. */
export const stem = (name: string): string => name.replace(/\.pdf$/i, '') || 'document';

/**
 * Picks up files chosen before the island hydrated (the input is server-rendered), and stops a file dropped outside the box from
 * navigating the tab to it. `onFiles` is read at call time, so it may close over the latest state.
 */
export function usePdfIntake(onFiles: (files: File[]) => void) {
  const inputRef = useRef<HTMLInputElement>(null);
  const handler = useRef(onFiles);
  handler.current = onFiles;
  useEffect(() => {
    const el = inputRef.current;
    const list = el?.files ? Array.from(el.files) : [];
    if (el && list.length) { handler.current(list); el.value = ''; }
    const guard = (e: DragEvent) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => { window.removeEventListener('dragover', guard); window.removeEventListener('drop', guard); };
  }, []);
  return inputRef;
}
