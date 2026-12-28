import { deflateRawSync } from 'node:zlib';
import { crc32 } from '../../src/lib/zip';

/** One entry of a hand-made ZIP. Every field a real archive could lie about can be overridden. */
export interface RawEntry {
  name: string | Uint8Array;
  data?: Uint8Array;
  method?: number;
  flags?: number;
  /** Declared sizes and checksum; the truth when omitted. */
  size?: number;
  packedSize?: number;
  crc?: number;
  /** The bytes stored in the archive instead of the compressed `data`. */
  packed?: Uint8Array;
  localName?: string;
  localMethod?: number;
  /** Break the local header's signature. */
  badLocal?: boolean;
  /** Write no data; point at the data of an earlier entry. */
  sameOffsetAs?: number;
}

export function buildZip(entries: RawEntry[], end: { count?: number; disk?: number } = {}): Uint8Array {
  const enc = new TextEncoder();
  const out: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const put = (b: Uint8Array) => { out.push(b); pos += b.length; };
  for (const e of entries) {
    const data = e.data ?? new Uint8Array(0);
    const name = typeof e.name === 'string' ? enc.encode(e.name) : e.name;
    const method = e.method ?? (data.length ? 8 : 0);
    const packed = e.packed ?? (method === 8 ? new Uint8Array(deflateRawSync(data)) : data);
    const [crc, size, packedSize, flags] = [e.crc ?? crc32(data), e.size ?? data.length, e.packedSize ?? packed.length, e.flags ?? 0x800];
    const at = e.sameOffsetAs === undefined ? pos : offsets[e.sameOffsetAs];
    offsets.push(at);
    if (e.sameOffsetAs === undefined) {
      const local = e.localName === undefined ? name : enc.encode(e.localName);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, e.badLocal ? 0 : 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, flags, true); h.setUint16(8, e.localMethod ?? method, true);
      h.setUint32(14, crc, true); h.setUint32(18, packedSize, true); h.setUint32(22, size, true); h.setUint16(26, local.length, true);
      put(new Uint8Array(h.buffer)); put(local); put(packed);
    }
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, flags, true); c.setUint16(10, method, true);
    c.setUint32(16, crc, true); c.setUint32(20, packedSize, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true); c.setUint32(42, at, true);
    central.push(new Uint8Array(c.buffer), name);
  }
  const start = pos;
  central.forEach(put);
  const z = new DataView(new ArrayBuffer(22));
  z.setUint32(0, 0x06054b50, true); z.setUint16(4, end.disk ?? 0, true); z.setUint16(8, end.count ?? entries.length, true); z.setUint16(10, end.count ?? entries.length, true);
  z.setUint32(12, pos - start, true); z.setUint32(16, start, true);
  put(new Uint8Array(z.buffer));
  return new Uint8Array(Buffer.concat(out));
}
