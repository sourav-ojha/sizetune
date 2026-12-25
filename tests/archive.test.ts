import { describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { ZIP_LIMITS, archiveNames, fitFiles, safeName } from '../src/lib/archive';
import { createArchive, extractAll, extractEntry, openArchive, pack } from '../src/lib/archive-engine';
import { runArchiveJob } from '../src/lib/archive-client';
import { crc32 } from '../src/lib/zip';
import { buildZip, type RawEntry } from './helpers/raw-zip';

// FEATURE-049. Archives are built byte by byte in tests/helpers/raw-zip.ts, so that any header field can lie.
const text = (s: string) => new TextEncoder().encode(s);
const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
const zip = (entries: RawEntry[], o?: Parameters<typeof buildZip>[1]) => new Blob([buildZip(entries, o) as BlobPart]);
const noise = (n: number, seed = 1) => { const a = new Uint8Array(n); let x = seed; for (let i = 0; i < n; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; a[i] = x >>> 16; } return a; };
const problems = async (b: Blob, limits = ZIP_LIMITS) => (await openArchive(b, limits)).entries.map((e) => e.problem);

/** Every file of a ZIP, unpacked by zlib. It refuses data that lenient readers, `unzip -t` among them, let through. */
const strictly = async (b: Blob) => {
  const raw = await bytes(b);
  return Object.fromEntries((await openArchive(b)).entries.map((e) => { const from = e.start + 30 + e.rawName.length; return [e.name, inflateRawSync(raw.subarray(from, from + e.packed))]; }));
};

describe('making a ZIP (AC-2)', () => {
  // Files that begin with zeros, as fonts do. fflate's streaming compressor matched them against data before the start of the file.
  const starts = Object.fromEntries([[1, 20, 14], [2, 20, 14], [3, 20, 14], [3, 1000, 1]].map(([zeros, size, seed], k) => [`${k}.bin`, Uint8Array.from(noise(size, seed), (v, i) => (i < zeros ? 0 : v & 1))]));

  it('files that begin with zeros can be read by a strict reader, from both "Create ZIP" and "Download all"', async () => {
    const made = await createArchive(Object.entries(starts).map(([name, d]) => ({ name, file: new Blob([d]) })));
    const source = zip(Object.entries(starts).map(([name, data]) => ({ name, data })));
    const repacked = (await extractAll(source, await openArchive(source))).blob;
    for (const b of [made, repacked]) {
      const got = await strictly(b);
      for (const [name, d] of Object.entries(starts)) expect(got[name].equals(Buffer.from(d)), name).toBe(true);
    }
  });

  it('never hands out data it cannot read back: it falls back to uncompressed, or fails', () => {
    const d = starts['0.bin'];
    const wrong = new Uint8Array(deflateRawSync(d.slice(1)));
    const asked: unknown[] = [];
    const packed = pack(d, 6, (data, o) => { asked.push(o!.level); return o!.level ? wrong : new Uint8Array(deflateRawSync(data, { level: 0 })); });
    expect(asked).toEqual([6, 0]);
    expect(inflateRawSync(packed).equals(Buffer.from(d))).toBe(true);
    expect(() => pack(d, 6, () => wrong)).toThrow(/could not be packed/);
  });

  it('opens in the system unzip tool and every entry matches byte for byte', async () => {
    const files = [
      { name: 'form.txt', data: text('Application form. '.repeat(5000)) },
      { name: 'photo.jpg', data: noise(200_000) }, // already compressed, so it is stored inside deflate
      { name: 'हिन्दी नाम.txt', data: text('नमस्ते') },
      { name: 'empty.txt', data: new Uint8Array(0) },
    ];
    let seen = 0;
    const blob = await createArchive(files.map((f) => ({ name: f.name, file: new File([f.data], f.name, { lastModified: 0 }) })), (n) => { seen += n; });
    expect(seen).toBe(files.reduce((n, f) => n + f.data.length, 0));
    const out = await bytes(blob);
    expect(out.length).toBeLessThan(210_000); // the repeated text was compressed
    const got = unzipSync(out);
    expect(Object.keys(got)).toEqual(files.map((f) => f.name));
    for (const f of files) expect(Buffer.from(got[f.name]).equals(Buffer.from(f.data)), f.name).toBe(true);
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    try {
      const path = join(dir, 'a.zip');
      writeFileSync(path, out);
      execFileSync('unzip', ['-tq', path]); // throws on any structural or checksum complaint
      expect(Buffer.compare(execFileSync('unzip', ['-p', path, 'photo.jpg']), Buffer.from(files[1].data))).toBe(0);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('opening a ZIP (AC-3)', () => {
  it('lists files with name and size, counts folders, and gives the same bytes back', async () => {
    const big = text('line of text, number 12345\n'.repeat(400)).slice();
    const mixed = new Uint8Array([...noise(1_300_000), ...big]); // longer than one read block
    const b = zip([{ name: 'docs/' }, { name: 'docs/a.bin', data: mixed }, { name: 'stored.bin', data: big, method: 0 }, { name: 'empty.txt' }, { name: 'inner.zip', data: buildZip([{ name: 'x', data: big }]) }]);
    const a = await openArchive(b);
    expect(a.folders).toBe(1);
    expect(a.entries.map((e) => [e.name, e.size, e.problem])).toEqual([['a.bin', mixed.length, null], ['stored.bin', big.length, null], ['empty.txt', 0, null], ['inner.zip', expect.any(Number), null]]);
    for (const [i, data] of [mixed, big, new Uint8Array(0)].entries()) {
      const out = await extractEntry(b, a.entries[i]);
      expect(Buffer.from(await bytes(out)).equals(Buffer.from(data)), a.entries[i].name).toBe(true);
      expect(out.type).toBe('application/octet-stream'); // never a type the browser would render
    }
  });

  it('reads what the system zip tool and a self-extracting file (bytes in front) produce', async () => {
    const plain = buildZip([{ name: 'a.txt', data: text('hello') }]);
    const b = new Blob([noise(5000) as BlobPart, plain as BlobPart]);
    const a = await openArchive(b);
    expect(new TextDecoder().decode(await bytes(await extractEntry(b, a.entries[0])))).toBe('hello');
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    try {
      writeFileSync(join(dir, 'n.txt'), 'made by zip '.repeat(100));
      execFileSync('zip', ['-q', '-r', 'o.zip', 'n.txt'], { cwd: dir });
      const s = new Blob([readFileSync(join(dir, 'o.zip')) as BlobPart]);
      expect((await bytes(await extractEntry(s, (await openArchive(s)).entries[0]))).length).toBe(1200);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('leaves out the helper files macOS adds, but nothing else, and still checks them', async () => {
    const data = text('x');
    const mac = [{ name: '__MACOSX/' }, { name: '__MACOSX/docs/._a.txt', data }, { name: 'docs/.DS_Store', data }];
    const b = zip([{ name: 'docs/a.txt', data }, ...mac, { name: '__MACOSX/real.txt', data }, { name: '._b', data }]);
    const a = await openArchive(b);
    expect([a.entries.map((e) => e.name), a.hidden, a.folders]).toEqual([['a.txt', 'real.txt', '._b'], 2, 0]);
    expect((await extractAll(b, a)).count).toBe(3);
    // 1,000 real files with a companion each open; the raw number of entries is still capped, and so is the total size.
    const many = (n: number) => Array.from({ length: n }, (_, i) => [{ name: `f${i}` }, { name: `__MACOSX/._f${i}` }]).flat();
    expect((await openArchive(zip(many(1000)))).entries).toHaveLength(1000);
    await expect(openArchive(zip(many(1001)))).rejects.toThrow(/1,000 files/);
    await expect(openArchive(zip(Array.from({ length: 3001 }, (_, i) => ({ name: `__MACOSX/._${i}` })), { count: 7 }))).rejects.toThrow(/3,000 entries/);
    await expect(openArchive(zip([{ name: 'a' }, { name: '__MACOSX/._a', data: noise(2000) }]), { ...ZIP_LIMITS, maxTotalBytes: 1500 })).rejects.toThrow(/more than/);
    await expect(openArchive(zip(mac))).rejects.toThrow(/only folders/);
  });

  it('an entry that ends in a slash but holds data is a file, not a folder that disappears', async () => {
    const data = text('real data');
    const sjis = new Uint8Array([0x94, 0x5c]); // one Shift-JIS character whose second byte is a backslash
    const b = zip([{ name: 'report.pdf/', data }, { name: sjis, data, flags: 0 }, { name: '__MACOSX/x/', data }, { name: 'empty/' }, { name: 'packed-empty/', packed: new Uint8Array([3, 0]), method: 8 }]);
    const a = await openArchive(b);
    expect([a.entries.map((e) => e.name), a.folders, a.hidden]).toEqual([['report.pdf', 'ö', 'x'], 2, 0]);
    expect(await bytes(await extractEntry(b, a.entries[0]))).toEqual(data);
    expect((await extractAll(b, a)).count).toBe(3);
  });

  it('download all: packs the good files again and names the ones left out (section 12)', async () => {
    const b = zip([{ name: 'a/x.txt', data: text('one') }, { name: 'bad.txt', data: text('two'), crc: 1 }, { name: 'b/x.txt', data: text('three') }, { name: 'odd.bin', data: text('four'), method: 12 }]);
    const a = await openArchive(b);
    let seen = 0;
    const r = await extractAll(b, a, (n) => { seen += n; });
    const out = unzipSync(await bytes(r.blob));
    expect(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, new TextDecoder().decode(v)]))).toEqual({ 'x.txt': 'one', 'x-2.txt': 'three' });
    expect(r.count).toBe(2);
    expect(r.failed).toEqual([{ index: 1, message: expect.stringMatching(/damaged/) }]);
    expect(a.entries[3].problem).toMatch(/compression method/);
    expect(seen).toBeGreaterThan(0);
    const allBad = zip([{ name: 'bad.txt', data: text('two'), crc: 1 }]);
    expect(await extractAll(allBad, await openArchive(allBad))).toMatchObject({ count: 0, failed: [{ index: 0 }] });
  });
});

describe('limits (AC-4 to AC-7)', () => {
  it('uses the values of FR-9', () => {
    const mb = 1024 * 1024;
    expect(ZIP_LIMITS).toMatchObject({ maxEntries: 1000, maxEntryBytes: 100 * mb, maxTotalBytes: 300 * mb, maxRatio: 100, maxInputBytes: 300 * mb });
  });

  it('AC-4: a bomb is refused from its declared sizes, and cannot be extracted', async () => {
    const zeros = new Uint8Array(3_000_000);
    const b = zip([{ name: 'bomb.bin', data: zeros }, { name: 'ok.txt', data: text('fine') }]);
    const a = await openArchive(b);
    expect(a.entries[0].problem).toMatch(/100 times/);
    expect(a.entries[1].problem).toBeNull();
    await expect(extractEntry(b, a.entries[0])).rejects.toThrow(/100 times/);
    expect((await extractAll(b, a)).count).toBe(1);
  });

  it('AC-5: a bomb that declares small sizes is stopped as soon as it passes them', async () => {
    const zeros = new Uint8Array(40_000_000);
    const lie = { size: 50_000 }; // 40 MB in about 39 KB, declared as 50 KB: every header check passes
    const b = zip([{ name: 'liar.bin', data: zeros, ...lie }]);
    const a = await openArchive(b);
    expect(a.entries[0].problem).toBeNull();
    let out = 0;
    await expect(extractEntry(b, a.entries[0], (n) => { out += n; })).rejects.toThrow(/unpacks to more than .* says/);
    expect(out).toBeLessThanOrEqual(50_000); // nothing past the declared size is counted or kept
    // The same with the limits themselves in the way: a declared size can never lift the cap.
    const small = { ...ZIP_LIMITS, maxEntryBytes: 60_000 };
    expect(await problems(zip([{ name: 'a', data: noise(60_001) }]), small)).toEqual([expect.stringMatching(/larger than/)]);
  });

  it('AC-6: too many entries are refused, whatever the count in the header says', async () => {
    const many = Array.from({ length: 1001 }, (_, i) => ({ name: `f${i}` }));
    await expect(openArchive(zip(many))).rejects.toThrow(/1,000 files/);
    await expect(openArchive(zip(many, { count: 5 }))).rejects.toThrow(/1,000 files/);
    expect((await openArchive(zip(many.slice(1)))).entries).toHaveLength(1000);
    await expect(openArchive(zip(many.slice(0, 5), { count: 4 }))).rejects.toThrow(/damaged/);
  });

  it('AC-7: a total or an input over the cap is refused before anything is read', async () => {
    const limits = { ...ZIP_LIMITS, maxTotalBytes: 1500 };
    await expect(openArchive(zip([{ name: 'a', data: noise(1000) }, { name: 'b', data: noise(1000) }]), limits)).rejects.toThrow(/more than/);
    const huge = { size: ZIP_LIMITS.maxInputBytes + 1, slice: () => { throw new Error('read'); } } as unknown as Blob;
    await expect(openArchive(huge)).rejects.toThrow(/300 MB/);
  });

  it('AC-7: files to pack are left out from their size alone, with the cap in the note', () => {
    const mb = 1024 * 1024;
    const sizes = (...n: number[]) => n.map((x) => ({ size: x * mb }));
    expect(fitFiles([], sizes(100, 100, 100, 1)).notes).toEqual(['1 file was left out: a ZIP made here can hold 300 MB in all.']);
    expect(fitFiles(sizes(90, 90, 90), sizes(50, 101, 301, 30))).toEqual({
      fit: sizes(30), notes: ['1 file was left out: larger than 100 MB, the limit for one file.', '2 files were left out: a ZIP made here can hold 300 MB in all.'],
    });
    expect(fitFiles(Array(999).fill({ size: 1 }), Array(3).fill({ size: 1 }))).toEqual({ fit: [{ size: 1 }], notes: ['2 files were left out: a ZIP made here can hold 1,000 files.'] });
  });

  it('a file list that is itself huge is refused without reading it', async () => {
    const limits = { ...ZIP_LIMITS, maxDirectoryBytes: 200 };
    await expect(openArchive(zip([{ name: 'a'.repeat(300) }]), limits)).rejects.toThrow(/list of files/);
  });
});

describe('names (AC-10)', () => {
  it('shows no path and no "..", and gives every repeated name its own suffix', async () => {
    const names = ['../evil.txt', '/abs/x', 'a\\b.txt', '..\\..\\evil.txt', 'C:\\Windows\\x', '..', 'dir/..', 'b.txt', '__proto__', 'constructor', '__proto__'];
    const a = await openArchive(zip(names.map((name) => ({ name, data: text(name) }))));
    const got = a.entries.map((e) => e.name);
    expect(got).toEqual(['evil.txt', 'x', 'b.txt', 'evil-2.txt', 'x-2', 'file', 'file-2', 'b-2.txt', '__proto__', 'constructor', '__proto__-2']);
    for (const n of got) expect(n).not.toMatch(/[\\/]|\.\./);
    // and the same names survive the repacked ZIP
    const b = zip(names.map((name) => ({ name, data: text(name) })));
    const packed = await openArchive((await extractAll(b, a)).blob);
    expect(packed.entries.map((e) => e.name)).toEqual(got);
  });

  it.each([
    ['CON', '_CON'], ['nul.txt', '_nul.txt'], ['com1.tar.gz', '_com1.tar.gz'], ['console.log', 'console.log'],
    ['a\u0000b\u001f\u007f.txt', 'ab.txt'], ['photo\u202Egpj.exe', 'photogpj.exe'], ['what?<b>.txt', 'what__b_.txt'], ['name. . ', 'name'], ['a...b.txt', 'a.b.txt'],
    ['.env', '.env'], ['क\u094D\u200Dष.txt', 'क\u094D\u200Dष.txt'], ['', 'file'],
    ['e\u0301.txt', '\u00e9.txt'], ['a\u200bb\u2060.txt', 'ab.txt'], // the same name to a disk, or to the eye
  ])('makes %j safe', (raw, want) => expect(safeName(raw)).toBe(want));

  it('is quick on names made to be slow', () => {
    const began = performance.now();
    archiveNames(Array.from({ length: 60 }, () => `a${' '.repeat(65_000)}b`));
    expect(performance.now() - began).toBeLessThan(2000); // minutes with a backtracking trim
  });

  it('shortens a very long name, keeps its extension and stays within what a disk accepts', () => {
    const n = safeName(`${'अ'.repeat(30_000)}.pdf`);
    expect(n).toMatch(/^अ+\.pdf$/);
    expect(new TextEncoder().encode(n).length).toBeLessThanOrEqual(200);
    expect(new Set(archiveNames(Array.from({ length: 1000 }, () => 'x'.repeat(65_000)))).size).toBe(1000);
  });

  it('never brings ".." back when it shortens a name', () => {
    expect(safeName(`${'a'.repeat(195)}.${'b'.repeat(20)}.pdf`)).toBe(`${'a'.repeat(195)}.pdf`);
    for (let n = 150; n < 210; n++) for (const mid of ['.', '. ', ' .', '. . ']) expect(safeName(`${'a'.repeat(n)}${mid}${'b'.repeat(60)}.pdf`)).not.toMatch(/\.\.|[\s.]\.pdf$/);
  });

  it('decodes UTF-8 with or without the flag, and does not fail on an older encoding', async () => {
    const a = await openArchive(zip([{ name: 'é.txt', flags: 0x800 }, { name: 'ü.txt', flags: 0 }, { name: new Uint8Array([0x81, 0x82, 0x94, 0xe1, 0x2e, 0x74, 0x78, 0x74]), flags: 0 }]));
    expect(a.entries.map((e) => e.name)).toEqual(['é.txt', 'ü.txt', 'üéöß.txt']);
  });
});

describe('archives that are refused or flagged (AC-11, sections 11 and 12)', () => {
  const data = text('secret '.repeat(20));
  it('AC-11: says a password protected archive is not supported', async () => {
    await expect(openArchive(zip([{ name: 'a', data, flags: 1 }, { name: 'dir/' }]))).rejects.toThrow(/password protected.*not supported/);
    expect(await problems(zip([{ name: 'a', data, flags: 1 }, { name: 'b', data }]))).toEqual([expect.stringMatching(/[Pp]assword protected/), null]);
  });

  it('says why it cannot read a file that is no ZIP, is cut short, split or ZIP64', async () => {
    const good = buildZip([{ name: 'a', data: noise(5000) }, { name: 'b', data }]);
    await expect(openArchive(new Blob([data as BlobPart]))).rejects.toThrow(/not a valid ZIP/);
    await expect(openArchive(new Blob([]))).rejects.toThrow(/not a valid ZIP/);
    for (const cut of [30, 3000, good.length - 1]) await expect(openArchive(new Blob([good.slice(0, cut) as BlobPart])), String(cut)).rejects.toThrow(/damaged or incomplete/);
    await expect(openArchive(zip([{ name: 'a' }], { disk: 1 }))).rejects.toThrow(/several parts/);
    await expect(openArchive(zip([{ name: 'a' }], { count: 0xffff }))).rejects.toThrow(/ZIP64/);
    await expect(openArchive(zip([{ name: 'a', size: 0xffffffff }]))).rejects.toThrow(/ZIP64/);
    await expect(openArchive(zip([]))).rejects.toThrow(/empty/);
    await expect(openArchive(zip([{ name: 'only/' }]))).rejects.toThrow(/only folders/);
  });

  it('opens a complete ZIP with zeros after it, but takes nothing else there', async () => {
    const good = buildZip([{ name: 'a.txt', data }]);
    const padded = (z: Uint8Array, n: number) => { const p = new Uint8Array(z.length + n); p.set(z); return p; };
    for (const n of [1, 21, 22, 10_000]) expect((await openArchive(new Blob([padded(good, n) as BlobPart]))).entries.map((e) => e.name), String(n)).toEqual(['a.txt']);
    const junk = padded(good, 50);
    junk[junk.length - 1] = 1;
    await expect(openArchive(new Blob([junk as BlobPart]))).rejects.toThrow(/damaged or incomplete/);
    // A download that broke off right after a stored inner ZIP, its rest filled with zeros, must not open as that inner ZIP.
    const outer = buildZip([{ name: 'inner.zip', data: good, method: 0 }, { name: 'b', data }]);
    await expect(openArchive(new Blob([padded(outer.slice(0, 30 + 9 + good.length), 500) as BlobPart]))).rejects.toThrow(/damaged or incomplete/);
  });

  it('does not open a complete ZIP that sits inside a cut-off one', async () => {
    const outer = buildZip([{ name: 'inner.zip', data: buildZip([{ name: 'wrong', data }]), method: 0 }, { name: 'b', data }]);
    const cut = outer.slice(0, outer.length - 100);
    await expect(openArchive(new Blob([cut as BlobPart]))).rejects.toThrow(/damaged or incomplete/);
  });

  it('refuses entries that share the same data, the trick behind overlapping bombs', async () => {
    const one = { name: 'k.bin', data: noise(500) };
    await expect(openArchive(zip([one, { ...one, sameOffsetAs: 0 }]))).rejects.toThrow(/overlap/);
    await expect(openArchive(zip([{ ...one, packedSize: 700 }, one]))).rejects.toThrow(/overlap/);
  });

  it('a file whose two headers disagree, or whose data is wrong, is damaged and the rest still work', async () => {
    const bad: RawEntry[] = [
      { name: 'x', data, localName: 'y' }, { name: 'x', data, localMethod: 0 }, { name: 'x', data, crc: 7 }, { name: 'x', data, size: data.length + 1 },
      { name: 'x', data, packed: text('this is not deflate data') }, { name: 'x', data, packed: deflateRawSync(data).subarray(0, 8) }, { name: 'x', data, badLocal: true },
    ];
    const b = zip([...bad, { name: 'ok', data }]);
    const a = await openArchive(b);
    for (const [i] of bad.entries()) await expect(extractEntry(b, a.entries[i]), `case ${i}`).rejects.toThrow(/damaged/);
    expect(await bytes(await extractEntry(b, a.entries[bad.length]))).toEqual(data);
  });

  it('stops data crafted to keep the decompressor busy, and does not report it as progress', async () => {
    // A deflate block whose code table has 256 one-bit codes: 34 bytes that cost fflate about 4 million steps and produce nothing.
    const bits = ['0', '01', '00000', '00000', '1111', '100', ...[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2].map((n) => (n ? '010' : '000')),
      '10', ...Array(42).fill('0' + '11'), '0' + '00', '11', '10', '0'.repeat(15)].join('');
    const all = bits.repeat(200);
    const busy = Uint8Array.from({ length: Math.floor(all.length / 8) }, (_, i) => parseInt([...all.slice(i * 8, i * 8 + 8)].reverse().join(''), 2));
    const b = zip([{ name: 'busy', data: noise(10), packed: busy }]);
    const a = await openArchive(b);
    const reports: number[] = [];
    await expect(extractEntry(b, a.entries[0], (n) => reports.push(n), { ...ZIP_LIMITS, maxUnpackMs: 50 })).rejects.toThrow(/far too long/);
    expect(reports).toEqual([]);
  });

  it('a pause of the browser is not taken for a harmful archive, but steps that are all slow are', async () => {
    const data = noise(600_000);
    const b = zip([{ name: 'a.bin', data }]);
    const [entry] = (await openArchive(b)).entries;
    // The clock is read before and after each step. `slow(k)`: how long step number k seems to take.
    const during = async <T>(slow: (k: number) => number, act: () => Promise<T>) => {
      let [now, reads] = [0, 0];
      const spy = vi.spyOn(performance, 'now').mockImplementation(() => { if (reads++ % 2) now += slow(reads / 2); return now; });
      try { return { result: await act().catch((e: Error) => e), steps: reads / 2 }; } finally { spy.mockRestore(); }
    };
    const paused = await during((k) => (k === 3 || k === 20 ? 3_600_000 : 1), () => extractEntry(b, entry)); // the phone slept for an hour, twice
    expect((paused.result as Blob).size).toBe(data.length);
    expect(paused.steps).toBeGreaterThan(30);
    const crafted = await during(() => 3000, () => extractEntry(b, entry));
    expect(crafted.result).toHaveProperty('message', expect.stringMatching(/far too long/));
    expect(crafted.steps).toBeLessThanOrEqual(6);
  });

  it('gives up on compressed data that never produces anything, instead of reading it all', async () => {
    const nothing = new Uint8Array(3_000_000);
    for (let i = 0; i + 5 <= nothing.length; i += 5) nothing.set([0, 0, 0, 255, 255], i); // empty stored blocks
    const b = zip([{ name: 'idle', data: noise(10), packed: nothing }]);
    const a = await openArchive(b);
    let slices = 0;
    const slice = b.slice.bind(b);
    b.slice = (...r) => { slices++; return slice(...r); };
    await expect(extractEntry(b, a.entries[0])).rejects.toThrow(/damaged/);
    expect(slices).toBeLessThanOrEqual(2); // the local header and one block of the three
  });
});

it('crc32 can be continued from an earlier part', () => {
  const d = noise(1000);
  expect(crc32(d.subarray(300), crc32(d.subarray(0, 300)))).toBe(crc32(d));
});

describe('the client never hangs and always ends its worker (section 12)', () => {
  const start = (o: { stallMs?: number; act?: (w: FakeWorker) => void }) => {
    const w = new FakeWorker();
    const ac = new AbortController();
    const done = runArchiveJob({ type: 'list', file: new Blob([]) }, { signal: ac.signal, stallMs: o.stallMs, createWorker: () => w as never });
    o.act?.(w);
    return { w, ac, done };
  };
  class FakeWorker { ended = 0; onmessage: ((e: unknown) => void) | null = null; onerror: ((e: unknown) => void) | null = null; onmessageerror = null; postMessage() {} terminate() { this.ended++; } }

  it('a pause of the page does not count as silence', async () => {
    const job = start({ stallMs: 200, act: (w) => {
      const until = Date.now() + 500;
      while (Date.now() < until); // the page stands still, as when a phone switches apps; the worker answers just after
      setTimeout(() => w.onmessage!({ data: { type: 'done', result: { entries: [], folders: 0, hidden: 0 } } }), 15);
    } });
    await expect(job.done).resolves.toMatchObject({ folders: 0 });
  });

  it('stops when nothing is heard, when the worker breaks and when cancelled', async () => {
    const silent = start({ stallMs: 20 });
    await expect(silent.done).rejects.toThrow(/too long/);
    const broken = start({ act: (w) => w.onerror!({}) });
    await expect(broken.done).rejects.toThrow(/could not be loaded/);
    const cancelled = start({});
    cancelled.ac.abort();
    await expect(cancelled.done).rejects.toHaveProperty('name', 'AbortError');
    expect([silent.w.ended, broken.w.ended, cancelled.w.ended]).toEqual([1, 1, 1]);
  });
});
