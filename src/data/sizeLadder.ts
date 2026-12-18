// FEATURE-053: exact-size ladder pages. One entry per page; the copy lives here (not generated) so every page stays unique.
// Tranche 1 only (FR-3): later sizes (5, 60 to 90, 150, 300, 500 KB) ship after Search Console impressions on this batch.
// SizeTune counts 1 KB as 1,000 bytes, so 1 MB is 1,000 KB and 2 MB is 2,000 KB in the tool.

export interface LadderSection { h2: string; paras: string[] }
export interface LadderPage {
  slug: string;
  /** Maximum preselected in the tool, in KB. */
  maxKb: number;
  /** "25 KB", "1 MB": how the limit is written on the page. */
  label: string;
  title: string;
  h1: string;
  description: string;
  lead: string;
  sections: LadderSection[];
  faq: { q: string; a: string }[];
}

export const SIZE_LADDER: LadderPage[] = [
  {
    slug: 'resize-image-to-10kb', maxKb: 10, label: '10 KB',
    title: 'Resize Image to 10 KB Online | SizeTune',
    h1: 'Resize an image to 10 KB',
    description: 'Get a small photo or scan under 10 KB in your browser without uploading it. See what survives at 10 KB, which pictures suit it and what to do if it is tight.',
    lead: 'The tool below starts with a 10 KB maximum already selected. Add a picture, look at the preview and download the result. Change the numbers if your form says something else.',
    sections: [
      { h2: 'What a 10 KB picture really is', paras: [
        'Ten kilobytes is about the size of a short email with no attachment. A picture that small is a thumbnail, not a photograph: expect something close to a postage stamp on screen, and a face that is recognisable but soft.',
        'Forms ask for 10 KB when they store thousands of small images cheaply, for example a tiny passport-style photo or a scan of a stamp. If yours is one of them, crop closely first, because every pixel you remove is room for the pixels that matter.',
      ] },
      { h2: 'Which pictures suit 10 KB', paras: [
        'Plain subjects do best: a face on a flat backdrop, a black signature on white, a simple logo. Busy scenes, patterned clothing and fine text fall apart, because the file has too few bytes to describe the detail.',
        'If you need a signature this small, the signature tool is the better start. It crops to the ink and puts it on white, which saves more than lowering quality can.',
      ] },
      { h2: 'If the result looks too rough', paras: [
        'Check that the original is not already tiny and blurry; shrinking cannot add detail. Try a tighter crop, then let the tool pick the pixel size. If the form allows 15 KB or 20 KB, the next sizes give noticeably cleaner faces for very little extra weight.',
      ] },
      { h2: 'An example at 10 KB', paras: [
        'Someone applying for a library card online is asked for a face photo of no more than 10 KB. Their phone picture is two megabytes. They crop to the head and shoulders, drop it into the tool, and the preview shows how small the face becomes. The aim is a file that is a tiny fraction of the original and still shows who is in the picture.',
      ] },
    ],
    faq: [
      { q: 'Can a face still be clear at 10 KB?', a: 'Yes, if the photo is cropped to head and shoulders on a plain background. Wide shots lose their detail first.' },
      { q: 'Why does my file come out smaller than 10 KB?', a: 'The tool aims under the limit, not exactly at it. A simple picture can finish well below 10 KB, and that is fine for a maximum.' },
      { q: 'Is my picture uploaded?', a: 'No. The work happens in your browser, and the file never leaves your device.' },
    ],
  },
  {
    slug: 'resize-image-to-15kb', maxKb: 15, label: '15 KB',
    title: 'Compress Image to 15 KB Online, Free | SizeTune',
    h1: 'Compress an image to 15 KB',
    description: 'Shrink a photo to 15 KB or less in your browser. Learn why 15 KB is a good middle ground between very small and comfortable, and how to protect a face.',
    lead: 'The tool below opens with a 15 KB maximum chosen for you. Add your file, check how it looks and download it. If your form lists a minimum as well, enter that too.',
    sections: [
      { h2: 'Why forms pick 15 KB', paras: [
        'Fifteen kilobytes sits between the tightest limits and the roomy ones. It is a common choice for application portals that want a recognisable face and a legible signature without storing large files. You get a little more room than at 10 KB, and the difference shows most in skin tones and edges.',
        'In practice that extra five kilobytes lets the tool keep slightly more pixels, so a head-and-shoulders photo looks less blocky around the hairline.',
      ] },
      { h2: 'A short routine that works', paras: [
        'Crop first, so the tool spends its budget on the person and not the wall behind them. Then add the file and let the tool choose the pixel size. Read the reported size and dimensions against what your form states.',
        'Zoom the preview to full size on the eyes and any printed text. If the text is unreadable, your picture needs a different layout, not a different number.',
      ] },
      { h2: 'Fifteen, ten or twenty', paras: [
        'If your form says up to 15 KB, stay at 15 KB. Going lower than asked saves nothing and costs clarity. If a portal rejects the file anyway, the cause is often the way it counts kilobytes or a separate pixel-size rule, not the file itself.',
      ] },
      { h2: 'An example at 15 KB', paras: [
        'A candidate registering for a training course must attach a photo and a signature, each no larger than 15 KB. They shrink the photo here, keep the signature in its own tool, and check both results at full size. The aim is a clear face and a dark signature on white, each under the limit.',
      ] },
    ],
    faq: [
      { q: 'Is 15 KB enough for a document scan?', a: 'Only for very simple pages. Small print blurs quickly at this size, so check the preview before you upload.' },
      { q: 'Does the tool change the picture shape?', a: 'It keeps the proportions unless you ask for a specific width and height in the settings.' },
      { q: 'Can I compress several pictures at once?', a: 'Yes. Add more than one file and download the results together as a ZIP; each file is checked against the limit on its own.' },
    ],
  },
  {
    slug: 'resize-image-to-25kb', maxKb: 25, label: '25 KB',
    title: 'Reduce Image Size to 25 KB Online | SizeTune',
    h1: 'Reduce an image to 25 KB',
    description: 'Bring a photo under 25 KB in your browser, no upload. For forms that ask for 25 KB: what to crop, what to expect and how to check the final file.',
    lead: 'The tool below starts with a 25 KB maximum already selected. Add a photo, compare it with the preview and download the result. You can change the limit at any time.',
    sections: [
      { h2: 'The 25 KB middle of the ladder', paras: [
        'A 25 KB limit is a quarter of a hundred, and it is a comfortable size for a portrait. A cropped photo usually keeps a clear face and natural skin at this weight, which is why it appears on forms that ask for a passport-style picture alongside a few documents.',
        'It is also the first size where a simple scan of a short certificate stays readable, as long as the text is large and the page is mostly white.',
      ] },
      { h2: 'Photo, scan or signature', paras: [
        'A photo benefits from a tight crop. A scan benefits from keeping more pixels and accepting a lower quality number. A signature belongs in the signature tool, which crops to the ink and avoids the grey haze that a full page leaves.',
        'Decide which of the three you have before you start, because each is best served by a different setting in the tool.',
      ] },
      { h2: 'Before you submit', paras: [
        'Read the reported size in the result, and check it against the number on your form. If a portal still refuses the file, send it from the folder where you saved it, because chat apps and email programs can re-compress a picture on the way.',
      ] },
      { h2: 'An example at 25 KB', paras: [
        "A parent filling in a school admission form is told the child's photo must be 25 KB or less. The original from a phone is over three megabytes. After a tight crop, the tool brings it under the limit while keeping the eyes sharp, and the reported size shows whether it fits before the file is uploaded.",
      ] },
    ],
    faq: [
      { q: 'How much smaller than my original will it be?', a: 'A phone photo is often several megabytes, so a 25 KB result is a small fraction of it. The tool shows the before and after sizes.' },
      { q: 'Why is there a 1 KB difference between sites?', a: 'Some count 1 KB as 1,000 bytes and others as 1,024. SizeTune aims under the lower count, so the file passes either way.' },
      { q: 'Does the picture leave my device?', a: 'No. Everything runs in your browser.' },
    ],
  },
  {
    slug: 'resize-image-to-30kb', maxKb: 30, label: '30 KB',
    title: 'Resize a Photo to 30 KB Online, No Upload | SizeTune',
    h1: 'Resize a photo to 30 KB',
    description: 'Make a photo 30 KB or smaller without sending it anywhere. Tips for keeping detail at 30 KB, how it compares with 25 and 40 KB, and how to confirm it.',
    lead: 'The tool below begins with a 30 KB maximum selected for you. Add your photo, look over the preview and download the file. Adjust the settings if your form wants something different.',
    sections: [
      { h2: 'Where 30 KB helps', paras: [
        'Thirty kilobytes is a popular figure for exam and job application portals that collect thousands of photos. It is small enough to keep their storage light, and large enough for a face that a person can match against you at a desk.',
        'Compared with 25 KB you gain a little headroom, which the tool turns into extra pixels or smoother tones. Compared with 40 KB you give up a little sharpness in hair and fabric.',
      ] },
      { h2: 'Getting a clean result', paras: [
        'Start from the largest, sharpest original you have rather than a screenshot or a forwarded copy. A picture that has already been compressed hard has less to give, and it tends to show blocky patches when squeezed again.',
        'Crop out empty space, choose quality-first if your form fixes the width and height, and choose dimensions-first if it only names a size in KB.',
      ] },
      { h2: 'Checks worth making', paras: [
        'Look at the eyes and the outline of the face at full size. Check the reported dimensions against the form. If the portal asks for a minimum size too, enter it so the tool does not go lower than needed.',
      ] },
      { h2: 'An example at 30 KB', paras: [
        'An applicant to a professional register needs a recent photo under 30 KB and has only a scan of an older print. The scan is large and slightly grey. They crop the borders, let the tool reduce the pixel size, and the preview shows whether the portrait is even and readable enough to send.',
      ] },
    ],
    faq: [
      { q: 'Is 30 KB enough for a passport-style photo?', a: 'Usually yes, once it is cropped to the head and shoulders. Check the preview and the pixel size your form requires.' },
      { q: 'Can I set a range such as 20 to 30 KB?', a: 'Yes. Enter both a minimum and a maximum in the tool and it works inside that range.' },
      { q: 'What formats can I start from?', a: 'Common ones such as JPEG, PNG and WebP. JPEG output is usually the smallest for photographs.' },
    ],
  },
  {
    slug: 'resize-image-to-40kb', maxKb: 40, label: '40 KB',
    title: 'Resize Image to 40 KB or Less Online | SizeTune',
    h1: 'Resize an image to 40 KB',
    description: 'Keep a picture under 40 KB in your browser while holding on to as much detail as the limit allows. Notes on portraits, scans and what to check.',
    lead: 'The tool below opens with a 40 KB maximum already in place. Add a picture, read the preview and download the result. Change the limit if your form names another one.',
    sections: [
      { h2: 'What 40 KB can hold', paras: [
        'At forty kilobytes a portrait looks properly clear: hair has texture, and skin shows gentle gradients instead of flat patches. This is the size where many portals stop asking you to compromise on the face and start asking you to watch the paperwork.',
        'A one-page scan with ordinary printed text becomes workable here, provided you scan in black and white or high contrast and avoid colour backgrounds.',
      ] },
      { h2: 'Scans and certificates', paras: [
        'Text compresses poorly because every letter has hard edges. To keep it readable at 40 KB, scan at a moderate resolution, crop off the margins and avoid shadows from the page edge. Read the preview at full size before you download.',
        'If the text still smears, the page may simply hold too much for this limit, and splitting a long document across two uploads may be the only honest answer.',
      ] },
      { h2: 'Just under the next step', paras: [
        'Forty sits just below the 50 KB limit that many forms use. If yours allows 50, the next page gives a visible improvement on faces. If it allows only 40, stay there and let the tool do the balancing.',
      ] },
      { h2: 'An example at 40 KB', paras: [
        "A student uploading a marksheet to a scholarship portal faces a 40 KB limit for a single page. They scan in black and white, crop the margins, and run the file through the tool. The preview shows whether the printed lines are still readable, and the reported size shows whether the file fits.",
      ] },
    ],
    faq: [
      { q: 'Will a colour photo stay colourful at 40 KB?', a: 'Yes, it stays a colour photo. Lowering the quality can flatten very fine colour differences, so check skin tones in the preview.' },
      { q: 'Why does my file report a size slightly under 40 KB?', a: 'The tool aims under your limit with a small safety margin, so it passes whichever way a site counts kilobytes.' },
      { q: 'Can I keep the original and a smaller copy?', a: 'Yes. Your original is never changed; you download a new file.' },
    ],
  },
  {
    slug: 'resize-image-to-1mb', maxKb: 1000, label: '1 MB',
    title: 'Compress Image to 1 MB Online | SizeTune',
    h1: 'Compress an image to 1 MB',
    description: 'Get a large photo down to 1 MB in your browser without uploading it. For email and forms that cap files at one megabyte, with tips to keep it sharp.',
    lead: 'The tool below starts with a maximum of 1,000 KB, which is 1 MB. Add your picture, check the preview and download the result. You can enter another number at any time.',
    sections: [
      { h2: 'Megabytes and kilobytes', paras: [
        'The tool works in kilobytes, so a limit of 1 MB is entered as 1,000 KB. SizeTune counts 1 KB as 1,000 bytes. Some systems count 1,024, which would make a megabyte slightly larger, so a file that fits the lower count passes the higher one as well.',
        'If you are unsure how your form counts, work to the lower figure.',
      ] },
      { h2: 'Who needs a 1 MB file', paras: [
        'One megabyte is a common ceiling for email attachments in older systems, for job and school portals, and for forms that accept full-page documents. A modern phone photo is several times that, so the tool shrinks it without turning it into a thumbnail.',
        'At this size you rarely need to give up detail you can see. The tool lowers the quality first and keeps your pixel size where it can, and the result often looks close to the original on a normal screen.',
      ] },
      { h2: 'When to pick other settings', paras: [
        'For a document with small text, keep more pixels and accept a lower quality number. For a photograph, let the tool reduce the pixel size instead. If the picture is already under 1 MB, you may not need to change it at all, so compare the sizes the tool reports.',
      ] },
      { h2: 'An example at 1 MB', paras: [
        'A freelancer needs to email a product photo through a client system that rejects attachments over one megabyte. The camera file is six megabytes. The tool reduces it to under 1,000 KB, the preview shows how close it looks to the original, and the reported size shows whether it fits.',
      ] },
    ],
    faq: [
      { q: 'Is 1 MB the same as 1,000 KB or 1,024 KB?', a: 'It depends on who counts. This page uses 1,000 KB, which is the safer figure because the file also fits where 1,024 is used.' },
      { q: 'Will a 1 MB photo look noticeably worse?', a: 'Usually not on a normal screen. You may see a difference only when you zoom in a long way.' },
      { q: 'Is my file sent to a server?', a: 'No. It is compressed in your browser and stays on your device.' },
    ],
  },
  {
    slug: 'resize-image-to-2mb', maxKb: 2000, label: '2 MB',
    title: 'Reduce Image Size to 2 MB Online | SizeTune',
    h1: 'Reduce an image to 2 MB',
    description: 'Bring a large photo or scan under 2 MB in your browser with no upload. For forms and attachments with a two-megabyte limit, keeping as much quality as you can.',
    lead: 'The tool below starts with a 2,000 KB maximum, which is 2 MB. Add your picture, check the result and download it. Change the number if your form names a different limit.',
    sections: [
      { h2: 'Two megabytes in kilobytes', paras: [
        'The tool counts in kilobytes, so 2 MB appears as 2,000 KB. SizeTune uses 1 KB as 1,000 bytes. A system that counts 1,024 sees a file that fits the lower count as comfortably inside its limit.',
      ] },
      { h2: 'A generous limit that is still easy to miss', paras: [
        'Two megabytes sounds roomy, yet a recent phone camera can produce a single photo of five megabytes or more, and a multi-page scan can pass the limit quickly. Higher resolution cameras and raw-style exports often exceed it without any visible reason.',
        'Because the budget is generous, the tool can keep your pixel dimensions where it can and lower quality only a little, so the picture should look close to the original.',
      ] },
      { h2: 'Sending several pictures', paras: [
        'If an email or portal caps the total, not each file, shrink every picture and add the sizes up before you send. The tool lets you add more than one file and download them together, with each checked on its own.',
        'For a very large panorama or a scan of a poster, the tool may need to reduce pixels to reach the limit, and it will tell you the new dimensions.',
      ] },
      { h2: 'An example at 2 MB', paras: [
        'A tenant uploading proof of address to a housing portal is told every file must stay under two megabytes. Their phone scan is nearly four. They run it through the tool, read the new dimensions, and download a file under the limit, then check that the text is still crisp.',
      ] },
    ],
    faq: [
      { q: 'Will the tool change the picture shape?', a: 'No. It keeps the proportions unless you set a width and height yourself.' },
      { q: 'What if my picture is already under 2 MB?', a: 'Compare the before and after sizes the tool shows. If the result is not smaller, keep your original file.' },
      { q: 'Does it keep the date and camera details?', a: 'Not necessarily. The saved copy is a new picture, so extra details such as location may not be carried across.' },
    ],
  },
];

/** Every exact-size page in ladder order: ladder pages interleaved with the existing 20, 50 and 100 KB pages. */
export const LADDER_ORDER: string[] = [
  '/resize-image-to-10kb/', '/resize-image-to-15kb/', '/resize-image-to-20kb/', '/resize-image-to-25kb/', '/resize-image-to-30kb/',
  '/resize-image-to-40kb/', '/resize-image-to-50kb/', '/resize-image-to-100kb/', '/resize-image-to-1mb/', '/resize-image-to-2mb/',
];

/** The previous and next page along the ladder (one at an end). */
export function neighbours(slug: string): string[] {
  const i = LADDER_ORDER.indexOf(`/${slug}/`);
  if (i < 0) return [];
  return [LADDER_ORDER[i - 1], LADDER_ORDER[i + 1]].filter((x): x is string => Boolean(x));
}

export const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** The visible prose of a page as one string, one paragraph or heading per line. */
export function proseText(p: LadderPage): string {
  return [
    ...p.sections.flatMap((s) => [s.h2, ...s.paras]),
    ...p.faq.flatMap((f) => [f.q, f.a]),
  ].join('\n');
}
