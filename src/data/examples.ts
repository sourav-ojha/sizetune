// Measured examples for the KB pages and guides. The numbers come from src/data/examples.json, written by scripts/gen-examples.mjs from real
// output files of this site's engine; the notes below are written by hand from looking at those files. Never type a measured number here.
import measured from './examples.json';
import signature from './signature-example.json';
import { LADDER_ORDER } from './sizeLadder';

export interface Measured { bytes: number; width: number; height: number; quality: number | null; status: string; file?: string }
export type Subject = 'portrait' | 'page';
interface Runs { source: { bytes: number; width: number; height: number }; limits: Record<string, Measured>; formats: Record<string, Measured>; qualities: Record<string, Measured>; cropped20?: Measured & { crop: { width: number; height: number } } }
export const SUBJECTS = measured.subjects as unknown as Record<Subject, Runs>;
export const SIGNATURE = signature;

/** KB of 1,024 bytes, rounded the way the tool shows its own results (formatKb in components/tool/format.ts). */
export const shownKb = (bytes: number) => { const kb = bytes / 1024; return kb < 100 ? kb.toFixed(1) : String(Math.round(kb)); };
/** Megabytes of 1,024 x 1,024 bytes, one decimal. */
export const shownMb = (bytes: number) => (bytes / 1048576).toFixed(1);
/** The 12-point body type of the test page is 50 px at 300 DPI; this is the type size left after resizing. */
export const textPx = (m: Measured) => Math.round((m.width / SUBJECTS.page.source.width) * 50);

export const at = (s: Subject, kb: number): Measured => {
  const m = SUBJECTS[s].limits[kb];
  if (!m) throw new Error(`No measured example for ${s} at ${kb} KB`);
  return m;
};

const kbOf = (href: string) => { const m = href.match(/-to-(\d+)(kb|mb)\/$/)!; return Number(m[1]) * (m[2] === 'mb' ? 1000 : 1); };
/** Every limit that has its own page, smallest first. */
export const LIMIT_PAGES = LADDER_ORDER.map((href) => { const kb = kbOf(href); return { href, kb, label: kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB` }; });

/** What to notice in the two files at each limit. One entry per KB page; each says something different. */
export const NOTES: Record<number, { portrait: string; page: string }> = {
  10: { portrait: 'Eyes, nose and mouth are clear, but the picture is small. Zoom in and the edges around the jaw and ears look rough.', page: 'The heading and the table can be read if you look closely. The notes at the foot are almost lines. Do not send a full page this small if you have a choice.' },
  15: { portrait: 'The rough edges around the jaw are nearly gone, and the eyes have a clean outline.', page: 'The main paragraph can be read with effort. The notes at the foot are too small to rely on.' },
  20: { portrait: 'The face holds up well for a form photo. Zoom in on the hair: fine strands have joined into soft streaks.', page: 'The table and the main paragraph are clear. The notes at the foot are very small. Crop to the part your form needs before you accept this.' },
  25: { portrait: 'Skin is smooth, with no visible blocks around the jaw, and the eyelids are sharp.', page: 'Names and marks in the table read easily. The notes at the foot need zoom and patience.' },
  30: { portrait: 'Edges stay clean when you zoom in a little, so a form preview that enlarges the photo is no problem.', page: 'The middle paragraph is comfortable to read. Only the notes at the foot are still hard work.' },
  40: { portrait: 'Next to the 30 KB file you gain width, not a better-looking face. For an ID photo there is little left to win.', page: 'All three paragraphs can be read at full size, the smallest one only just.' },
  50: { portrait: 'Zoom in and single strands of hair start to separate. Detail is no longer the problem at this limit.', page: 'Everything on the page can be read at full size, including the notes. This is the smallest limit we would choose for a whole page of print.' },
  100: { portrait: 'Single hairs and stitches are sharp. A face photo rarely needs more than this.', page: 'Small print is crisp and the stamp keeps its thin inner ring, so a certificate or marksheet stays usable.' },
};
