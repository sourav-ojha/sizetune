// Notepad storage rules (FEATURE-071). The browser storage object is passed in, so this file never names it and the
// privacy scan can allow exactly one chunk (the notepad component) to touch it.

export const NOTE_KEY = 'sizetune-notepad';
export const NOTE_LIMIT = 100_000;

/** The minimum of the storage interface this file needs. */
export interface NoteStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export const clampNote = (text: string) => (text.length > NOTE_LIMIT ? text.slice(0, NOTE_LIMIT) : text);

export function loadNote(store: NoteStore | null): string {
  try { return clampNote(store?.getItem(NOTE_KEY) ?? ''); } catch { return ''; }
}
/** true when the text was written, false when storage is missing, blocked or full. */
export function saveNote(store: NoteStore | null, text: string): boolean {
  if (!store) return false;
  try { store.setItem(NOTE_KEY, clampNote(text)); return true; } catch { return false; }
}
export function clearNote(store: NoteStore | null): boolean {
  if (!store) return false;
  try { store.removeItem(NOTE_KEY); return true; } catch { return false; }
}
