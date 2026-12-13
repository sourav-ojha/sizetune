// FEATURE-057: landing pages for the photo-effects workbench. One entry per page; copy lives here (not generated) so every page stays unique.
// The measured examples are the real output of src/lib/effects.ts (tests/effect-pages.test.ts re-runs them), not estimates.
import type { EffectsStart } from '../components/EffectsTool';

export interface EffectSection { h2: string; paras: string[] }
export interface EffectPage {
  slug: string;
  /** What the tool opens with on this page. */
  start: EffectsStart;
  /** "contrast": how the effect is named in running text. */
  label: string;
  title: string;
  h1: string;
  description: string;
  lead: string;
  sections: EffectSection[];
  faq: { q: string; a: string }[];
  /** Other effect pages and tools linked as "neighbours". */
  near: string[];
}

export const EFFECT_PAGES: EffectPage[] = [
  {
    slug: 'adjust-image-contrast', start: { contrast: 30 }, label: 'contrast',
    title: 'Increase or Reduce Image Contrast Online | SizeTune',
    h1: 'Adjust image contrast',
    description: 'Raise or lower the contrast of a photo with a slider, see the result before you save, and download it. Runs in your browser, no upload.',
    lead: 'Add a picture and move the contrast slider. It opens at +30, which suits a flat, washed-out photo. Nothing is uploaded.',
    sections: [
      { h2: 'What contrast does to a picture', paras: [
        'Contrast is the gap between the dark and the light parts of a picture. Raising it pushes every colour away from the middle grey, so shadows get darker and highlights get lighter. Lowering it does the opposite and pulls everything towards grey, which gives a soft, faded look.',
        'It is the usual fix for a photo taken through glass, in fog, or of a printed page that came out grey. Scans of documents often look better after a small increase, because the paper turns whiter and the text darker.',
      ] },
      { h2: 'A measured example', paras: [
        'In a test, three grey tones of 90, 120 and 170 were put through a contrast of +30. They became 58, 113 and 205. The gap between the darkest and the lightest tone grew from 80 to 147 steps, almost twice as wide, while the middle tone barely moved.',
        'The same strength on a very bright or very dark area can push a value past the end of the scale. It is then cut off at 0 or 255, so detail in those areas is lost. If a sky turns into a flat white patch, lower the slider a little.',
      ] },
      { h2: 'Brightness and contrast together', paras: [
        'A dark photo usually needs both. Raise the brightness first to lift the whole picture, then add contrast to bring back the depth that the lift flattened. The brightness slider sits right below the contrast one, and you can see both changes in the same preview.',
      ] },
      { h2: 'Transparent PNG files', paras: [
        'Only the colour of each pixel changes. A transparent area stays transparent and a half-see-through edge keeps its opacity, so a logo or a cut-out keeps its shape. Save as PNG to keep that, or as JPG, which fills transparency.',
      ] },
    ],
    faq: [
      { q: 'What is a good contrast value?', a: 'Between +10 and +40 for most photos. Past +60 the picture starts to look harsh and loses detail in the lightest and darkest parts.' },
      { q: 'Can I undo it?', a: 'Move the slider back to 0 and the original is shown again. Your file is never changed; only the downloaded copy has the edit.' },
      { q: 'Is my picture uploaded?', a: 'No. The contrast change is made in your browser, pixel by pixel, and the file never leaves your device. Read the privacy page for details.' },
    ],
    near: ['/adjust-image-brightness/', '/deep-fry-image/', '/motion-blur-image/', '/photo-effects/'],
  },
  {
    slug: 'adjust-image-brightness', start: { brightness: 25 }, label: 'brightness',
    title: 'Make a Picture Brighter or Darker Online | SizeTune',
    h1: 'Adjust image brightness',
    description: 'Brighten a dark photo or darken an overexposed one with one slider and download the result. In your browser, with no upload.',
    lead: 'Add a picture and move the brightness slider. It opens at +25, a gentle lift for a photo taken in poor light. Nothing is uploaded.',
    sections: [
      { h2: 'Brighter and darker, in plain terms', paras: [
        'Brightness adds the same amount of light to every colour in the picture. A positive value makes it lighter, a negative value makes it darker, and 0 leaves it as it was. At +100 every pixel is white and at -100 every pixel is black.',
        'Use it for a photo taken indoors, a screenshot that is too dim, or a scan that came out too dark. A small step of 10 to 30 is usually enough.',
      ] },
      { h2: 'A measured example', paras: [
        'In a test, three grey tones of 60, 100 and 200 were raised by +25. They became 124, 164 and 255. The first two moved up by 64 steps, but the brightest tone would have reached 264, which does not exist, so it stopped at 255.',
        'That is the thing to watch. Once an area reaches pure white it cannot get any lighter, and the detail in it is gone for good. If clouds or a white shirt lose their texture, use a smaller value, or raise the contrast instead of the brightness.',
      ] },
      { h2: 'When brightness is not the right tool', paras: [
        'If only the shadows are too dark while the sky is fine, adding brightness washes out the sky. A photo like that needs a local fix that this page does not offer. For an even, overall correction, it is the quickest option.',
      ] },
      { h2: 'Transparent PNG files', paras: [
        'Only colour changes. Transparent areas stay transparent, so a logo with a see-through background keeps its edges. Download a PNG to keep the transparency.',
      ] },
    ],
    faq: [
      { q: 'Why did bright areas turn flat white?', a: 'A value cannot go above 255. Everything that would pass it ends at pure white, so the slider is best used in small steps.' },
      { q: 'What is the difference from contrast?', a: 'Brightness moves every tone the same distance. Contrast moves tones apart, away from the middle, and changes the gap between dark and light.' },
      { q: 'Is my picture uploaded?', a: 'No. The brightness is changed in your browser and the picture is not sent anywhere. Read the privacy page for details.' },
    ],
    near: ['/adjust-image-contrast/', '/deep-fry-image/', '/motion-blur-image/', '/photo-effects/'],
  },
  {
    slug: 'motion-blur-image', start: { effect: 'motion' }, label: 'motion blur',
    title: 'Add Motion Blur to a Photo Online, Free | SizeTune',
    h1: 'Add motion blur to an image',
    description: 'Smear a photo sideways to fake speed. Choose the blur length, preview it, and download it. Runs in your browser, with no upload.',
    lead: 'Add a picture and the motion blur is already selected. Move the length slider until the picture looks as fast as you want. Nothing is uploaded.',
    sections: [
      { h2: 'What the effect does', paras: [
        'Motion blur imitates a camera that moves, or a subject that moves, while the shutter is open. Every pixel is mixed with its neighbours on the same row, so edges stretch sideways into streaks. The picture stays sharp from top to bottom, and blurs from left to right.',
        'It suits a car, a bike or a runner that should look fast, a banner that needs a sense of movement, or a background that should recede behind text.',
      ] },
      { h2: 'A measured example', paras: [
        'In a test, one white pixel on a black row was blurred with a length of 21. The result was 21 pixels in a row, each with a brightness of 12, because 255 divided by 21 is about 12. The light is not lost; it is spread out. A bigger length gives a longer, fainter streak.',
        'On a large photo the slider is scaled to the picture, so the same setting looks about the same on a 4,000 pixel photo and a small one. The longest blur offered is 200 pixels.',
      ] },
      { h2: 'Getting a good result', paras: [
        'Choose a picture with a clear subject on a plain background. Strong horizontal lines survive the effect, while thin vertical details such as a fence or text turn into a haze. Keep the length modest if the picture needs to stay readable.',
      ] },
      { h2: 'Transparent PNG files', paras: [
        'Transparent pixels do not lend their colour to the blur, so a cut-out does not get a dark halo. Their opacity stays as it was, which means the outline of the shape is not blurred. Save as PNG to keep it.',
      ] },
    ],
    faq: [
      { q: 'Can I blur in another direction?', a: 'This page blurs sideways only. Rotate the picture first on the rotate page, blur it, and rotate it back for a vertical blur.' },
      { q: 'Does it hide faces or text?', a: 'A light blur does not. To hide something, use the blur, pixelate or censor tool, which is made for that.' },
      { q: 'Is my picture uploaded?', a: 'No. The blur is worked out in your browser, so the photo stays on your device. Read the privacy page for details.' },
    ],
    near: ['/deep-fry-image/', '/adjust-image-contrast/', '/adjust-image-brightness/', '/photo-effects/', '/blur-pixelate-censor/'],
  },
  {
    slug: 'deep-fry-image', start: { effect: 'fry' }, label: 'deep fry',
    title: 'Deep Fry a Picture Online, Meme Filter | SizeTune',
    h1: 'Deep fry an image',
    description: 'Give a photo the over-processed meme look: loud colours, crushed shades and harsh contrast. Pick the strength and download it. No upload.',
    lead: 'Add a picture and the deep fry effect is already selected, at a strength of 60. Turn it up for more damage. Nothing is uploaded.',
    sections: [
      { h2: 'What a deep fried picture is', paras: [
        'A deep fried picture looks as if it had been saved, shared and saved again hundreds of times: colours far too strong, a warm orange cast, hard contrast and flat patches in place of smooth shades. It began as a joke about over-compressed pictures, and it is now a style of its own.',
        'This page makes the look in one step, with four changes in a fixed order: the colours become more saturated, a warm tint is added, the contrast is pushed up and the number of shades is cut down to a few.',
      ] },
      { h2: 'A measured example', paras: [
        'In a test, a smooth grey ramp of all 256 steps was fried at a strength of 60. Only 43 different steps were left, which is why smooth skies turn into visible bands. At a strength of 100 only pure black and pure white remain.',
        'A skin tone of 120, 100 and 90 turned into 213, 61 and 0 at strength 60, a strong red-orange. That is the intended joke, and it is also why the effect is a poor choice for a picture that must look natural.',
      ] },
      { h2: 'Choosing a strength', paras: [
        'From 20 to 40 gives a punchy, over-edited photo. Around 60 is the classic meme look. Above 80 the picture is mostly flat colour blocks, and faces may become hard to recognise.',
      ] },
      { h2: 'Transparent PNG files', paras: [
        'Only colour changes; transparent areas stay transparent. Download as PNG to keep them, or as JPG for a smaller file, which also adds to the crunchy look.',
      ] },
    ],
    faq: [
      { q: 'Is the result the same every time?', a: 'Yes. There is no random noise, so the same picture at the same strength always gives the same result.' },
      { q: 'Can I fix a picture I fried too far?', a: 'Move the strength back down. The original is never changed; only the downloaded copy has the effect.' },
      { q: 'Is my picture uploaded?', a: 'No. The frying happens in your browser and nothing is uploaded or stored. Read the privacy page for details.' },
    ],
    near: ['/motion-blur-image/', '/adjust-image-contrast/', '/adjust-image-brightness/', '/photo-effects/'],
  },
];

/** All the words of a page's own prose (headings, paragraphs, questions and answers), one block per line. */
export function effectProse(p: EffectPage): string {
  return [...p.sections.flatMap((s) => [s.h2, ...s.paras]), ...p.faq.flatMap((f) => [f.q, f.a])].join('\n');
}
