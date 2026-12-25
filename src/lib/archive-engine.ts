// Reads and writes ZIP files with fflate. Runs in archive.worker.ts, never on the page.
//
// A ZIP is hostile input. The reader trusts only the archive's central directory, checks it as a whole before anything is unpacked,
// and then holds every file to it: the local header must agree, the data must stay in its own place, and the bytes that come out are
// counted against the declared size, which itself had to pass the limits. No loop and no buffer grows with a number read from a header
// before that number has been compared with a limit or with the real size of the file.
import { Inflate, Zip, deflateSync, type ZipInputFile } from 'fflate';
import { crc32 } from './zip';
import { ArchiveError, ZIP_LIMITS, archiveNames, formatCount, formatMb, type ListedEntry, type Listing, type RepackResult, type Source, type ZipLimits } from './archive';

export interface Entry extends ListedEntry {
  method: number;
  flags: number;
  crc: number;
  packed: number;
  /** Where the local header starts, and where the next entry (or the central directory) does. */
  start: number;
  end: number;
  rawName: Uint8Array;
}
export interface Archive extends Listing { entries: Entry[] }

/** Called with the number of bytes handled since the last call. */
type OnBytes = (n: number) => void;

const READ = 1024 * 1024; // bytes read from the disk at a time
const PUSH = 4 * 1024; // bytes given to the decompressor at a time: at most about 4 MB can come out of one step, and crafted data is caught after few
const IDLE = 128 * 1024; // more than any deflate block needs before it produces output
const U32 = 0xffffffff;

const refused = (m: string) => new ArchiveError('refused', m);
const failed = (m: string) => new ArchiveError('failed', m);
const badFile = (m: string) => new ArchiveError('file', m);
const DAMAGED_ARCHIVE = 'This ZIP is damaged or incomplete, or has other data after its end. If you downloaded it, try downloading it again.';
const DAMAGED_ENTRY = 'This file is damaged inside the ZIP, so it was left out.';
const ZIP64 = 'This is a ZIP64 archive, which is not supported here. The format is meant for very large archives, but some programs use it for small ones too. The unzip tool of your computer can probably open it.';
const ENCRYPTED = 'This archive is password protected, which is not supported here. Open it with an app that can ask for the password.';

async function read(file: Blob, from: number, to: number): Promise<Uint8Array> {
  const b = new Uint8Array(await file.slice(from, to).arrayBuffer());
  if (b.length !== to - from) throw failed(DAMAGED_ARCHIVE);
  return b;
}
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

// The encoding of a ZIP that does not say it uses UTF-8 (many programs write UTF-8 all the same, so that is tried first).
const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';

function decodeName(raw: Uint8Array, utf8: boolean): string {
  if (utf8) return new TextDecoder().decode(raw);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch { return Array.from(raw, (b) => (b < 128 ? String.fromCharCode(b) : CP437[b - 128])).join(''); }
}

/** Collects output. Full pieces become Blobs, which the browser can keep outside the memory of this page. */
class Output {
  private blobs: Blob[] = [];
  private open: Uint8Array[] = [];
  private held = 0;
  add(chunk: Uint8Array) {
    if (!chunk.length) return;
    this.open.push(chunk);
    this.held += chunk.length;
    if (this.held >= 8 * READ) this.flush();
  }
  private flush() { this.blobs.push(new Blob(this.open as BlobPart[])); this.open = []; this.held = 0; }
  finish(type: string): Blob { this.flush(); return new Blob(this.blobs, { type }); }
}

// What macOS adds beside the real files: "._name" companions in a __MACOSX folder, and .DS_Store. Anything else in that folder is listed.
const HELPER = /^__MACOSX\/(.*\/)?\._[^/]+$|(^|\/)\.DS_Store$/;

/** Reads the list of files and checks the archive as a whole. Nothing is unpacked. */
export async function openArchive(file: Blob, limits: ZipLimits = ZIP_LIMITS): Promise<Archive> {
  if (file.size > limits.maxInputBytes) throw refused(`This ZIP is larger than ${formatMb(limits.maxInputBytes)}, the most this page can open.`);

  // The end record is the last thing in the file, followed only by a comment whose length it states. It has to fit exactly: anything
  // looser could pick up the end of a ZIP that is stored inside this one. Some programs fill the file up with zeros after it. That is
  // accepted only when the archive starts at the first byte, which a ZIP inside another one never does.
  const tailAt = Math.max(0, file.size - 22 - 0xffff);
  const tail = await read(file, tailAt, file.size);
  const t = view(tail);
  const findEnd = (from: number) => {
    let at = tail.length - 22;
    while (at >= 0) {
      const end = at + 22 + t.getUint16(at + 20, true);
      if (t.getUint32(at, true) === 0x06054b50 && end >= from && end <= tail.length) break;
      at--;
    }
    return at;
  };
  let e = findEnd(tail.length);
  const padded = e < 0;
  if (padded) {
    let last = tail.length;
    while (last > 0 && !tail[last - 1]) last--;
    e = findEnd(last);
  }
  if (e < 0) {
    const head = await read(file, 0, Math.min(2, file.size));
    throw failed(head[0] === 0x50 && head[1] === 0x4b ? DAMAGED_ARCHIVE : 'This is not a valid ZIP file.');
  }
  const [disk, dirDisk, onDisk, count] = [4, 6, 8, 10].map((o) => t.getUint16(e + o, true));
  const [dirSize, dirOffset] = [t.getUint32(e + 12, true), t.getUint32(e + 16, true)];
  if ((e >= 20 && t.getUint32(e - 20, true) === 0x07064b50) || count === 0xffff || dirSize === U32 || dirOffset === U32) throw refused(ZIP64);
  if (disk || dirDisk || onDisk !== count) throw refused('This ZIP is split into several parts, which is not supported here.');
  const tooMany = () => refused(`This ZIP holds more than ${formatCount(limits.maxEntries)} files and folders, the most this page can open.`);
  // macOS adds a hidden companion to every file, so the raw number may be higher; the files that count are counted below.
  const tooManyRaw = () => refused(`This ZIP lists more than ${formatCount(limits.maxRawEntries)} entries, the most this page can read.`);
  if (count > limits.maxRawEntries) throw tooManyRaw();
  if (dirSize > limits.maxDirectoryBytes) throw refused(`The list of files in this ZIP is larger than ${formatMb(limits.maxDirectoryBytes)}, the most this page can read.`);
  const dirAt = tailAt + e - dirSize;
  const shift = dirAt - dirOffset; // bytes put in front of the archive, as in a self-extracting file
  if (dirAt < 0 || shift < 0 || (padded && shift)) throw failed(DAMAGED_ARCHIVE);

  const dir = await read(file, dirAt, dirAt + dirSize);
  const d = view(dir);
  const all: Entry[] = [];
  for (let p = 0; p < dir.length;) {
    if (all.length === limits.maxRawEntries) throw tooManyRaw();
    if (p + 46 > dir.length || d.getUint32(p, true) !== 0x02014b50) throw failed(DAMAGED_ARCHIVE);
    const nameEnd = p + 46 + d.getUint16(p + 28, true);
    const next = nameEnd + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (next > dir.length) throw failed(DAMAGED_ARCHIVE);
    const [packed, size, start] = [20, 24, 42].map((o) => d.getUint32(p + o, true));
    if (packed === U32 || size === U32 || start === U32) throw refused(ZIP64);
    all.push({
      name: '', problem: null, flags: d.getUint16(p + 8, true), method: d.getUint16(p + 10, true), crc: d.getUint32(p + 16, true),
      packed, size, start: start + shift, end: dirAt, rawName: dir.subarray(p + 46, nameEnd),
    });
    p = next;
  }
  const labels = all.map((x) => decodeName(x.rawName, (x.flags & 0x800) !== 0));
  // A name that ends in a slash is a folder only when nothing is stored for it (2 bytes are an empty deflate stream).
  const isFolder = labels.map((n, i) => /[\\/]$/.test(n) && all[i].size === 0 && all[i].packed <= 2);
  const isHidden = labels.map((n, i) => (isFolder[i] ? n.startsWith('__MACOSX/') : HELPER.test(n)));
  if (isHidden.filter((h) => !h).length > limits.maxEntries) throw tooMany();
  if (all.length !== count) throw failed(DAMAGED_ARCHIVE);
  if (!count) throw failed('This ZIP is empty.');

  // Every entry needs its own stretch of the file. Shared data is how a small archive can unpack to a huge one.
  const placed = [...all].sort((a, b) => a.start - b.start);
  placed.forEach((x, i) => {
    if (i + 1 < placed.length) x.end = placed[i + 1].start;
    if (x.start + 30 + x.rawName.length + x.packed > x.end) throw refused('Files overlap inside this ZIP. That is a sign of a damaged or harmful archive, so it was not opened.');
  });

  const total = all.reduce((n, x) => n + x.size, 0);
  if (total > limits.maxTotalBytes) throw refused(`The files in this ZIP unpack to more than ${formatMb(limits.maxTotalBytes)}, the most this page can open.`);

  const isFile = labels.map((_, i) => !isHidden[i] && !isFolder[i]);
  const entries = all.filter((_, i) => isFile[i]);
  if (!entries.length) throw failed('This ZIP holds no files, only folders or hidden system files.');
  const encrypted = (x: Entry) => (x.flags & 0x2041) !== 0 || x.method === 99;
  if (entries.every(encrypted)) throw refused(ENCRYPTED);
  const names = archiveNames(labels.filter((_, i) => isFile[i]));
  entries.forEach((x, i) => {
    x.name = names[i];
    x.problem = encrypted(x) ? 'Password protected, which is not supported here.'
      : x.method !== 0 && x.method !== 8 ? 'Packed with a compression method that is not supported here.'
      : x.size > limits.maxEntryBytes ? `Refused: larger than ${formatMb(limits.maxEntryBytes)}, the limit for one file.`
      : x.size > x.packed * limits.maxRatio ? `Refused: unpacks to more than ${limits.maxRatio} times its packed size, the limit for one file. Harmful ZIPs do this.`
      : x.method === 0 && x.size !== x.packed ? DAMAGED_ENTRY : null;
  });
  return {
    entries,
    folders: isFolder.filter((f, i) => f && !isHidden[i]).length,
    hidden: isHidden.filter((h, i) => h && !isFolder[i]).length,
  };
}

/** Time and bytes of the decompressor over a whole job. */
interface Work { ms: number; bytes: number }

/** Unpacks one file, sending its bytes to `emit` piece by piece. Throws an ArchiveError when the file is not what the archive says it is. */
async function unpack(file: Blob, x: Entry, emit: (chunk: Uint8Array) => void, work: Work, limits: ZipLimits): Promise<void> {
  if (x.problem) throw badFile(x.problem);
  const h = await read(file, x.start, x.start + 30 + x.rawName.length);
  const v = view(h);
  const from = x.start + h.length + v.getUint16(28, true);
  const same = v.getUint32(0, true) === 0x04034b50 && v.getUint16(8, true) === x.method && !(v.getUint16(6, true) & 1)
    && v.getUint16(26, true) === x.rawName.length && x.rawName.every((b, i) => b === h[30 + i]);
  if (!same || from + x.packed > x.end) throw badFile(DAMAGED_ENTRY);

  let size = 0;
  let crc = 0;
  const take = (chunk: Uint8Array) => {
    if (!chunk.length) return; // no output is no progress
    if (size + chunk.length > x.size) throw badFile('Refused: unpacks to more than the ZIP says it does. Harmful ZIPs do this, so it was stopped.');
    size += chunk.length;
    crc = crc32(chunk, crc);
    emit(chunk);
  };
  const inflate = x.method === 8 && x.packed > 0 ? new Inflate(take) : null;
  let idle = 0;
  for (let at = 0; at < x.packed; at += READ) {
    const block = await read(file, from + at, from + Math.min(at + READ, x.packed));
    if (!inflate) { take(block); continue; }
    for (let p = 0; p < block.length; p += PUSH) {
      const part = block.subarray(p, p + PUSH);
      const before = size;
      const began = performance.now();
      let thrown: unknown;
      try { inflate.push(part, at + p + part.length === x.packed); } catch (err) { thrown = err; }
      // Counted before anything else, so a thousand files that each fail slowly still add up.
      work.ms += Math.min(performance.now() - began, limits.maxStepMs);
      work.bytes += part.length + size - before;
      if (work.ms > limits.maxUnpackMs + (work.bytes / READ) * limits.maxUnpackMsPerMb) throw refused('Stopped: this ZIP takes far too long to unpack for its size. Harmful ZIPs do this.');
      if (thrown) throw thrown instanceof ArchiveError || isMemoryError(thrown) ? thrown : badFile(DAMAGED_ENTRY); // whatever the decompressor throws on bad data
      idle = size > before ? 0 : idle + part.length;
      if (idle > IDLE) throw badFile(DAMAGED_ENTRY); // data that leads nowhere, or bytes after the end of the stream
    }
  }
  if (size !== x.size || crc !== x.crc) throw badFile(DAMAGED_ENTRY);
}

export const isMemoryError = (e: unknown): boolean => e instanceof Error && /alloc|out of memory/i.test(e.message);

/** One file. The type is generic on purpose, so a browser saves an .html or .svg from an archive instead of showing it on this site. */
export async function extractEntry(file: Blob, x: Entry, onBytes?: OnBytes, limits = ZIP_LIMITS, work: Work = { ms: 0, bytes: 0 }): Promise<Blob> {
  const out = new Output();
  await unpack(file, x, (c) => { out.add(c); onBytes?.(c.length); }, work, limits);
  return out.finish('application/octet-stream');
}

// Already compressed: deflate would cost time and gain nothing. They are written as plain blocks.
const COMPRESSED = /\.(jpe?g|png|gif|webp|avif|heic|mp[34]|m4[av]|mov|mkv|webm|zip|7z|rar|gz|docx|xlsx|pptx|epub|apk)$/i;

/**
 * Compresses one file and unpacks the result again before it is used, so that a ZIP called ready is one that can be opened. Level 0
 * writes plain blocks and is the fallback. One call with the whole file, not fflate's streaming `Deflate`: in 0.8.3 that one searches for
 * repeats in its still empty (all zero) window as well, so some files that begin with zeros point to data before their own start.
 */
export function pack(data: Uint8Array, level: 0 | 6, deflate: typeof deflateSync = deflateSync): ReturnType<typeof deflateSync> {
  for (const l of level ? [level, 0] as const : [level]) {
    const packed = deflate(data, { level: l });
    if (readsBack(packed, data)) return packed;
  }
  throw failed('A file could not be packed correctly, so no ZIP was made. Remove the file you added last and try again.');
}

function readsBack(packed: Uint8Array, data: Uint8Array): boolean {
  let at = 0;
  let same = true;
  const inflate = new Inflate((chunk) => {
    same &&= at + chunk.length <= data.length;
    for (let i = 0; same && i < chunk.length; i++) same = chunk[i] === data[at + i];
    at += chunk.length;
  });
  try {
    for (let p = 0; same && p < packed.length; p += PUSH) inflate.push(packed.subarray(p, p + PUSH), p + PUSH >= packed.length);
  } catch (e) {
    if (isMemoryError(e)) throw e;
    return false;
  }
  return same && at === data.length;
}

/** Writes a ZIP file by file, with one file (at most ZIP_LIMITS.maxEntryBytes) in memory at a time. */
function zipWriter() {
  const out = new Output();
  const zip = new Zip((err, chunk) => { if (err) throw err; out.add(chunk); });
  return {
    async add(name: string, file: Blob, modified: number | undefined, onBytes?: OnBytes) {
      const data = new Uint8Array(await file.arrayBuffer());
      const item: ZipInputFile = { filename: name, size: data.length, crc: crc32(data), compression: 8 };
      const year = modified === undefined ? 0 : new Date(modified).getFullYear();
      if (year >= 1980 && year < 2100) item.mtime = modified; // the years a ZIP can store
      const packed = pack(data, COMPRESSED.test(name) ? 0 : 6);
      zip.add(item);
      item.ondata!(null, packed, true);
      onBytes?.(data.length);
    },
    finish() { zip.end(); return out.finish('application/zip'); },
  };
}

/** Packs files into a ZIP. Names must be safe and unique already (archiveNames). */
export async function createArchive(files: Source[], onBytes?: OnBytes): Promise<Blob> {
  const zip = zipWriter();
  for (const { name, file } of files) await zip.add(name, file, file instanceof File ? file.lastModified : undefined, onBytes);
  return zip.finish();
}

/** Every file that can be read, in a new ZIP without folders. Files that turn out to be bad are left out and reported; `count` is 0 when all are. Each byte is counted twice: unpacked, then packed. */
export async function extractAll(file: Blob, archive: Archive, onBytes?: OnBytes): Promise<RepackResult> {
  const zip = zipWriter();
  const failures: RepackResult['failed'] = [];
  const work: Work = { ms: 0, bytes: 0 };
  let count = 0;
  for (const [index, x] of archive.entries.entries()) {
    if (x.problem) continue;
    let data: Blob;
    try { data = await extractEntry(file, x, onBytes, ZIP_LIMITS, work); } catch (e) {
      if (!(e instanceof ArchiveError && e.kind === 'file')) throw e;
      failures.push({ index, message: e.message });
      continue;
    }
    await zip.add(x.name, data, undefined, onBytes);
    count++;
  }
  return { blob: zip.finish(), count, failed: failures };
}
