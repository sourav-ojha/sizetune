export interface ZipFile { name: string; data: Uint8Array }

/** Keeps only the last path segment, so a file name cannot place itself outside the archive's top folder. */
const base = (n: string): string => n.split(/[\\/]/).pop() || 'file';

/** Safe, unique names for a batch: a repeated name gets -2, -3 ... before the extension, and no name is ever handed out twice. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((raw) => {
    const name = base(raw);
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${stem}-${n}${ext}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

/** Standard CRC-32 (the checksum ZIP stores for every file). Pass the result for the bytes before `data` to continue from there. */
export function crc32(data: Uint8Array, before = 0): number {
  let c = ~before;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * One ZIP with every file stored, not compressed (the pictures inside are already compressed). A small writer of our own, about a
 * kilobyte on the wire, because the images in a batch gain nothing from deflate and this keeps the tool pages light. Names are UTF-8.
 * No ZIP64: it refuses more than 65,535 files or 4 GB, far beyond what a batch holds.
 */
export function makeZip(files: ZipFile[]): Uint8Array {
  return joinParts(zipParts(files.map((f) => ({ name: f.name, parts: [f.data] }))));
}

/** One buffer with every part in order. */
export function joinParts(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** The same ZIP as a list of parts for a Blob. The file data is not copied, so a file made of one block many times over stays small in memory. */
export function zipParts(files: Array<{ name: string; parts: Uint8Array[] }>): Uint8Array[] {
  if (files.length > 0xffff) throw new Error('too many files for a ZIP');
  const enc = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = (Math.max(0, now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const entries = files.map((f) => ({
    name: enc.encode(f.name), parts: f.parts, size: f.parts.reduce((sum, p) => sum + p.length, 0), crc: f.parts.reduce((c, p) => crc32(p, c), 0), offset: 0,
  }));
  let total = 22, dirSize = 0;
  for (const e of entries) { total += 30 + e.name.length + e.size; dirSize += 46 + e.name.length; }
  if (total + dirSize > 0xffffffff) throw new Error('ZIP would be larger than 4 GB');
  const list: Uint8Array[] = [];
  let at = 0;
  for (const e of entries) {
    e.offset = at;
    const out = new Uint8Array(30 + e.name.length), v = new DataView(out.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, dosTime, true); v.setUint16(12, dosDate, true); v.setUint32(14, e.crc, true);
    v.setUint32(18, e.size, true); v.setUint32(22, e.size, true); v.setUint16(26, e.name.length, true); v.setUint16(28, 0, true);
    out.set(e.name, 30);
    list.push(out, ...e.parts);
    at += out.length + e.size;
  }
  const out = new Uint8Array(dirSize + 22), v = new DataView(out.buffer);
  let p = 0;
  for (const e of entries) {
    v.setUint32(p, 0x02014b50, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, 20, true); v.setUint16(p + 8, 0x0800, true); v.setUint16(p + 10, 0, true);
    v.setUint16(p + 12, dosTime, true); v.setUint16(p + 14, dosDate, true); v.setUint32(p + 16, e.crc, true);
    v.setUint32(p + 20, e.size, true); v.setUint32(p + 24, e.size, true); v.setUint16(p + 28, e.name.length, true);
    v.setUint16(p + 30, 0, true); v.setUint16(p + 32, 0, true); v.setUint16(p + 34, 0, true); v.setUint16(p + 36, 0, true); v.setUint32(p + 38, 0, true); v.setUint32(p + 42, e.offset, true);
    out.set(e.name, p + 46); p += 46 + e.name.length;
  }
  v.setUint32(p, 0x06054b50, true); v.setUint16(p + 4, 0, true); v.setUint16(p + 6, 0, true);
  v.setUint16(p + 8, entries.length, true); v.setUint16(p + 10, entries.length, true); v.setUint32(p + 12, p, true); v.setUint32(p + 16, at, true); v.setUint16(p + 20, 0, true);
  list.push(out);
  return list;
}
