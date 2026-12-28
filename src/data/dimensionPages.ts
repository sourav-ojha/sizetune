// FEATURE-054: standard-dimension landing pages. One entry per page; copy lives here (not generated) so every page stays unique.
// FR-3: no page says a size is an official requirement. Figures are computed with the same code the tool runs (toPixels, resolveGeometry),
// so every pixel count on a page is a measured result of that code, not a typed-in number.
import { toPixels, type Unit } from '../components/tool/units';
import { resolveGeometry } from '../lib/engine/dims';

export interface DimSection { h2: string; paras: string[] }
export interface DimensionPage {
  slug: string;
  /** Preselected in the tool: width, height, unit and (print units) DPI. */
  width: number;
  height: number;
  unit: Unit;
  dpi: string;
  /** "A4", "6 x 2 cm": how the size is written on the page. */
  label: string;
  title: string;
  h1: string;
  description: string;
  lead: string;
  sections: DimSection[];
  faq: { q: string; a: string }[];
  /** Pages and tools linked as "nearby sizes". */
  near: string[];
}

interface Computed { w: number; h: number; fitW: number; fitH: number; srcW: number; srcH: number }

/** Output pixels for a size at a DPI, and what a source picture becomes when it is fitted inside that size. */
export function compute(width: number, height: number, unit: Unit, dpi: number, srcW: number, srcH: number): Computed {
  const w = toPixels(width, unit, dpi);
  const h = toPixels(height, unit, dpi);
  const g = resolveGeometry(srcW, srcH, { width: w, height: h, lockAspect: true, fit: 'contain' });
  return { w, h, fitW: g.baseWidth, fitH: g.baseHeight, srcW, srcH };
}

const n = (v: number) => v.toLocaleString('en-US');
const P600 = compute(600, 600, 'px', 300, 4000, 3000);
const A4 = compute(210, 297, 'mm', 300, 4000, 3000);
const S62 = compute(6, 2, 'cm', 300, 1200, 500);
const S5020 = compute(50, 20, 'mm', 300, 1200, 500);
const IN22 = compute(2, 2, 'in', 300, 3024, 4032);
const IN46 = compute(4, 6, 'in', 300, 4000, 3000);

export const DIMENSION_PAGES: DimensionPage[] = [
  {
    slug: 'resize-image-to-600x600-pixel', width: 600, height: 600, unit: 'px', dpi: '', label: '600 x 600 px',
    title: 'Resize Image to 600x600 Pixels Online | SizeTune',
    h1: 'Resize an image to 600 x 600 pixels',
    description: 'Set a picture to 600 x 600 pixels in your browser, without uploading it. See how a wide or tall photo fits a square and how to keep a face centred.',
    lead: 'The tool opens with a width of 600 and a height of 600 pixels already typed in. Add a picture, look at the preview and download the result.',
    sections: [
      { h2: 'What a 600 x 600 pixel square is', paras: [
        'A size of 600 by 600 pixels is a square with 360,000 pixels in it. On a typical phone screen it fills about the width of the display, and on a laptop it is a modest tile. It is a common size for profile pictures, product thumbnails and small listing images, because it is big enough to look sharp on screen and small enough to load quickly.',
        'Pixels are a count of dots, not a physical length. A 600 x 600 pixel picture has no fixed size on paper until a print resolution is chosen, which is why this page works in pixels only and leaves the DPI box empty.',
      ] },
      { h2: 'A measured example', paras: [
        `Take a phone photo that is ${n(P600.srcW)} x ${n(P600.srcH)} pixels. With the default setting, which keeps the whole picture, the tool gives ${n(P600.fitW)} x ${n(P600.fitH)} pixels: the long side lands on 600 and the other side follows the original shape. These numbers come from the same calculation the tool runs on your file.`,
        'If you need exactly 600 x 600 with no empty space, open the menu under the width and height and pick the choice that fills the size. The edges of the longer side are then cropped, so a centred subject survives while a subject near an edge may be cut.',
      ] },
      { h2: 'Getting a face to sit well in a square', paras: [
        'A square crop trims either the sides of a landscape picture or the top and bottom of a portrait one. Before you resize, think about where the face is. If the head sits in the middle of the frame the filled crop works well; if it is off to one side, crop the picture yourself first so the face stays inside the square.',
        'Very small sources are a different case. A picture that is only 300 pixels wide has to be stretched to reach 600, and the tool will warn you about it, because enlarging cannot add detail that was never captured.',
      ] },
      { h2: 'What this page does not claim', paras: [
        'We do not say that any website or form asks for 600 x 600 pixels. Read the instructions of your own upload box for its exact pixel size, accepted file types and file size limit, and use this page only to reach the numbers it names.',
      ] },
    ],
    faq: [
      { q: 'Will my 600 x 600 picture stay a square?', a: 'Only if you choose to fill the size. With the default setting the whole picture is kept, so a wide photo comes out 600 pixels wide and shorter than 600 pixels tall.' },
      { q: 'Is there a file size limit on this page?', a: 'No size limit is set here, so the picture is saved at a good default quality. If your form also names a limit in KB, use the size section of the tool to add it.' },
      { q: 'Is my picture uploaded?', a: 'No. The work happens in your browser, and the file never leaves your device.' },
    ],
    near: ['/resize-image-to-2x2-inch/', '/resize-image-to-a4-size/'],
  },
  {
    slug: 'resize-image-to-a4-size', width: 210, height: 297, unit: 'mm', dpi: '300', label: 'A4',
    title: 'Resize Image to A4 Size (210 x 297 mm) | SizeTune',
    h1: 'Resize an image to A4 size',
    description: 'Set a photo or scan to A4, 210 x 297 mm at 300 DPI, in your browser. See the pixel count, how a landscape photo fits a portrait sheet and how to fill it.',
    lead: 'The tool opens with A4 already typed in: 210 by 297 millimetres at 300 DPI. Add your picture, check the pixel size shown and download it.',
    sections: [
      { h2: 'What A4 means in pixels', paras: [
        `A4 is a sheet of paper that measures 210 by 297 millimetres, about 8.3 by 11.7 inches. A picture only has a size in millimetres once a resolution is chosen. At 300 DPI, a common print setting, A4 works out to ${n(A4.w)} x ${n(A4.h)} pixels; the tool shows this line under the size boxes as you type.`,
        'You can change the DPI box if your printer or form asks for another value. A lower DPI gives fewer pixels and a smaller file, and a higher one gives more pixels for the same paper size.',
      ] },
      { h2: 'A measured example', paras: [
        `A landscape phone photo of ${n(A4.srcW)} x ${n(A4.srcH)} pixels is wider than an upright sheet. Keeping the whole picture, the tool gives ${n(A4.fitW)} x ${n(A4.fitH)} pixels, so the picture spans the full width of the page and leaves blank space above and below when printed. Choosing the fill option instead crops the sides so the picture covers all ${n(A4.w)} x ${n(A4.h)} pixels.`,
      ] },
      { h2: 'Photos, scans and documents', paras: [
        'For a scan of a letter or certificate the shapes already match, so the result is the full sheet and the pixel count is the main thing to check. For a photograph, decide whether you prefer white space or a cropped edge before you save.',
        'Remember that a file with this many pixels is large. A4 at 300 DPI holds roughly nine million pixels, so a form that also caps the file size will need a limit set in the size section of the tool, and some detail will be traded for it.',
      ] },
      { h2: 'What this page does not claim', paras: [
        'We do not state that a particular form, school or office wants A4 images. This page only prepares a picture at the paper size that carries that name, so check your own instructions for the size and format that apply to you.',
      ] },
    ],
    faq: [
      { q: 'Is A4 the same as 8.5 x 11 inches?', a: 'No. A4 is 210 x 297 mm, a little narrower and taller than a letter sheet. Use the unit menu to type a different size if you need the other one.' },
      { q: 'Why does my A4 file have so many pixels?', a: 'Because the page is 210 x 297 mm and the DPI box says 300. Lower the DPI if you want a lighter file, but print quality drops with it.' },
      { q: 'Does it change the DPI stored in the file?', a: 'Yes. The DPI you type is written into the JPEG or PNG, which some programs use when they place the picture on a page.' },
    ],
    near: ['/resize-image-to-4x6-inch/', '/resize-image-to-600x600-pixel/'],
  },
  {
    slug: 'resize-signature-to-6x2-cm', width: 6, height: 2, unit: 'cm', dpi: '300', label: '6 x 2 cm',
    title: 'Resize Signature to 6 x 2 cm (300 DPI) | SizeTune',
    h1: 'Resize a signature to 6 x 2 cm',
    description: 'Fit a signature image to 6 x 2 cm at 300 DPI in your browser. See the pixel size, how a long signature fits the strip and how to keep the ink dark.',
    lead: 'The tool opens with a width of 6 cm and a height of 2 cm at 300 DPI already typed in. Add a signature picture and download the result.',
    sections: [
      { h2: 'A strip three times as wide as it is tall', paras: [
        `A signature box of 6 by 2 centimetres is a flat strip with a 3 to 1 shape. At 300 DPI it measures ${n(S62.w)} x ${n(S62.h)} pixels, which the tool shows under the size boxes. That is plenty of room for a handwritten name, but not for a tall or stacked signature.`,
        'Keep the DPI at 300 unless your own instructions say otherwise. The number changes how many pixels fill the 6 x 2 cm strip, not the physical size you are aiming for.',
      ] },
      { h2: 'A measured example', paras: [
        `Say you photographed a signature and cropped it to ${n(S62.srcW)} x ${n(S62.srcH)} pixels. Keeping the whole picture inside the strip, the tool gives ${n(S62.fitW)} x ${n(S62.fitH)} pixels. The height reaches the full ${n(S62.h)} pixels and the width follows the shape of your crop, so a signature that is not exactly three times as wide as it is tall leaves a little room at the sides.`,
        'To fill the whole strip, choose the fill option in the menu under the width and height. Be careful: it cuts the edges of the longer side, and a signature that runs to the edge of the crop can lose its first or last stroke.',
      ] },
      { h2: 'Keeping the ink dark', paras: [
        'Sign on plain white paper with a dark pen, in daylight, and hold the camera straight above the page. Shadows and creases turn into grey patches that survive shrinking. Crop close to the ink before resizing so the strip is spent on the signature and not on the margin.',
        'For a cleaner result with a white background, the signature tool on this site crops to the ink and sets it on white before it fits a size.',
      ] },
      { h2: 'What this page does not claim', paras: [
        'We do not say that any form asks for a 6 x 2 cm signature. Read the instructions beside your own upload box for the size, file type and file size limit, and use the boxes above to match them.',
      ] },
    ],
    faq: [
      { q: 'How many pixels is 6 x 2 cm?', a: `At 300 DPI it is ${n(S62.w)} x ${n(S62.h)} pixels. At another DPI the count changes in proportion.` },
      { q: 'Can I add a file size limit as well?', a: 'Yes. No limit is set on this page, but you can type a maximum in KB under More options.' },
      { q: 'Is my signature uploaded?', a: 'No. The work happens in your browser, and the picture never leaves your device.' },
    ],
    near: ['/resize-signature-to-50x20-mm/', '/resize-signature/'],
  },
  {
    slug: 'resize-signature-to-50x20-mm', width: 50, height: 20, unit: 'mm', dpi: '300', label: '50 x 20 mm',
    title: 'Resize Signature to 50 x 20 mm Online | SizeTune',
    h1: 'Resize a signature to 50 x 20 mm',
    description: 'Fit a signature picture to 50 x 20 mm at 300 DPI in your browser. Check the pixel count, how it compares with 6 x 2 cm and how to avoid clipped strokes.',
    lead: 'The tool opens with 50 by 20 millimetres at 300 DPI already typed in. Add your signature, check the pixel size shown and download it.',
    sections: [
      { h2: 'Fifty by twenty millimetres', paras: [
        `A box of 50 by 20 millimetres is a strip two and a half times as wide as it is tall. At 300 DPI it is ${n(S5020.w)} x ${n(S5020.h)} pixels, shown under the size boxes. It is a little narrower than a 6 x 2 cm strip, which is ${n(S62.w)} pixels wide at the same resolution, while the height is about the same.`,
        'Because the shape is closer to a square than a 3 to 1 strip, a compact signature fits more naturally here, and a very long one will look small.',
      ] },
      { h2: 'A measured example', paras: [
        `Start from a signature crop of ${n(S5020.srcW)} x ${n(S5020.srcH)} pixels. Keeping the whole picture inside the box, the tool gives ${n(S5020.fitW)} x ${n(S5020.fitH)} pixels. The result is limited by the height, so there is spare width left over. Fill instead of fit, and the width is used in full while the top and bottom are cropped, so check that no stroke is lost.`,
      ] },
      { h2: 'Choosing between millimetres and centimetres', paras: [
        'Both units describe the same physical length: 50 mm equals 5 cm and 20 mm equals 2 cm. Use whichever matches the wording on your own instructions, and switch the unit under More options if you prefer another. Changing the unit empties the width and height, so type the size again in the new unit. The DPI you set is kept.',
        'If your picture looks soft after resizing, the usual cause is a small source. A signature photographed from far away has few pixels on the ink, and shrinking cannot sharpen it. Take a closer photograph and try again.',
      ] },
      { h2: 'What this page does not claim', paras: [
        'We do not claim that any organisation wants a 50 x 20 mm signature. The page sets the numbers that you read from your own form, and nothing more.',
      ] },
    ],
    faq: [
      { q: 'How many pixels is 50 x 20 mm?', a: `At 300 DPI it is ${n(S5020.w)} x ${n(S5020.h)} pixels.` },
      { q: 'Is 50 x 20 mm the same as 5 x 2 cm?', a: 'Yes. Ten millimetres make one centimetre, so the two sizes describe the same rectangle.' },
      { q: 'Does the tool keep a transparent background?', a: 'With a PNG that has transparency, the tool asks for a background colour before it flattens, so you decide what shows behind the ink.' },
    ],
    near: ['/resize-signature-to-6x2-cm/', '/resize-signature/'],
  },
  {
    slug: 'resize-image-to-2x2-inch', width: 2, height: 2, unit: 'in', dpi: '300', label: '2 x 2 inch',
    title: 'Resize Image to 2x2 Inch (600 x 600 px) | SizeTune',
    h1: 'Resize an image to 2 x 2 inches',
    description: 'Set a photo to 2 x 2 inches at 300 DPI in your browser. See the pixel size, how portrait pictures fit a square and how inches relate to centimetres.',
    lead: 'The tool opens with a width and height of 2 inches at 300 DPI already typed in. Add a picture, look at the preview and download the result.',
    sections: [
      { h2: 'Two inches square in pixels', paras: [
        `Two inches is 50.8 millimetres, so a 2 x 2 inch picture is a small square. At 300 DPI that is ${n(IN22.w)} x ${n(IN22.h)} pixels, the same pixel count as the 600 x 600 pixel page. The difference is in the file: this page also writes the 300 DPI value into the picture, so a program that places it on paper makes it two inches wide.`,
        'Change the DPI box if you need another resolution. At 150 DPI the same two inches is only 300 pixels across.',
      ] },
      { h2: 'A measured example', paras: [
        `A portrait phone photo of ${n(IN22.srcW)} x ${n(IN22.srcH)} pixels is taller than a square. Keeping the whole picture, the tool gives ${n(IN22.fitW)} x ${n(IN22.fitH)} pixels, so the height reaches ${n(IN22.h)} and the width is smaller than that. If you want a full square, pick the fill option and the top and bottom of the photograph are cropped.`,
      ] },
      { h2: 'Cropping before you resize', paras: [
        'When the subject is a person, crop to the head and shoulders yourself before you add the file, so the face stays comfortably inside the square instead of being decided by the automatic crop. Leave a little space above the head and keep the face centred.',
        'Prints of this size are small, so a sharp source matters more than a high pixel count. Use a picture taken in good light, and avoid heavy filters that smear the detail.',
      ] },
      { h2: 'What this page does not claim', paras: [
        'We do not state that any form or print service needs a 2 x 2 inch image. This page prepares a square of that size, and the rules that apply to your picture are the ones written on your own instructions.',
      ] },
    ],
    faq: [
      { q: 'How many centimetres is 2 inches?', a: 'Two inches is 5.08 cm, or 50.8 mm. To work in another unit, change it under More options and type the size again.' },
      { q: 'Why is the pixel size the same as the 600 x 600 pixel page?', a: 'At 300 DPI two inches contain 600 pixels. The pixel counts match, and this page also stores the DPI in the file.' },
      { q: 'Is my picture uploaded?', a: 'No. Your photograph is processed on this page by your own browser and is not sent to a server.' },
    ],
    near: ['/resize-image-to-600x600-pixel/', '/resize-image-to-4x6-inch/'],
  },
  {
    slug: 'resize-image-to-4x6-inch', width: 4, height: 6, unit: 'in', dpi: '300', label: '4 x 6 inch',
    title: 'Resize Image to 4x6 Inch (1200 x 1800 px) | SizeTune',
    h1: 'Resize an image to 4 x 6 inches',
    description: 'Set a photo to 4 x 6 inches at 300 DPI in your browser. See the pixel size, how a landscape photo fits an upright print and what to do about the shape.',
    lead: 'The tool opens with 4 by 6 inches at 300 DPI already typed in. Add a picture, check the pixel size shown and download the result.',
    sections: [
      { h2: 'The familiar photo print size', paras: [
        `A print of 4 by 6 inches is about 102 by 152 millimetres, a size many photo labs and home printers use. At 300 DPI it comes to ${n(IN46.w)} x ${n(IN46.h)} pixels, shown under the size boxes. The shape is 2 to 3, which is close to what many cameras record but not the same as a phone's 3 to 4.`,
        'For a sideways print, swap the two numbers so the width is 6 and the height is 4. The pixel count stays the same.',
      ] },
      { h2: 'A measured example', paras: [
        `Take a landscape photo of ${n(IN46.srcW)} x ${n(IN46.srcH)} pixels and an upright 4 x 6 inch box. Keeping the whole picture, the tool gives ${n(IN46.fitW)} x ${n(IN46.fitH)} pixels, so it spans the full ${n(IN46.w)} pixels of the width and leaves empty bands above and below. Swap the numbers to 6 x 4 and the same photo fills far more of the print.`,
      ] },
      { h2: 'When the shape does not match', paras: [
        'A phone picture that is 3 to 4 does not fit 2 to 3 exactly. You can either keep the whole picture and accept a thin border, or fill the print and lose a strip along one edge. Look at the preview and decide before you save; people in the frame near an edge are the ones to protect.',
        'A picture of this size has about two million pixels. If you plan to send it by email as well, use the size section of the tool to add a limit in KB, and check that the result still looks clean at full size.',
      ] },
      { h2: 'What this page does not claim', paras: [
        'We do not say that any form, shop or portal asks for 4 x 6 inches. Treat this page as a quick way to reach the numbers in your own instructions, and read those instructions for the file type and size that apply.',
      ] },
    ],
    faq: [
      { q: 'How many pixels is 4 x 6 inches?', a: `At 300 DPI it is ${n(IN46.w)} x ${n(IN46.h)} pixels. At 200 DPI it would be 800 x 1200.` },
      { q: 'Can I print a landscape 4 x 6?', a: 'Yes. Type 6 as the width and 4 as the height. The tool then fits your picture inside a sideways rectangle.' },
      { q: 'Is 4 x 6 the same shape as A4?', a: 'No. A4 is closer to 1 to 1.41, while 4 x 6 inches is 1 to 1.5, so a picture prepared for one will not match the other without a border or a crop.' },
    ],
    near: ['/resize-image-to-a4-size/', '/resize-image-to-2x2-inch/'],
  },
];

/** The visible prose of a page as one string, one paragraph or heading per line. */
export function dimensionProse(p: DimensionPage): string {
  return [...p.sections.flatMap((s) => [s.h2, ...s.paras]), ...p.faq.flatMap((f) => [f.q, f.a])].join('\n');
}
