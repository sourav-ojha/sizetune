// Reads the structure of a JPG or PNG without any code of the site, so tests can check files the site makes. Throws on anything malformed.
import zlib from 'node:zlib';

export interface Chunk { type: string; size: number; data: Buffer }

/** Every PNG chunk, with its checksum compared to zlib's. `size` includes the length, type and checksum. */
export function pngChunks(bytes: Uint8Array): Chunk[] {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('no PNG signature');
  const out: Chunk[] = [];
  let p = 8;
  while (p < b.length) {
    const len = b.readUInt32BE(p), end = p + 12 + len;
    if (end > b.length) throw new Error(`chunk at ${p} runs past the end`);
    const type = b.toString('latin1', p + 4, p + 8);
    if (zlib.crc32(b.subarray(p + 4, end - 4)) !== b.readUInt32BE(end - 4)) throw new Error(`wrong checksum in ${type} at ${p}`);
    out.push({ type, size: end - p, data: b.subarray(p + 8, end - 4) });
    p = end;
  }
  if (out[0]?.type !== 'IHDR' || out.at(-1)?.type !== 'IEND' || out.filter((c) => c.type === 'IEND').length !== 1) throw new Error('IHDR or IEND is not in its place');
  return out;
}

/** JPG segments from the start to the first scan; the last item is the scan with everything after it. `type` is the marker in hex. */
export function jpgSegments(bytes: Uint8Array): Chunk[] {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.readUInt16BE(0) !== 0xffd8) throw new Error('no JPG start marker');
  if (b.readUInt16BE(b.length - 2) !== 0xffd9) throw new Error('no JPG end marker');
  const out: Chunk[] = [];
  for (let p = 2; ;) {
    if (b[p] !== 0xff) throw new Error(`no marker at ${p}`);
    const type = b[p + 1].toString(16);
    if (type === 'da') { out.push({ type, size: b.length - p, data: b.subarray(p) }); return out; }
    const len = b.readUInt16BE(p + 2);
    if (len < 2 || p + 2 + len > b.length) throw new Error(`bad length in segment ${type} at ${p}`);
    out.push({ type, size: 2 + len, data: b.subarray(p + 4, p + 2 + len) });
    p += 2 + len;
  }
}
