// What the page and the worker of the ZIP tool share: limits, names and messages. No compression code here, so the page can import it.
import { uniqueNames } from './zip';

const MB = 1024 * 1024;

/**
 * Limits of the ZIP tool, all in one place (FEATURE-049 FR-9). Conservative starting values, not yet tried on real phones.
 * A header can claim anything, so extraction also counts the bytes that really come out (archive-engine.ts).
 */
export const ZIP_LIMITS = {
  /** Files and folders in one archive. */
  maxEntries: 1000,
  /** The same with the hidden helper files of macOS, which are not listed. All other checks cover those too. */
  maxRawEntries: 3000,
  maxEntryBytes: 100 * MB,
  /** All files of an archive together, unpacked. */
  maxTotalBytes: 300 * MB,
  /** Unpacked size divided by packed size, per file. */
  maxRatio: 100,
  /** What can be added: the ZIP itself, or the files to pack together. */
  maxInputBytes: 300 * MB,
  /** The archive's own list of files. A normal list of 1,000 files takes about 0.2 MB. */
  maxDirectoryBytes: 4 * MB,
  /** Time the decompressor may take: this much, plus an allowance for every MB read and written. Ordinary data needs a small part of it; crafted data can need hours. */
  maxUnpackMs: 5000,
  maxUnpackMsPerMb: 500,
  /** The most one small step of it counts for. A phone that sleeps in the middle of a step costs only this much; crafted data is slow in every step. */
  maxStepMs: 1000,
};
export type ZipLimits = typeof ZIP_LIMITS;

export const formatMb = (bytes: number): string => `${Math.round(bytes / MB)} MB`;
export const formatCount = (n: number): string => n.toLocaleString('en-US');

/** `refused`: a limit or an unsupported kind of archive. `failed`: broken data or a problem while working. `file`: only one file of the archive is bad. The message is shown as it is. */
export class ArchiveError extends Error {
  constructor(readonly kind: 'refused' | 'failed' | 'file', message: string) { super(message); }
}

export interface ListedEntry { name: string; size: number; /** Why this file cannot be downloaded; null when it can. */ problem: string | null }
export interface Listing { entries: ListedEntry[]; folders: number; /** Helper files of macOS that were left out of `entries`. */ hidden: number }
export interface RepackResult { blob: Blob; count: number; failed: Array<{ index: number; message: string }> }
export interface Source { name: string; file: Blob }

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
// Control characters, line separators, characters without any width and marks that change the reading direction ("photo[RLO]gpj.exe" would show as "photoexe.jpg").
// Joiners stay, because Indian scripts and emoji need them.
const INVISIBLE = /[\p{Cc}\u00ad\u061c\u200b\u2060\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/gu;
const MAX_NAME_BYTES = 200; // file systems accept 255; the rest is room for a "-2" suffix
const enc = new TextEncoder();

/** Without spaces and dots at the end. A loop, because /[\s.]+$/ takes minutes on a hostile name full of spaces. */
function trimTail(s: string): string {
  let end = s.length;
  while (end > 0 && /[\s.]/.test(s[end - 1])) end--;
  return s.slice(0, end);
}

/** A name that is safe to show and to save on any system: the last part of the path, without characters that some system refuses. */
export function safeName(raw: string): string {
  let name = (raw.split(/[\\/]/).filter(Boolean).pop() ?? '').normalize('NFC').replace(INVISIBLE, '').replace(/[<>:"|?*]/g, '_').replace(/\.{2,}/g, '.').trimStart();
  name = trimTail(name);
  if (enc.encode(name).length > MAX_NAME_BYTES) {
    const ext = /\.[^.\s]{1,15}$/.exec(name)?.[0] ?? '';
    const room = MAX_NAME_BYTES - enc.encode(ext).length;
    const stem = [...name.slice(0, name.length - ext.length)].slice(0, room);
    while (enc.encode(stem.join('')).length > room) stem.pop();
    name = trimTail(stem.join('')) + ext;
  }
  if (RESERVED.test(name)) name = `_${name}`;
  return name || 'file';
}

/** Safe names for a whole archive, no two alike. */
export const archiveNames = (raw: string[]): string[] => uniqueNames(raw.map(safeName));

/** Which of the picked files fit beside the ones already there, and one short note per reason for those left out. Decided from sizes alone, before anything is read. */
export function fitFiles<T extends { size: number }>(have: T[], picked: T[], limits: ZipLimits = ZIP_LIMITS): { fit: T[]; notes: string[] } {
  const fit: T[] = [];
  let total = have.reduce((n, f) => n + f.size, 0);
  let [large, overTotal, overCount] = [0, 0, 0];
  for (const f of picked) {
    if (f.size > limits.maxInputBytes) overTotal++; // over both caps: name the one no ZIP can hold
    else if (f.size > limits.maxEntryBytes) large++;
    else if (have.length + fit.length >= limits.maxEntries) overCount++;
    else if (total + f.size > limits.maxInputBytes) overTotal++;
    else { fit.push(f); total += f.size; }
  }
  const left = (n: number) => `${formatCount(n)} file${n === 1 ? ' was' : 's were'} left out:`;
  const notes: string[] = [];
  if (large) notes.push(`${left(large)} larger than ${formatMb(limits.maxEntryBytes)}, the limit for one file.`);
  if (overTotal) notes.push(`${left(overTotal)} a ZIP made here can hold ${formatMb(limits.maxInputBytes)} in all.`);
  if (overCount) notes.push(`${left(overCount)} a ZIP made here can hold ${formatCount(limits.maxEntries)} files.`);
  return { fit, notes };
}
