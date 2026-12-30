import type { RefObject } from 'preact';
import Dropzone from '../tool/Dropzone';
import { formatCap } from '../tool/format';
import { MAX_PAGES, MAX_PDF_BYTES, MAX_TOTAL_BYTES } from '../../lib/pdf-pages';

interface Props {
  inputRef: RefObject<HTMLInputElement | null>;
  hasFile: boolean;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}

/** The drop box shared by the four PDF tools: PDFs only, with the caps stated, and the notes for files that were left out. */
export default function PdfDrop({ inputRef, hasFile, multiple = false, disabled, onFiles }: Props) {
  const cap = `Up to ${formatCap(MAX_PDF_BYTES)} and ${MAX_PAGES} pages per PDF${multiple ? `, ${formatCap(MAX_TOTAL_BYTES)} in all` : ''}.`;
  return (
    <Dropzone
      inputRef={inputRef} hasFile={hasFile} capText={cap} disabled={disabled}
      accept="application/pdf,.pdf" supportedText="Supported: PDF files." noun="PDF"
      dropText={multiple ? 'Drag and drop PDFs here' : 'Drag and drop a PDF here'}
      againText={multiple ? 'Add more PDFs' : undefined}
      onPick={(f) => onFiles([f])}
      onPickMany={multiple ? onFiles : undefined}
    />
  );
}

/** Notes about files that were left out, announced to screen readers as they appear. */
export function PdfMessages({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" data-testid="messages" className="space-y-1 rounded-lg border border-amber-500 bg-amber-50 p-3 text-amber-950">
      {messages.map((m) => <li key={m}>{m}</li>)}
    </ul>
  );
}
