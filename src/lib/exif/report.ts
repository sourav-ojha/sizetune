/** What the EXIF viewer shows, as plain data. Kept apart from read-tags.ts so that the page itself does not load exifr. */
export type GroupKey = 'camera' | 'capture' | 'date' | 'location' | 'other';
export const GROUPS: Array<{ key: GroupKey; title: string }> = [
  { key: 'camera', title: 'Camera' }, { key: 'capture', title: 'Capture settings' }, { key: 'date', title: 'Date and time' }, { key: 'location', title: 'Location' }, { key: 'other', title: 'Other' },
];

/** Longest value that is shown. */
export const MAX_VALUE = 300;
/** Untrusted text made safe to show: no control or direction-changing characters, no runs of space, a fixed maximum length. */
export function plain(s: string, max = MAX_VALUE): string {
  // eslint-disable-next-line no-control-regex
  const t = s.slice(0, max * 8).replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]+/g, ' ').replace(/\s+/g, ' ').trim();
  const chars = [...t];
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : t;
}

export interface Row { /** The tag's own name. */ tag: string; /** A plainer name, when there is one. */ label: string; value: string }
export interface Group { key: GroupKey; title: string; rows: Row[] }
export type Location =
  | { state: 'found'; lat: string; lon: string; /** False when the file does not say north or south, east or west. */ sidesKnown: boolean }
  | { state: 'none' }
  /** The file has a location section, but its coordinates are damaged or make no sense. */
  | { state: 'unusable' };

export interface ExifReport { groups: Group[]; location: Location; /** Entries that were damaged and left out. */ unreadable: number; /** Entries past the most that is listed. */ hidden: number }
/** `exif` is null when the file holds no EXIF block. */
export interface FileReport { width: number; height: number; exif: ExifReport | null }

/** One sentence about the location, used on the page and in the copied text. */
export const locationLine = (l: Location | null): string => (
  l?.state === 'found' ? `GPS location found: ${l.lat}, ${l.lon}`
    : l?.state === 'unusable' ? 'No usable GPS location found. The file has a location section, but its coordinates are empty, incomplete or out of range.'
      : 'No GPS location in this file\'s EXIF data.'
);

/** The report as text, for the copy button: the same words the page shows. */
export function reportText(r: ExifReport): string {
  return [locationLine(r.location), ...r.groups.flatMap((g) => ['', g.title, ...g.rows.map((x) => `${x.label && x.label !== x.tag ? `${x.label} (${x.tag})` : x.tag}: ${x.value}`)])].join('\n');
}
