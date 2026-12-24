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

/** Bytes in the KB the tool shows (1,024 bytes), cut to one decimal like a file manager, never rounded up past a limit. */
export const shownKb = (bytes: number) => (Math.floor((bytes / 1024) * 10) / 10).toFixed(1);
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
  10: { portrait: 'Eyes, nose and mouth are clear, but the picture is thumbnail-sized and the knit of the jumper is only a hint.', page: 'The heading and the table can just be made out. The notes at the foot are grey lines. A full page does not belong under 10 KB.' },
  15: { portrait: 'There is now enough room for the edge of the hair and the eyelids to look clean instead of stepped.', page: 'The main paragraph can be read with effort. The two smaller paragraphs still cannot be relied on.' },
  20: { portrait: 'The face holds up well for a form photo. Look at the hair: single strands have merged into soft streaks.', page: 'Table and main paragraph are legible, the small notes are not. Crop to the part your form needs before you accept this.' },
  25: { portrait: 'Hair strands separate again and skin stays smooth, with no visible blocks around the jaw.', page: 'Names and marks in the table read easily. The notes at the foot can be guessed more than read.' },
  30: { portrait: 'Big enough to fill a form preview without being stretched, and the irises keep their ring.', page: 'The middle paragraph becomes comfortable. Only the smallest notes still need zooming and patience.' },
  40: { portrait: 'Fabric texture is back across the shoulders. For an ID-style crop there is little left to gain on screen.', page: 'All three paragraphs can be read at full size, the smallest one only just.' },
  50: { portrait: 'Detail is no longer the problem: this file has more pixels than most form previews show.', page: 'Everything on the page can be read at full size, including the notes. This is the first limit we would use for a whole page of print.' },
  100: { portrait: 'Almost every strand and stitch of the original survives. A face photo rarely needs more than this.', page: 'Small print is crisp and the stamp keeps its thin inner ring, so a certificate or marksheet stays usable.' },
};
