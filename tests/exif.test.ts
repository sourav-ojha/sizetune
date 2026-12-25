import { describe, it, expect, vi } from 'vitest';
import { detectKind } from '../src/lib/avif';
import { isReadable, locateExif } from '../src/lib/exif/locate';
import { MAX_ROWS, readTags } from '../src/lib/exif/read-tags';
import { MAX_VALUE, locationLine, reportText, type ExifReport } from '../src/lib/exif/report';
import { EXIF_SEGMENT, ascii, bigEndian, fixture, gpsTags, heicPhoto, heicWithEmptyPieces, jpegWith, jpegWithTiff, photo, rationals, tiffBlock, type Entry, type Format } from './helpers/exif-fixtures';

/** What the worker does with a file. */
async function read(bytes: Buffer) {
  const kind = detectKind(bytes);
  if (!isReadable(kind)) throw new Error(kind);
  const { width, height, tiff } = await locateExif(new Blob([new Uint8Array(bytes)]), kind);
  return { kind, width, height, exif: tiff && await readTags(tiff) };
}
const values = (r: ExifReport | null) => Object.fromEntries((r?.groups ?? []).flatMap((g) => g.rows.map((x) => [x.tag, x.value])));
const group = (r: ExifReport | null, key: string) => r?.groups.find((g) => g.key === key)?.rows.map((x) => x.tag) ?? [];

describe('EXIF reading (FEATURE-048)', () => {
  it.each<Format | 'heic'>(['jpeg', 'png', 'webp', 'avif', 'heic'])('AC-2, AC-3, AC-9: %s: known tags are read, grouped, and the location is found', async (format) => {
    const r = await read(format === 'heic' ? await heicPhoto() : await photo(format, { gps: true }));
    expect([r.kind, r.width, r.height]).toEqual([format, 64, 48]);
    expect(values(r.exif)).toMatchObject({ Make: 'TestCam', Model: 'T-1000', DateTimeOriginal: '2024-05-01 10:20:30', ExposureTime: '1/125 s', FNumber: 'f/2.8', ISO: '200', FocalLength: '35 mm' });
    expect(group(r.exif, 'camera')).toEqual(expect.arrayContaining(['Make', 'Model', 'Software', 'LensModel']));
    expect(group(r.exif, 'capture')).toEqual(expect.arrayContaining(['ExposureTime', 'FNumber', 'ISO', 'FocalLength']));
    expect(group(r.exif, 'date')).toContain('DateTimeOriginal');
    expect(group(r.exif, 'location')).toContain('GPSLatitude');
    expect(r.exif!.location).toEqual({ state: 'found', lat: '51.5', lon: '-0.125', sidesKnown: true });
    expect(r.exif!.unreadable).toBe(0);
  });

  it('AC-9: the text to copy holds the location, every group title and every line', async () => {
    const { exif } = await read(await photo('jpeg', { gps: true }));
    const text = reportText(exif!);
    expect(text).toMatch(/^GPS location found: 51\.5, -0\.125\n\nCamera\nCamera maker \(Make\): TestCam\n/);
    for (const g of exif!.groups) { expect(text).toContain(`\n${g.title}\n`); for (const r of g.rows) expect(text).toContain(`${r.tag}${r.label && r.label !== r.tag ? ')' : ''}: ${r.value}`); }
  });

  it('AC-3: without GPS tags the report says so', async () => {
    const { exif } = await read(await photo('jpeg'));
    expect(exif!.location).toEqual({ state: 'none' });
    expect(locationLine(exif!.location)).toMatch(/^No GPS location/);
  });

  it('AC-10: a file without EXIF gives its size and no report, in every format', async () => {
    for (const f of ['jpeg', 'png', 'webp', 'avif'] as Format[]) expect(await read(await photo(f, { exif: false }))).toEqual({ kind: f, width: 64, height: 48, exif: null });
  });

  const z: [number, number] = [0, 1];
  it.each<[string, Entry[]]>([
    ['0, 0', gpsTags([z, z, z], [z, z, z])],
    ['0/0', gpsTags([[0, 0], [0, 0], [0, 0]], [[0, 0], [0, 0], [0, 0]])],
    ['out of range', gpsTags([[200, 1], z, z], [[10, 1], z, z])],
    ['a latitude only', [ascii(1, 'N'), rationals(2, [10, 1], z, z)]],
    ['one number instead of three', [rationals(2, [10, 1]), rationals(4, [10, 1])]],
  ])('edge: a location section with %s is not shown as a place, and not as absent either', async (_, gps) => {
    const { exif } = await read(jpegWithTiff(tiffBlock([ascii(0x10f, 'Cam')], gps)));
    expect(exif!.location).toEqual({ state: 'unusable' });
    expect(values(exif).Make).toBe('Cam');
  });

  it('AC-3: a location section without coordinates, as some cameras write, is no location; a damaged one is not taken for that', async () => {
    const version: Entry = { tag: 0, type: 1, count: 4, data: Buffer.from([2, 3, 0, 0]) };
    expect((await readTags(tiffBlock([], [version]))).location).toEqual({ state: 'none' });
    const damaged: Entry = { ...rationals(2, [1, 1], z, z), offset: 60_000 };
    expect((await readTags(tiffBlock([], [version, damaged]))).location).toEqual({ state: 'unusable' });
  });

  it('numbers stored big-endian are read the same way, with text marked as Unicode and a height below sea level', async () => {
    const note = Buffer.concat([Buffer.from('UNICODE\0'), Buffer.from('Dead Sea', 'utf16le').swap16()]);
    const gps: Entry[] = [...gpsTags([[31, 1], [30, 1], z], [[35, 1], [30, 1], z]), { tag: 5, type: 1, count: 1, data: Buffer.from([1]) }, rationals(6, [430, 1]), { tag: 0x1b, type: 7, count: note.length, data: note }];
    const report = await readTags(bigEndian(tiffBlock([ascii(0x10f, 'TestCam')], gps)));
    expect(report.location).toEqual({ state: 'found', lat: '-31.5', lon: '35.5', sidesKnown: true });
    expect(values(report)).toMatchObject({ Make: 'TestCam', GPSAltitude: '-430', GPSProcessingMethod: 'Dead Sea' });
  });

  it('text stored as UTF-8 (Exif 3.0) is read, and a blank comment is not listed as data', async () => {
    const blank = Buffer.from(`ASCII\0\0\0${' '.repeat(40)}`);
    const report = await readTags(tiffBlock([{ ...ascii(0x10f, 'Caméra'), type: 129 }], [{ tag: 0x1b, type: 7, count: blank.length, data: blank }]));
    expect(values(report)).toEqual({ Make: 'Caméra' });
    expect(report.unreadable).toBe(0);
  });

  it('EXIF is still shown when the size of the picture cannot be read', async () => {
    const whole = await photo('jpeg', { gps: true });
    const { width, exif } = await read(whole.subarray(0, 4 + whole.readUInt16BE(whole.indexOf('Exif') - 2) + whole.indexOf('Exif')));
    expect(width).toBe(0);
    expect(exif!.location.state).toBe('found');
  });

  it('south is negative, and a missing north or south is reported', async () => {
    const place = [[[33, 1], [30, 1], z], [[151, 1], z, z]] as Array<Array<[number, number]>>;
    const south = await read(jpegWithTiff(tiffBlock([], gpsTags(place[0], place[1]))));
    expect(south.exif!.location).toEqual({ state: 'found', lat: '-33.5', lon: '151', sidesKnown: true });
    const unknown = await read(jpegWithTiff(tiffBlock([], gpsTags(place[0], place[1], false))));
    expect(unknown.exif!.location).toMatchObject({ state: 'found', lat: '33.5', sidesKnown: false });
  });

  it('edge: hostile text is cut, and loses its control and direction characters', async () => {
    const { exif } = await read(jpegWithTiff(tiffBlock([ascii(0x10f, `<img src=x>\u0007\u001b[31m\u202egnp.exe\n\nend`), ascii(0x110, 'A'.repeat(50_000))])));
    const v = values(exif);
    expect(v.Make).toBe('<img src=x> [31m gnp.exe end');
    expect(v.Model).toBe(`${'A'.repeat(MAX_VALUE)}…`);
  });

  it('edge: an entry that claims far more than the block holds is left out without the memory being reserved, and the tags after it are still read', async () => {
    const huge = (tag: number, type: number): Entry => ({ tag, type, count: 0x3fffffff, data: Buffer.alloc(8) });
    const spies = [vi.spyOn(globalThis, 'Uint32Array'), vi.spyOn(globalThis, 'Uint16Array')];
    const { exif } = await read(jpegWithTiff(tiffBlock([huge(0x100, 4), huge(0x101, 3), { tag: 0x102, type: 99, count: 1, data: Buffer.alloc(4) }, { tag: 0x103, type: 2, count: 20, data: Buffer.alloc(20), offset: 60_000 }, ascii(0x10f, 'Cam')])));
    for (const s of spies) { expect((s.mock.calls as unknown[][]).every(([n]) => typeof n !== 'number' || n < 70_000)).toBe(true); s.mockRestore(); }
    expect(values(exif)).toEqual({ Make: 'Cam' });
    expect(exif!.unreadable).toBe(4);
  });

  it('edge: many entries that share one large value are read quickly, and only so many are listed', async () => {
    const big = 'B'.repeat(50_000);
    const many = Array.from({ length: 900 }, (_, i): Entry => ({ tag: 0xd000 + i, type: 2, count: 50_000, data: Buffer.alloc(0), offset: 8 + 2 + 12 * 900 + 4 }));
    const block = Buffer.concat([tiffBlock(many), Buffer.from(big)]);
    const report = await readTags(block); // 45 MB if every one were believed
    const rows = report.groups.flatMap((g) => g.rows);
    expect(rows.length).toBeLessThanOrEqual(MAX_ROWS);
    expect(rows.length).toBeGreaterThan(100);
    expect(report.unreadable).toBeGreaterThan(700);
    const small = await readTags(tiffBlock(Array.from({ length: 900 }, (_, i) => ascii(0xd000 + i, `v${i}`))));
    expect(small.groups.flatMap((g) => g.rows)).toHaveLength(MAX_ROWS);
    expect(small.hidden).toBe(900 - MAX_ROWS);
  });

  it('edge: a cut file or a block that is not EXIF is reported as damaged, never as "no EXIF"', async () => {
    const whole = await photo('jpeg', { gps: true });
    const avif = await photo('avif', { gps: true });
    const png = await photo('png', { exif: false });
    const badBlock = jpegWithTiff(Buffer.alloc(200, 7));
    for (const b of [whole.subarray(0, 200), avif.subarray(0, 300), avif.subarray(0, avif.length - 400), png.subarray(0, png.length - 14), badBlock, fixture('heic-header.heic')]) await expect(read(b)).rejects.toMatchObject({ code: 'damaged' });
  });

  it('edge: a section that lies over another one is left out, and cannot change the entries already checked', async () => {
    const at = Buffer.alloc(4); at.writeUInt32LE(12); // inside the first entry of the first section
    const report = await readTags(tiffBlock([ascii(0x10f, 'TestCam'), { tag: 0x8769, type: 4, count: 1, data: at }]));
    expect(values(report)).toEqual({ Make: 'TestCam' });
    expect(report.unreadable).toBe(1);
  });

  it('edge: a location table with millions of pieces that take no bytes is refused at once', async () => {
    const file = heicWithEmptyPieces(10_000); // 60 KB, 655 million pieces
    const start = performance.now();
    await expect(read(file)).rejects.toMatchObject({ code: 'damaged' });
    expect(performance.now() - start).toBeLessThan(500);
  });

  it('NFR-4: only the start of a large photo is read', async () => {
    const start = jpegWith(fixture('photo-200x230.jpg'), [EXIF_SEGMENT]);
    const file = new Blob([new Uint8Array(start), new Uint8Array(20_000_000)]);
    let bytes = 0;
    const slice = file.slice.bind(file);
    file.slice = (a = 0, b = file.size) => { bytes += b - a; return slice(a, b); };
    expect((await locateExif(file, 'jpeg')).tiff).not.toBeNull();
    expect(bytes).toBeLessThan(300_000);
  });
});
