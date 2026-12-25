/**
 * Makes an EXIF block safe to hand to exifr. exifr believes every entry: one that claims a huge value makes it reserve that much memory,
 * and one that points outside the block makes it drop all the tags after it. Here each entry is checked first, and one that cannot be
 * true is blanked in a copy, so the rest can still be read.
 */
const SIZES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4]; // bytes per value, by TIFF type 1 to 13
const ASCII = 2, LONG = 4, IFD = 13, UTF8 = 129; // UTF-8 text came with Exif 3.0; exifr does not know its number but reads all text as UTF-8
const EXIF_IFD = 0x8769, GPS_IFD = 0x8825, INTEROP_IFD = 0xa005;
const MAX_ENTRIES = 1000; // in one section; real files have well under 100
const MAX_TOTAL = 8 * 1024 * 1024; // of all values together: many entries may point at the same bytes
/** The number a blanked entry gets. No real tag has it. */
export const BLANK_TAG = 0xffff;

export interface CleanTiff { bytes: Uint8Array; /** Entries that were blanked or cut off. */ skipped: number; /** The file has a location section, and part of it could not be read. */ gpsDamaged: boolean }

/** Null when the block is not a TIFF structure at all. */
export function cleanTiff(source: Uint8Array): CleanTiff | null {
  const bytes = new Uint8Array(source); // a copy
  const len = bytes.length;
  if (len < 14) return null;
  const v = new DataView(bytes.buffer);
  const le = v.getUint16(0) === 0x4949;
  if ((!le && v.getUint16(0) !== 0x4d4d) || v.getUint16(2, le) !== 42) return null;
  const out: CleanTiff = { bytes, skipped: 0, gpsDamaged: false };
  const fits = (ifd: number) => ifd >= 8 && ifd + 2 <= len;
  const entriesAt = (ifd: number) => Math.min(v.getUint16(ifd, le), MAX_ENTRIES, Math.floor((len - ifd - 2) / 12));
  // Sections must not share bytes: blanking an entry in one would change entries of the other that were already checked.
  const taken: Array<[from: number, to: number]> = [];
  const free = (ifd: number) => taken.every(([from, to]) => ifd >= to || ifd + 2 + 12 * entriesAt(ifd) <= from);
  let total = 0;

  const section = (ifd: number, pointers: number[]) => {
    const skippedBefore = out.skipped;
    const claimed = v.getUint16(ifd, le);
    const count = entriesAt(ifd);
    taken.push([ifd, ifd + 2 + 12 * count]);
    if (count < claimed) { v.setUint16(ifd, count, le); out.skipped += claimed - count; }
    for (let i = 0; i < count; i++) {
      const at = ifd + 2 + 12 * i;
      const tag = v.getUint16(at, le), stored = v.getUint16(at + 2, le), type = stored === UTF8 ? ASCII : stored, n = v.getUint32(at + 4, le), value = v.getUint32(at + 8, le);
      const size = (SIZES[type] ?? 0) * n;
      let ok = type > 0 && type < SIZES.length && (size <= 4 || value + size <= len) && total + size <= MAX_TOTAL;
      if (pointers.includes(tag)) {
        ok = ok && n === 1 && (type === LONG || type === IFD) && fits(value) && free(value);
        const bad = ok ? section(value, tag === EXIF_IFD ? [INTEROP_IFD] : []) : true;
        if (tag === GPS_IFD && bad) out.gpsDamaged = true;
      }
      if (ok) { total += size; if (type !== stored) v.setUint16(at + 2, type, le); continue; }
      out.skipped++;
      v.setUint16(at, BLANK_TAG, le); v.setUint16(at + 2, 1, le); v.setUint32(at + 4, 0, le);
    }
    return out.skipped > skippedBefore;
  };
  const first = v.getUint32(4, le);
  if (!fits(first)) return null;
  section(first, [EXIF_IFD, GPS_IFD, INTEROP_IFD]);
  return out;
}
