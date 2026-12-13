// FEATURE-055: format-pair converter landing pages. One entry per page; copy lives here (not generated) so every page stays unique.
// Sizes quoted in the copy were measured by encoding the committed test fixtures (tests/fixtures) with sharp at JPEG quality 85,
// the quality the tool uses, so they are results of a real conversion, written as "about" because browsers encode a little differently.
export interface ConverterSection { h2: string; paras: string[] }
export interface ConverterPage {
  slug: string;
  /** Format the tool opens with. */
  format: 'jpeg' | 'png';
  /** 'any' opens the picker that also reads AVIF and JFIF; 'image' reads JPG, PNG and WebP. */
  reads: 'image' | 'any';
  /** "JPG to PNG": how the pair is written on the page. */
  label: string;
  title: string;
  h1: string;
  description: string;
  lead: string;
  sections: ConverterSection[];
  faq: { q: string; a: string }[];
  /** Other converter and tool pages linked as "neighbours". */
  near: string[];
}

export const CONVERTER_PAGES: ConverterPage[] = [
  {
    slug: 'jpg-to-png', format: 'png', reads: 'image', label: 'JPG to PNG',
    title: 'Convert JPG to PNG Online, No Upload | SizeTune',
    h1: 'Convert JPG to PNG',
    description: 'Turn a JPG into a PNG in your browser, with no upload and no sign-up. See why the PNG is much larger and when the conversion is still the right choice.',
    lead: 'Add a JPG picture and download it as a PNG. The tool opens with PNG chosen and no size limit, and your picture stays on this device.',
    sections: [
      { h2: 'When a PNG is what you need', paras: [
        'People usually ask for a PNG because a program or form insists on it: a design tool that only places PNG files, a site that rejects JPG, or a workflow where the picture will be edited and saved several times. A PNG does not lose detail each time it is saved, while a JPG does, so a picture that will be touched up again is safer in PNG.',
        'Converting does not bring back detail that the JPG already threw away. The PNG holds exactly the pixels of the JPG you add, no better and no worse.',
      ] },
      { h2: 'A measured example: the file gets bigger', paras: [
        'In a test, a 1,200 x 800 pixel photo that was about 80 KB as a JPG came out at about 880 KB as a PNG, roughly eleven times larger. A PNG stores every pixel exactly, and a photograph has too much fine variation for that to be cheap.',
        'If a portal states a maximum size, a PNG made from a photo will often break it. Keep the JPG for photographs and use PNG only where the format itself is required.',
      ] },
      { h2: 'What does not change', paras: [
        'A JPG has no transparent areas, so the PNG has none either: the converted picture is fully filled. If you want a see-through background, the PNG format can hold one, but you have to remove the background in an editor first. An animated source gives a still picture from its first frame.',
      ] },
      { h2: 'How to convert', paras: [
        'Drag the JPG onto the box or choose it. PNG is already selected as the output. Check the preview and download the file. It runs in your browser, so a corrupt or unreadable file shows a clear message instead of a download.',
      ] },
    ],
    faq: [
      { q: 'Will the PNG look better than the JPG?', a: 'No. It looks the same, because it keeps the pixels the JPG already had. The gain is that further saving does not add new loss.' },
      { q: 'Why is my PNG so much bigger?', a: 'PNG compresses without loss, which works well for flat graphics and poorly for photographs. A photo as PNG is commonly ten times the JPG size.' },
      { q: 'Is the picture uploaded?', a: 'No. The conversion happens in your browser. Read the privacy page for details.' },
    ],
    near: ['/png-to-jpeg/', '/webp-to-png/', '/png-to-jpg/', '/image-to-jpg/'],
  },
  {
    slug: 'png-to-jpeg', format: 'jpeg', reads: 'image', label: 'PNG to JPEG',
    title: 'Convert PNG to JPEG Online, White Background | SizeTune',
    h1: 'Convert PNG to JPEG',
    description: 'Save a PNG as a JPEG in your browser, with no upload. Transparent areas turn white, and you can see how much smaller a photo becomes.',
    lead: 'Add a PNG picture and download it as a JPEG. The tool opens with JPEG chosen and no size limit. Transparent areas are filled with white unless you pick another colour.',
    sections: [
      { h2: 'Why people convert PNG to JPEG', paras: [
        'A screenshot of a photo, a scan saved as PNG or an export from a design program is often far bigger than it needs to be. Many forms say "JPEG only", and a file renamed from .png to .jpeg is still a PNG inside, so the form may reject it. Converting rewrites the file properly.',
      ] },
      { h2: 'A measured example', paras: [
        'In a test, a 256 x 256 pixel PNG of detailed texture that was about 197 KB came out at about 47 KB as a JPEG, roughly four times smaller. A flat logo or a line drawing shrinks less and can show faint speckle near sharp edges, so look at the preview before you download.',
      ] },
      { h2: 'Transparency becomes white', paras: [
        'A JPEG cannot hold see-through pixels. Anything transparent in the PNG is flattened onto white, and the page tells you so. If the picture will sit on a dark page, choose black or a custom colour in the background setting before you download, otherwise a white box can show around it.',
        'In a test, an 800 x 600 PNG with a transparent corner went from about 28 KB to about 14 KB, and the corner came out white.',
      ] },
      { h2: 'Animated and unusual files', paras: [
        'An animated PNG becomes a still picture from its first frame. A damaged file, or one that is not really a picture, shows an error and nothing is downloaded.',
      ] },
    ],
    faq: [
      { q: 'Is JPEG the same as JPG?', a: 'Yes. The two names mean the same format. Files saved here use the .jpg ending, which every program reads.' },
      { q: 'What happens to a transparent background?', a: 'It is filled with white by default, because JPEG cannot store transparency. You can pick black or a custom colour instead.' },
      { q: 'Can I set a size limit in KB?', a: 'Yes. Type the maximum in the tool and it lowers quality and then pixels to fit, or use the KB resizer from the link on this page.' },
    ],
    near: ['/png-to-jpg/', '/jpg-to-png/', '/jpeg-to-jpg/', '/image-to-jpg/'],
  },
  {
    slug: 'webp-to-png', format: 'png', reads: 'image', label: 'WebP to PNG',
    title: 'Convert WebP to PNG Online, No Upload | SizeTune',
    h1: 'Convert WebP to PNG',
    description: 'Open a WebP picture and save it as a PNG in your browser, with no upload. Keeps transparency, and shows how much larger a photo becomes.',
    lead: 'Add a WebP picture and download it as a PNG. The tool opens with PNG chosen and no size limit. Transparent WebP files keep their see-through areas.',
    sections: [
      { h2: 'Why a WebP needs to become a PNG', paras: [
        'WebP is common on the web, so a picture saved from a site or a chat app often ends in .webp. Older editors, print services and many upload forms do not open it. PNG is understood almost everywhere, which makes it a safe format to hand over.',
      ] },
      { h2: 'Transparency is kept', paras: [
        'Unlike a JPG, a PNG can hold transparent pixels, so a WebP sticker or logo with a see-through background stays see-through. This is the main reason to pick PNG here rather than JPG. An animated WebP becomes a still picture from its first frame, and the page says so.',
      ] },
      { h2: 'A measured example: expect a bigger file', paras: [
        'WebP compresses photographs very well. In a test, an 800 x 600 pixel photo that was about 27 KB as a WebP came out at about 394 KB as a PNG, roughly fifteen times larger. That is normal, because PNG keeps every pixel exactly.',
        'If the file must also stay small, convert to JPG instead, or give the KB resizer the limit your form states.',
      ] },
      { h2: 'How to convert', paras: [
        'Drag the WebP onto the box or choose it, check the preview and download the PNG. The work is done by your browser, so nothing is uploaded. A damaged file shows a clear message.',
      ] },
      { h2: 'When PNG is the wrong answer', paras: [
        'Some forms ask for a small file and also name a format. A PNG made from a photograph is unlikely to fit under a limit of a few hundred KB, and no setting on this page can change that, because the format keeps every pixel. In that case choose JPG, which gives up a little detail for a much smaller file, or reduce the pixel size first so there is less to store.',
      ] },
    ],
    faq: [
      { q: 'Does the PNG keep transparency?', a: 'Yes. Transparent areas in the WebP stay transparent in the PNG.' },
      { q: 'Why is the PNG so much larger?', a: 'WebP is built to be small, while PNG stores pixels without loss. Photographs show the biggest gap.' },
      { q: 'Should I use PNG or JPG?', a: 'Use PNG for logos, screenshots and anything transparent. Use JPG for photographs where size matters, on the WebP to JPG page.' },
    ],
    near: ['/webp-to-jpg/', '/jpg-to-png/', '/avif-jfif-to-jpg/', '/image-to-jpg/'],
  },
  {
    slug: 'jpeg-to-jpg', format: 'jpeg', reads: 'image', label: 'JPEG to JPG',
    title: 'Convert JPEG to JPG Online, Fix the File Ending | SizeTune',
    h1: 'Convert JPEG to JPG',
    description: 'Save a .jpeg picture as a .jpg file in your browser, with no upload. Explains that the formats are the same and when re-saving helps.',
    lead: 'Add a .jpeg picture and download it as a .jpg file. JPEG and JPG are the same format, so this only changes the ending and writes a clean copy.',
    sections: [
      { h2: 'JPEG and JPG are the same thing', paras: [
        'The two spellings come from old systems that allowed only three letters in a file ending. The picture inside is identical. Some upload forms still check the ending and refuse .jpeg, which is why a plain rename is what people look for.',
        'Here the picture is read and written again as a fresh JPG, so the file inside matches the ending. That also drops information a form may not like, such as a picture that was stored in an unusual way.',
      ] },
      { h2: 'A measured example: a second save can add a little', paras: [
        'Writing a JPEG again is a lossy step. In a test, a 1,200 x 800 pixel photo of about 80 KB came out at about 87 KB after saving at quality 85, so the file did not shrink and a trace of detail was lost.',
        'If you only need the new ending and the best quality, a rename on your device is enough for most forms. Use this page when the rename was refused, or when you want the clean copy.',
      ] },
      { h2: 'What to do if the file is too large', paras: [
        'Re-saving rarely reduces size. If a form states a limit in KB, type it as the maximum in the tool, or open the KB resizer from the link on this page.',
      ] },
      { h2: 'Steps', paras: [
        'Add the .jpeg picture by dragging it onto the box or choosing it. Keep JPEG as the output, look at the preview and download the file. The name you receive ends in .jpg. A phone photo keeps its upright direction, and a file that is damaged or is not really a picture shows an error instead of a download.',
      ] },
    ],
    faq: [
      { q: 'Is JPEG better than JPG?', a: 'No. They are two names for one format, and every program that opens one opens the other.' },
      { q: 'Will quality drop?', a: 'Slightly, because a JPEG is saved again at quality 85 out of 100. For most pictures the difference is hard to see.' },
      { q: 'Does it work on a PNG?', a: 'Yes. A PNG is converted to a JPG, with transparent areas filled white. See the PNG to JPEG page for details.' },
    ],
    near: ['/png-to-jpeg/', '/png-to-jpg/', '/image-to-jpg/', '/resize-image-to-100kb/'],
  },
  {
    slug: 'image-to-jpg', format: 'jpeg', reads: 'any', label: 'image to JPG',
    title: 'Convert Any Image to JPG or JPEG Online | SizeTune',
    h1: 'Convert any image to JPG',
    description: 'Turn a PNG, WebP, AVIF or JFIF picture into a JPG in your browser, with no upload. One page for any common format, with white fill for transparency.',
    lead: 'Add a PNG, WebP, AVIF, JFIF or JPG picture and download it as a JPG. The tool opens with JPEG chosen and no size limit.',
    sections: [
      { h2: 'One page for common formats', paras: [
        'When you do not know what format a file is, this page accepts the common ones: PNG, WebP, AVIF, JFIF and JPG. The format is read from the file itself, not from its ending, so a mislabelled file is still opened correctly. Anything else, such as HEIC, ICO or SVG, is refused with a clear message because this page does not read those.',
      ] },
      { h2: 'Transparency and animation', paras: [
        'A JPG cannot hold see-through pixels, so transparent areas are filled with white unless you pick black or another colour. Animated files give a still picture from the first frame, which the page states.',
      ] },
      { h2: 'A measured example', paras: [
        'In a test, an 800 x 600 pixel WebP photo of about 27 KB came out at about 40 KB as a JPG, a little larger because WebP compresses better. A PNG photo goes the other way and usually becomes several times smaller.',
      ] },
      { h2: 'Pages for a single pair', paras: [
        'If you know the pair, a page for it explains the details: PNG to JPEG, WebP to JPG or AVIF and JFIF to JPG. To keep the format as PNG instead, use JPG to PNG or WebP to PNG.',
      ] },
      { h2: 'Large and unusual files', paras: [
        'A file over 8 MB can take a few seconds to open, and a picture of more than 16 megapixels is refused, because not every phone or laptop can handle that many pixels at once. If your browser is too old to open AVIF, the page says so and leaves the file alone. For a photograph that must also fit under a size limit, set the maximum in KB in the tool or use the KB resizer.',
      ] },
      { h2: 'Why choose JPG as the target', paras: [
        'JPG is the format that almost every upload form, office program and print service accepts, which makes it the safest choice when you are unsure what the receiving side can read. It is also the smallest of the widely accepted formats for photographs, so it helps when a form is strict about size as well.',
      ] },
    ],
    faq: [
      { q: 'Which formats can I add?', a: 'PNG, WebP, AVIF, JFIF and JPG. Other formats are refused with a message.' },
      { q: 'Is JPG the same as JPEG?', a: 'Yes. The result is a normal picture that every program and form reads.' },
      { q: 'Is anything uploaded?', a: 'No. Everything happens in your browser, and the picture is gone when you close the page.' },
    ],
    near: ['/png-to-jpeg/', '/webp-to-jpg/', '/avif-jfif-to-jpg/', '/jpeg-to-jpg/'],
  },
];

/** All visible copy of a page, for tests that count words and compare pages. */
export function converterProse(p: ConverterPage): string {
  return [...p.sections.flatMap((s) => [s.h2, ...s.paras]), ...p.faq.flatMap((f) => [f.q, f.a])].join('\n');
}
