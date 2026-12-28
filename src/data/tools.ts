// The single list of published tools (FEATURE-012 FR-5). The hub page, the related-tools block and the tests read it.
// Add a tool here once its page exists; the hub and the sitemap pick it up. No URLs to other sites belong in this file.
export type FamilyKey = 'size' | 'dimensions' | 'signature' | 'convert' | 'pdf' | 'social' | 'calculators' | 'text' | 'generators' | 'developer';

export const FAMILIES: Record<FamilyKey, { label: string; blurb: string }> = {
  size: { label: 'Resize a photo to a size in KB', blurb: 'For forms that name a maximum file size.' },
  dimensions: { label: 'Resize a photo to exact dimensions', blurb: 'For forms and prints that name a width and height.' },
  signature: { label: 'Signatures and thumb prints', blurb: 'Crop to the ink and fit a small limit.' },
  convert: { label: 'Convert, rotate and check', blurb: 'Change a format, fix the direction or test a file before you upload.' },
  pdf: { label: 'PDF and ZIP tools', blurb: 'Make, join, split, turn and number PDFs, and pack or open a ZIP, without uploading anything.' },
  social: { label: 'Social images and icons', blurb: 'Sizes for feeds, thumbnails and websites.' },
  text: { label: 'Text tools', blurb: 'Count words and characters, change case or make filler text.' },
  generators: { label: 'Generators', blurb: 'Make a code to print or share, an equation as a picture, or a placeholder image.' },
  developer: { label: 'Developer tools', blurb: 'Convert data between formats, tidy code, encode base64, format JSON and make UUIDs and hashes, all in your browser.' },
  calculators: { label: 'Calculators and timers', blurb: 'Work out an age, the days between two dates, a discount, a profit margin or the fuel for a trip.' },
};

export interface Tool {
  href: string;
  title: string;
  blurb: string;
  family: FamilyKey;
  /** Hrefs of related tools, six at most; the first two also show beside a result. When omitted, four tools of the same family are used. */
  related?: string[];
}

export const TOOLS: Tool[] = [
  { href: '/', title: 'Image resizer', family: 'size', blurb: 'Reduce any photo to the KB limit you choose, with a preview and the real before and after sizes.' },
  { href: '/resize-image-to-20kb/', title: 'Resize to 20 KB', family: 'size', blurb: 'Opens the resizer with 20 KB as the maximum, with tips for keeping faces readable.', related: ['/resize-image-to-15kb/', '/resize-image-to-25kb/', '/resize-image-to-50kb/', '/kb-mb-size-converter/'] },
  { href: '/resize-image-to-50kb/', title: 'Resize to 50 KB', family: 'size', blurb: 'Opens the resizer with 50 KB as the maximum, with advice for portraits versus document scans.', related: ['/resize-image-to-40kb/', '/resize-image-to-100kb/', '/', '/kb-mb-size-converter/'] },
  { href: '/resize-image-to-100kb/', title: 'Resize to 100 KB', family: 'size', blurb: 'Opens the resizer with 100 KB as the maximum, for photos that need more detail than 20 KB allows.', related: ['/resize-image-to-50kb/', '/resize-image-to-1mb/', '/', '/kb-mb-size-converter/'] },
  { href: '/resize-image-to-10kb/', title: 'Resize to 10 KB', family: 'size', blurb: 'Opens the resizer with 10 KB as the maximum, very small, for tiny photos and stamp-sized scans.', related: ['/resize-image-to-15kb/', '/'] },
  { href: '/resize-image-to-15kb/', title: 'Resize to 15 KB', family: 'size', blurb: 'Opens the resizer with 15 KB as the maximum, a middle ground between very small and comfortable.', related: ['/resize-image-to-10kb/', '/resize-image-to-20kb/', '/'] },
  { href: '/resize-image-to-25kb/', title: 'Resize to 25 KB', family: 'size', blurb: 'Opens the resizer with 25 KB as the maximum, enough room for a clear portrait.', related: ['/resize-image-to-20kb/', '/resize-image-to-30kb/', '/'] },
  { href: '/resize-image-to-30kb/', title: 'Resize to 30 KB', family: 'size', blurb: 'Opens the resizer with 30 KB as the maximum, common for exam and job application photos.', related: ['/resize-image-to-25kb/', '/resize-image-to-40kb/', '/'] },
  { href: '/resize-image-to-40kb/', title: 'Resize to 40 KB', family: 'size', blurb: 'Opens the resizer with 40 KB as the maximum, just under 50 KB, with room for a simple scan.', related: ['/resize-image-to-30kb/', '/resize-image-to-50kb/', '/'] },
  { href: '/resize-image-to-1mb/', title: 'Resize to 1 MB', family: 'size', blurb: 'Opens the resizer with 1 MB (1,000 KB) as the maximum, for email and portals that cap files at one megabyte.', related: ['/resize-image-to-100kb/', '/resize-image-to-2mb/', '/'] },
  { href: '/resize-image-to-2mb/', title: 'Resize to 2 MB', family: 'size', blurb: 'Opens the resizer with 2 MB (2,000 KB) as the maximum, for large phone photos and scans that need to stay sharp.', related: ['/resize-image-to-1mb/', '/'] },
  { href: '/resize-image-to-600x600-pixel/', title: 'Resize to 600 x 600 pixels', family: 'dimensions', blurb: 'Opens the resizer with 600 x 600 pixels typed in, with advice on fitting a wide or tall photo to a square.', related: ['/resize-image-to-2x2-inch/', '/resize-image-to-a4-size/', '/'] },
  { href: '/resize-image-to-a4-size/', title: 'Resize to A4 size', family: 'dimensions', blurb: 'Opens the resizer with A4 (210 x 297 mm at 300 DPI) typed in, with the pixel count worked out.', related: ['/resize-image-to-4x6-inch/', '/resize-image-to-600x600-pixel/', '/', '/image-to-pdf/', '/adjust-image-contrast/'] },
  { href: '/resize-image-to-2x2-inch/', title: 'Resize to 2 x 2 inches', family: 'dimensions', blurb: 'Opens the resizer with 2 x 2 inches at 300 DPI typed in, a 600 x 600 pixel square.', related: ['/resize-image-to-600x600-pixel/', '/resize-image-to-4x6-inch/', '/'] },
  { href: '/resize-image-to-4x6-inch/', title: 'Resize to 4 x 6 inches', family: 'dimensions', blurb: 'Opens the resizer with 4 x 6 inches at 300 DPI typed in, with advice on the shape of the print.', related: ['/resize-image-to-a4-size/', '/resize-image-to-2x2-inch/', '/', '/adjust-image-brightness/', '/adjust-image-contrast/'] },
  { href: '/resize-signature-to-6x2-cm/', title: 'Signature to 6 x 2 cm', family: 'dimensions', blurb: 'Opens the resizer with 6 x 2 cm at 300 DPI typed in, for a flat signature strip.', related: ['/resize-signature-to-50x20-mm/', '/resize-signature/', '/'] },
  { href: '/resize-signature-to-50x20-mm/', title: 'Signature to 50 x 20 mm', family: 'dimensions', blurb: 'Opens the resizer with 50 x 20 mm at 300 DPI typed in, for a compact signature box.', related: ['/resize-signature-to-6x2-cm/', '/resize-signature/', '/'] },
  { href: '/resize-signature/', title: 'Resize a signature (20 KB)', family: 'signature', blurb: 'Crop a signature to the ink, put it on white and shrink it to your limit.' },
  { href: '/upsc-photo-signature-resizer/', title: 'UPSC photo and triple signature', family: 'signature', blurb: 'Crop your photo, fit a sheet of three signatures and check both files against the UPSC limits that can be measured.', related: ['/resize-signature/', '/check-image-size/', '/resize-image-to-100kb/', '/'] },
  { href: '/resize-thumb-impression/', title: 'Thumb impression resizer', family: 'signature', blurb: 'Crop a thumb print to a square, 240 x 240 px and 20 to 50 KB to start with, and check the file before you save it.', related: ['/resize-signature/', '/check-image-size/', '/image-dpi-checker-converter/', '/'] },
  { href: '/resize-signature-to-10kb/', title: 'Signature to 10 KB', family: 'signature', blurb: 'The signature tool with a 10 KB maximum already set.' },
  { href: '/webp-to-jpg/', title: 'WebP to JPG', family: 'convert', blurb: 'Turn a WebP picture into a JPG, with an optional size limit.', related: ['/png-to-jpg/', '/check-image-size/', '/image-to-jpg/', '/avif-jfif-to-jpg/', '/jpeg-to-jpg/', '/png-to-jpeg/'] },
  { href: '/avif-jfif-to-jpg/', title: 'AVIF and JFIF to JPG', family: 'convert', blurb: 'Turn an AVIF or JFIF picture into a JPG or PNG in your browser, when a form will not take it.', related: ['/webp-to-jpg/', '/png-to-jpg/', '/image-to-jpg/', '/'] },
  { href: '/png-to-jpg/', title: 'PNG to JPG', family: 'convert', blurb: 'Turn a PNG into a JPG on a background colour you pick, with an optional size limit.', related: ['/webp-to-jpg/', '/jpg-to-png/', '/png-to-jpeg/', '/avif-jfif-to-jpg/', '/image-to-jpg/', '/jpeg-to-jpg/'] },
  { href: '/jpg-to-png/', title: 'JPG to PNG', family: 'convert', blurb: 'Turn a JPG into a PNG in your browser, and see why the PNG is so much larger.', related: ['/png-to-jpeg/', '/webp-to-png/', '/png-to-jpg/'] },
  { href: '/png-to-jpeg/', title: 'PNG to JPEG', family: 'convert', blurb: 'Save a PNG as a JPEG with transparent areas filled white, and see how much smaller it gets.', related: ['/png-to-jpg/', '/jpg-to-png/', '/jpeg-to-jpg/'] },
  { href: '/webp-to-png/', title: 'WebP to PNG', family: 'convert', blurb: 'Turn a WebP picture into a PNG that keeps its transparency.', related: ['/webp-to-jpg/', '/jpg-to-png/', '/avif-jfif-to-jpg/', '/png-to-jpeg/'] },
  { href: '/jpeg-to-jpg/', title: 'JPEG to JPG', family: 'convert', blurb: 'Save a .jpeg picture as a .jpg file, and learn why the two are the same format.', related: ['/png-to-jpeg/', '/png-to-jpg/', '/image-to-jpg/'] },
  { href: '/image-to-jpg/', title: 'Any image to JPG', family: 'convert', blurb: 'Turn a PNG, WebP, AVIF or JFIF picture into a JPG from one page.', related: ['/png-to-jpeg/', '/webp-to-jpg/', '/avif-jfif-to-jpg/'] },
  { href: '/rotate-image/', title: 'Rotate or flip an image', family: 'convert', blurb: 'Turn a picture the right way up or mirror it, then save it under a size limit.', related: ['/', '/check-image-size/', '/webp-to-jpg/', '/remove-exif-data/', '/adjust-image-brightness/'] },
  { href: '/check-image-size/', title: 'Check an image', family: 'convert', blurb: 'See whether a file passes a size, pixel and format rule before you upload it.', related: ['/', '/rotate-image/', '/resize-image-to-100kb/', '/image-dpi-checker-converter/', '/jpeg-to-jpg/', '/exif-viewer/'] },
  { href: '/remove-exif-data/', title: 'Remove EXIF data from a photo', family: 'convert', blurb: 'Strip location, camera details and other hidden metadata from a JPEG, PNG or WebP photo and download a clean copy.', related: ['/', '/blur-pixelate-censor/', '/check-image-size/', '/rotate-image/', '/exif-viewer/'] },
  { href: '/exif-viewer/', title: 'EXIF viewer and image compare', family: 'convert', blurb: 'Read the camera, date, settings and GPS location stored in a photo, or compare two images with a before and after slider.', related: ['/remove-exif-data/', '/image-dpi-checker-converter/', '/check-image-size/', '/blur-pixelate-censor/'] },
  { href: '/image-dpi-checker-converter/', title: 'Image DPI checker and converter', family: 'convert', blurb: 'See the DPI stored in a JPG or PNG and save a copy at 200, 300, 600 or a custom DPI without changing the pixels.', related: ['/check-image-size/', '/', '/resize-image-to-a4-size/', '/remove-exif-data/', '/barcode-generator/', '/exif-viewer/'] },
  { href: '/instagram-image-resizer/', title: 'Instagram image sizes', family: 'social', blurb: 'Fit a picture to Instagram feed and Reel cover sizes, cropped or whole.', related: ['/linkedin-image-resizer/', '/youtube-thumbnail-resizer/', '/instagram-grid-splitter/', '/add-watermark-to-photo/', '/fancy-text-generator/', '/meme-maker/'] },
  { href: '/linkedin-image-resizer/', title: 'LinkedIn image sizes', family: 'social', blurb: 'Fit a picture to LinkedIn cover, logo and link image sizes.' },
  { href: '/youtube-thumbnail-resizer/', title: 'YouTube thumbnail resizer', family: 'social', blurb: 'Make a 16:9 thumbnail and keep it under the upload limit.', related: ['/instagram-image-resizer/', '/linkedin-image-resizer/', '/instagram-grid-splitter/', '/adjust-image-brightness/', '/meme-maker/'] },
  { href: '/instagram-grid-splitter/', title: 'Instagram grid splitter', family: 'social', blurb: 'Split one picture into 3, 6 or 9 square tiles for a profile grid and download them all in one ZIP.', related: ['/instagram-image-resizer/', '/crop-shapes/', '/join-images/'] },
  { href: '/favicon-generator/', title: 'Favicon and app icon generator', family: 'social', blurb: 'Make an ICO, a PNG set, a web manifest and a ZIP from one image.', related: ['/instagram-image-resizer/', '/linkedin-image-resizer/', '/colour-picker-from-image/', '/jpg-to-png/', '/code-formatter/', '/developer-converters/'] },
  { href: '/date-calculators/', title: 'Date and time calculators', family: 'calculators', blurb: 'Age from a date of birth, days between two dates, and Unix timestamps with a time zone.', related: ['/timers-and-notepad/', '/price-and-cost-calculators/', '/developer-converters/', '/data-converter/', '/text-tools/'] },
  { href: '/text-tools/', title: 'Text tools: word counter, case, duplicate lines, sort and compare', family: 'text', blurb: 'Count words, change case, make filler text, remove duplicate lines, sort lines, compare two texts, find and replace, repeat or reverse text, make a URL slug and time a reading.', related: ['/fancy-text-generator/', '/code-formatter/', '/data-converter/', '/developer-converters/', '/text-to-handwriting/', '/qr-code-generator/'] },
  { href: '/data-converter/', title: 'CSV, JSON, XML and YAML converter', family: 'developer', blurb: 'Convert between CSV, JSON, XML and YAML from pasted text or a file, then copy or download the result.', related: ['/code-formatter/', '/text-tools/', '/'] },
  { href: '/code-formatter/', title: 'SQL and HTML formatter, minifier, URL encoder and px to rem', family: 'developer', blurb: 'Format SQL and HTML, minify JSON, HTML and CSS, encode and decode URLs, and convert px to rem.', related: ['/data-converter/', '/text-tools/', '/'] },
  { href: '/developer-converters/', title: 'Base64, hex to RGBA, JSON formatter, UUID and hash generator', family: 'developer', blurb: 'Encode and decode base64 text and images, convert hex to RGBA, format and minify JSON, make UUIDs and SHA hashes.', related: ['/data-converter/', '/code-formatter/', '/date-calculators/', '/text-tools/', '/dummy-image-generator/'] },
  { href: '/fancy-text-generator/', title: 'Fancy text generator', family: 'text', blurb: 'Turn text into bold, script, gothic, circled and other Unicode styles with a copy button for each, make emoji letters, and get username and bio ideas.', related: ['/text-tools/', '/text-to-handwriting/', '/whatsapp-link-generator/', '/'] },
  { href: '/qr-code-generator/', title: 'QR code generator', family: 'generators', blurb: 'Make a QR code for a web address, text, Wi-Fi network, contact card (vCard) or UPI payment request and download it as PNG or SVG.', related: ['/barcode-generator/', '/whatsapp-link-generator/', '/text-tools/', '/code-formatter/'] },
  { href: '/barcode-generator/', title: 'Barcode generator', family: 'generators', blurb: 'Make a Code 128 or EAN-13 barcode for a product code and download it as a PNG or an SVG.', related: ['/qr-code-generator/', '/price-and-cost-calculators/', '/whatsapp-link-generator/', '/text-tools/', '/'] },
  { href: '/whatsapp-link-generator/', title: 'WhatsApp link generator', family: 'generators', blurb: 'Build a wa.me click-to-chat link from a phone number and an optional message, then copy it or open it.', related: ['/qr-code-generator/', '/fancy-text-generator/', '/barcode-generator/', '/text-tools/'] },
  { href: '/latex-to-image/', title: 'LaTeX to image', family: 'generators', blurb: 'Type a LaTeX equation, see it rendered and download it as a PNG or an SVG.', related: ['/qr-code-generator/', '/text-to-handwriting/', '/text-tools/', '/', '/dummy-image-generator/'] },
  { href: '/dummy-image-generator/', title: 'Dummy image generator', family: 'generators', blurb: 'Make a placeholder JPG or PNG in any size and colour, one or a whole set, even with an exact file size to test an upload.', related: ['/kb-mb-size-converter/', '/', '/developer-converters/', '/check-image-size/', '/zip-and-unzip-files/'] },
  { href: '/signature-maker/', title: 'Signature maker', family: 'signature', blurb: 'Draw or type a signature, save it as a transparent PNG or white JPG, and resize it to a size in KB.', related: ['/resize-signature/', '/merge-photo-and-signature/', '/text-to-handwriting/', '/resize-signature-to-10kb/'] },
  { href: '/text-to-handwriting/', title: 'Text to handwriting', family: 'text', blurb: 'Write typed text out in a handwriting font on plain, ruled or squared paper, one image per page.', related: ['/signature-maker/', '/text-tools/', '/image-to-pdf/', '/latex-to-image/', '/fancy-text-generator/'] },
  { href: '/add-name-date-to-photo/', title: 'Add name and date to a photo', family: 'convert', blurb: 'Put a name and date on a strip under a photo or on the photo, then save a JPG or resize it to a size in KB.', related: ['/photo-effects/', '/colour-picker-from-image/', '/rotate-image/', '/check-image-size/'] },
  { href: '/merge-photo-and-signature/', title: 'Merge photo and signature', family: 'signature', blurb: 'Put a photo and a signature on one picture, stacked or side by side, and shrink it to a size limit.', related: ['/resize-signature/', '/signature-maker/', '/join-images/', '/add-name-date-to-photo/'] },
  { href: '/image-to-pdf/', title: 'Image to PDF and JPG to PDF', family: 'pdf', blurb: 'Put one or more JPG, PNG or WebP pictures into a single PDF, in the order you choose, built in your browser.', related: ['/join-images/', '/', '/image-to-jpg/', '/check-image-size/', '/zip-and-unzip-files/'] },
  { href: '/merge-pdf/', title: 'Merge PDF', family: 'pdf', blurb: 'Join two or more PDF files into one, in the order you choose, built in your browser.', related: ['/split-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/', '/image-to-pdf/', '/zip-and-unzip-files/'] },
  { href: '/split-pdf/', title: 'Split PDF and extract pages', family: 'pdf', blurb: 'Keep the pages you type, such as 1-3, 5, as one PDF or as one file for each range.', related: ['/merge-pdf/', '/rotate-pdf/', '/add-page-numbers-to-pdf/', '/image-to-pdf/', '/zip-and-unzip-files/'] },
  { href: '/rotate-pdf/', title: 'Rotate PDF pages', family: 'pdf', blurb: 'Turn all, odd, even or chosen pages of a PDF by 90, 180 or 270 degrees.', related: ['/merge-pdf/', '/split-pdf/', '/add-page-numbers-to-pdf/', '/rotate-image/'] },
  { href: '/add-page-numbers-to-pdf/', title: 'Add page numbers to a PDF', family: 'pdf', blurb: 'Number the pages of a PDF from a page you choose, at the position and size you choose.', related: ['/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/image-to-pdf/'] },
  { href: '/zip-and-unzip-files/', title: 'ZIP maker and unzip', family: 'pdf', blurb: 'Put several files into one ZIP, or open a ZIP and download one file or all of them.', related: ['/merge-pdf/', '/image-to-pdf/', '/kb-mb-size-converter/', '/'] },
  { href: '/crop-shapes/', title: 'Crop shapes and aspect ratio', family: 'convert', blurb: 'Cut a photo out along a drawn line, round the corners of a square, or change the aspect ratio by cropping or adding a border.', related: ['/join-images/', '/blur-pixelate-censor/', '/photo-effects/', '/colour-picker-from-image/', '/add-watermark-to-photo/'] },
  { href: '/join-images/', title: 'Join images', family: 'convert', blurb: 'Join several pictures into one, side by side, one under another or in a grid, then shrink it to a KB limit.', related: ['/merge-photo-and-signature/', '/crop-shapes/', '/blur-pixelate-censor/', '/'] },
  { href: '/blur-pixelate-censor/', title: 'Blur, pixelate or black out', family: 'convert', blurb: 'Hide a face, number or text in a photo with a rectangle or brush, then pixelate, blur or black it out.', related: ['/remove-exif-data/', '/crop-shapes/', '/add-watermark-to-photo/', '/motion-blur-image/', '/join-images/', '/add-name-date-to-photo/'] },
  { href: '/photo-effects/', title: 'Photo effects, border and logo', family: 'convert', blurb: 'Turn a photo grayscale, black and white, pixel art, motion blurred or deep fried, adjust contrast and brightness, add a border and your logo, then resize it to a KB limit.', related: ['/adjust-image-contrast/', '/deep-fry-image/', '/add-name-date-to-photo/', '/colour-picker-from-image/', '/add-watermark-to-photo/', '/join-images/'] },
  { href: '/adjust-image-contrast/', title: 'Adjust image contrast', family: 'convert', blurb: 'Raise or lower the contrast of a photo with a slider and download the result.', related: ['/adjust-image-brightness/', '/photo-effects/', '/deep-fry-image/'] },
  { href: '/adjust-image-brightness/', title: 'Adjust image brightness', family: 'convert', blurb: 'Brighten a dark photo or darken a bright one with a slider.', related: ['/adjust-image-contrast/', '/photo-effects/', '/motion-blur-image/'] },
  { href: '/motion-blur-image/', title: 'Motion blur an image', family: 'convert', blurb: 'Smear a photo sideways to suggest speed, with a blur length you choose.', related: ['/deep-fry-image/', '/photo-effects/', '/blur-pixelate-censor/'] },
  { href: '/deep-fry-image/', title: 'Deep fry an image', family: 'convert', blurb: 'Give a photo the over-processed meme look, with a strength slider.', related: ['/motion-blur-image/', '/photo-effects/', '/adjust-image-contrast/'] },
  { href: '/colour-picker-from-image/', title: 'Colour picker from an image', family: 'convert', blurb: 'Click any spot on a picture to read its colour as HEX, RGB and HSL, then copy it.', related: ['/photo-effects/', '/crop-shapes/', '/blur-pixelate-censor/', '/add-name-date-to-photo/'] },
  { href: '/add-watermark-to-photo/', title: 'Add a watermark, text or logo to a photo', family: 'convert', blurb: 'Tile a text watermark over a photo, write a line of text on it or place your logo, then save a JPG or PNG or resize it to a size in KB.', related: ['/photo-effects/', '/add-name-date-to-photo/', '/blur-pixelate-censor/', '/crop-shapes/'] },
  { href: '/meme-maker/', title: 'Meme maker', family: 'convert', blurb: 'Put top and bottom text on a picture in the classic meme style, preview it live and download a JPG or PNG.', related: ['/add-watermark-to-photo/', '/deep-fry-image/', '/add-name-date-to-photo/', '/'] },
  { href: '/timers-and-notepad/', title: 'Timers and notepad', family: 'calculators', blurb: 'A countdown timer, pomodoro timer and stopwatch with laps, plus a notepad that keeps your text on this device.', related: ['/date-calculators/', '/price-and-cost-calculators/', '/text-tools/', '/kb-mb-size-converter/'] },
  { href: '/price-and-cost-calculators/', title: 'Discount, margin, tip and fuel cost calculators', family: 'calculators', blurb: 'Work out a sale price, profit margin and markup, a tip split or the fuel cost and mileage of a trip, in rupees, with the formula shown.', related: ['/date-calculators/', '/barcode-generator/', '/timers-and-notepad/'] },
  { href: '/kb-mb-size-converter/', title: 'KB and MB size converter', family: 'size', blurb: 'Convert bytes, KB, MB and GB and see the 1,000 and 1,024 answers side by side.', related: ['/', '/check-image-size/', '/resize-image-to-100kb/', '/dummy-image-generator/'] },
];

const byHref = new Map(TOOLS.map((t) => [t.href, t]));

/** Related tools for a page path; empty (never throws) for unknown paths or when none exist. */
export function relatedTools(href: string): Tool[] {
  const self = byHref.get(href);
  if (!self) return [];
  const hrefs = self.related ?? TOOLS.filter((t) => t.family === self.family).map((t) => t.href);
  const out = hrefs.filter((h) => h !== href && byHref.has(h)).map((h) => byHref.get(h)!);
  if (out.length < 2) for (const t of TOOLS) if (t.href !== href && !out.includes(t) && out.length < 3) out.push(t);
  return out.slice(0, self.related ? 6 : 4);
}

/** The first two related tools, trimmed to what the result panel shows (it is sent to the page as a prop). */
export const nextTools = (href: string) => relatedTools(href).slice(0, 2).map(({ href, title }) => ({ href, title }));

/** Families that have at least one tool, in display order. */
export function toolsByFamily() {
  return (Object.keys(FAMILIES) as FamilyKey[])
    .map((k) => ({ key: k, ...FAMILIES[k], tools: TOOLS.filter((t) => t.family === k) }))
    .filter((g) => g.tools.length > 0);
}

/** The first `cap` tools of every family, for the compact directory on the home page (the home page itself is left out). */
export function featuredByFamily(cap: number) {
  return toolsByFamily()
    .map((g) => ({ ...g, tools: g.tools.filter((t) => t.href !== '/').slice(0, cap) }))
    .filter((g) => g.tools.length > 0);
}
