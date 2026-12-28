/**
 * Turns an EXIF block into grouped lines of text. exifr (MIT) does the decoding. Only its TIFF parser and name tables are imported:
 * its file and URL readers, which hold download code, are not part of the site. Everything that comes out is untrusted text from a file:
 * it is cleaned, cut to a fixed length and only ever shown as text.
 */
import { Options } from 'exifr/src/options.mjs';
import { TiffExif } from 'exifr/src/segment-parsers/tiff-exif.mjs';
import 'exifr/src/dicts/tiff-ifd0-keys.mjs';
import 'exifr/src/dicts/tiff-exif-keys.mjs';
import 'exifr/src/dicts/tiff-gps-keys.mjs';
import 'exifr/src/dicts/tiff-interop-keys.mjs';
import 'exifr/src/dicts/tiff-other-keys.mjs';
import 'exifr/src/dicts/tiff-ifd0-values.mjs';
import 'exifr/src/dicts/tiff-exif-values.mjs';
import 'exifr/src/dicts/tiff-gps-values.mjs';
import { BLANK_TAG, cleanTiff } from './clean-tiff';
import { ExifError } from './locate';
import { GROUPS, MAX_VALUE, plain, type ExifReport, type GroupKey, type Location, type Row } from './report';

export const MAX_ROWS = 400;
const MAX_LIST = 16;

const LABELS: Record<string, string> = {
  Make: 'Camera maker', Model: 'Camera model', LensMake: 'Lens maker', LensModel: 'Lens model', LensInfo: 'Lens range', Software: 'Software', HostComputer: 'Device', SerialNumber: 'Camera serial number', LensSerialNumber: 'Lens serial number', OwnerName: 'Owner name',
  ExposureTime: 'Shutter speed', FNumber: 'Aperture', ISO: 'ISO', FocalLength: 'Focal length', FocalLengthIn35mmFormat: 'Focal length (35 mm equivalent)', Flash: 'Flash', ExposureProgram: 'Exposure program', ExposureCompensation: 'Exposure compensation', MeteringMode: 'Metering', WhiteBalance: 'White balance',
  DateTimeOriginal: 'Taken', CreateDate: 'Digitised', ModifyDate: 'File changed', OffsetTimeOriginal: 'Time zone when taken',
  GPSLatitude: 'Latitude (degrees, minutes, seconds)', GPSLongitude: 'Longitude (degrees, minutes, seconds)', GPSAltitude: 'Altitude (metres)', GPSAltitudeRef: 'Altitude is measured from sea level (0 above, 1 below)', GPSDateStamp: 'GPS date', GPSTimeStamp: 'GPS time (UTC)', GPSImgDirection: 'Direction the camera faced (degrees)', GPSHPositioningError: 'Accuracy (metres)',
  Artist: 'Artist', Copyright: 'Copyright', ImageDescription: 'Description', UserComment: 'Comment', Orientation: 'Orientation', MakerNote: 'Private data of the camera maker',
};
const CAMERA = new Set(['Make', 'Model', 'UniqueCameraModel', 'LocalizedCameraModel', 'LensMake', 'LensModel', 'LensInfo', 'LensSerialNumber', 'SerialNumber', 'CameraSerialNumber', 'OwnerName', 'HostComputer', 'Software']);
const CAPTURE = new Set(['ExposureTime', 'FNumber', 'ISO', 'ISOSpeed', 'SensitivityType', 'StandardOutputSensitivity', 'RecommendedExposureIndex', 'ShutterSpeedValue', 'ApertureValue', 'BrightnessValue', 'ExposureCompensation', 'MaxApertureValue', 'SubjectDistance', 'SubjectDistanceRange', 'MeteringMode', 'LightSource', 'Flash', 'FlashEnergy', 'FocalLength', 'FocalLengthIn35mmFormat', 'ExposureProgram', 'ExposureMode', 'ExposureIndex', 'WhiteBalance', 'DigitalZoomRatio', 'SceneCaptureType', 'SceneType', 'GainControl', 'Contrast', 'Saturation', 'Sharpness', 'CustomRendered', 'SensingMethod', 'CompositeImage']);
const DATES = new Set(['DateTimeOriginal', 'CreateDate', 'ModifyDate', 'TimeZoneOffset', 'OffsetTime', 'OffsetTimeOriginal', 'OffsetTimeDigitized', 'SubSecTime', 'SubSecTimeOriginal', 'SubSecTimeDigitized', 'PreviewDateTime']);
const groupOf = (tag: string): GroupKey => (CAMERA.has(tag) ? 'camera' : CAPTURE.has(tag) ? 'capture' : DATES.has(tag) ? 'date' : 'other');

const short = (n: number) => String(Number(n.toFixed(4)));
const bytesAsText = (b: Uint8Array, encoding: string) => new TextDecoder(encoding).decode(b.subarray(0, MAX_VALUE * 8));

/** Text with an 8-byte note of its character set in front (UserComment and two GPS tags). Null for a character set this page does not decode. */
function markedText(b: Uint8Array, le: boolean): string | null {
  const set = String.fromCharCode(...b.subarray(0, 8)).replace(/\0+$/, '');
  if (set === 'UNICODE') return bytesAsText(b.subarray(8), le ? 'utf-16le' : 'utf-16be');
  if (set === 'ASCII' || set === '') return bytesAsText(b.subarray(8), 'utf-8');
  return null;
}

/** One value as text; empty when the tag holds nothing. */
function show(tag: string, value: unknown, le: boolean): string {
  if (typeof value === 'string') return plain(DATES.has(tag) || tag === 'GPSDateStamp' ? value.replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3') : value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    if (tag === 'ExposureTime') return value > 0 && value < 0.4 ? `1/${Math.round(1 / value)} s` : `${short(value)} s`;
    if (tag === 'FNumber') return `f/${short(value)}`;
    if (tag === 'FocalLength' || tag === 'FocalLengthIn35mmFormat') return `${short(value)} mm`;
    return short(value);
  }
  if (value instanceof Uint8Array) {
    if (/^XP[A-Z]/.test(tag)) return plain(bytesAsText(value, 'utf-16le'));
    if (/^(Exif|Flashpix|Interop)Version$/.test(tag)) return plain(bytesAsText(value, 'utf-8'));
    const marked = tag === 'UserComment' || tag === 'GPSProcessingMethod' || tag === 'GPSAreaInformation' ? markedText(value, le) : null;
    if (marked !== null) return plain(marked);
    if (value.length > MAX_LIST) return value.some((b) => b !== 0) ? `${value.length.toLocaleString('en-US')} bytes, not decoded` : '';
  }
  if (Array.isArray(value) || ArrayBuffer.isView(value)) {
    const all = value as ArrayLike<unknown>;
    if (all.length === 0) return '';
    const list = Array.from({ length: Math.min(all.length, MAX_LIST) }, (_, i) => { const x = all[i]; return typeof x === 'number' && Number.isFinite(x) ? short(x) : '?'; });
    return `${list.join(', ')}${all.length > MAX_LIST ? `, … (${all.length.toLocaleString('en-US')} values)` : ''}`;
  }
  return '';
}

const degrees = (n: number) => n.toFixed(6).replace(/\.?0+$/, '');
function locationOf(gps: Record<string, unknown> | undefined, damaged: boolean): Location {
  const lat = gps?.latitude, lon = gps?.longitude;
  const usable = typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0); // false for NaN too
  if (!usable) return { state: damaged || gps?.GPSLatitude !== undefined || gps?.GPSLongitude !== undefined ? 'unusable' : 'none' }; // some cameras write the section without coordinates
  const ref = (v: unknown, a: string, b: string) => v === a || v === b;
  return { state: 'found', lat: degrees(lat), lon: degrees(lon), sidesKnown: ref(gps?.GPSLatitudeRef, 'N', 'S') && ref(gps?.GPSLongitudeRef, 'E', 'W') };
}

export async function readTags(tiff: Uint8Array): Promise<ExifReport> {
  const clean = cleanTiff(tiff);
  if (!clean) throw new ExifError('damaged');
  const le = clean.bytes[0] === 0x49;
  // Values are left as they are stored: exifr's own date and version readers stop on odd input, and a photo's date has no time zone to convert.
  const parser = new TiffExif(clean.bytes, new Options({ mergeOutput: false, reviveValues: false, interop: true, makerNote: true, userComment: true }), clean.bytes);
  const found = await parser.parse().catch(() => { throw new ExifError('damaged'); });

  const rows: Record<GroupKey, Row[]> = { camera: [], capture: [], date: [], location: [], other: [] };
  let total = 0;
  const add = (group: GroupKey, key: string, value: unknown) => {
    if (key === String(BLANK_TAG)) return;
    const tag = /^\d+$/.test(key) ? `Tag 0x${Number(key).toString(16).padStart(4, '0')}` : key;
    const shown = tag === 'MakerNote' && value instanceof Uint8Array ? `${value.length.toLocaleString('en-US')} bytes, not decoded` : show(tag, value, le);
    if (shown === '') return;
    if (++total <= MAX_ROWS) rows[group].push({ tag, label: LABELS[tag] ?? '', value: shown });
  };
  for (const block of [found.ifd0, found.exif]) for (const [k, v] of Object.entries(block ?? {})) add(groupOf(k), k, v);
  if (found.userComment !== undefined) add('other', 'UserComment', found.userComment);
  if (found.makerNote !== undefined) add('other', 'MakerNote', found.makerNote);
  const height = found.gps?.GPSAltitudeRef;
  const belowSea = height === 1 || (height instanceof Uint8Array && height[0] === 1);
  for (const [k, v] of Object.entries(found.gps ?? {})) if (k !== 'latitude' && k !== 'longitude') add('location', k, k === 'GPSAltitude' && typeof v === 'number' && belowSea ? -v : v);
  for (const [k, v] of Object.entries(found.interop ?? {})) add('other', k, v);

  return {
    groups: GROUPS.filter((g) => rows[g.key].length).map((g) => ({ ...g, rows: rows[g.key] })),
    location: locationOf(found.gps, clean.gpsDamaged),
    unreadable: clean.skipped + parser.errors.length,
    hidden: Math.max(0, total - MAX_ROWS),
  };
}
