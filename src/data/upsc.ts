/** What the UPSC instruction asks of the two files. The numbers are only the starting values of editable fields. */
export interface FileSpec {
  file: 'photo.jpg' | 'signature.jpg';
  minKb: number;
  maxKb: number;
  /** Both sides in pixels. Left out when the instruction names no pixel size. */
  minPx?: number;
  maxPx?: number;
  /** Rules about what the picture shows. A person has to judge these. */
  look: string[];
}

/** Used by server-rendered pages only. Tool pages and their scripts carry no links to other sites, so the link itself is in the photo size guide. */
export const UPSC_SOURCE = { url: 'https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf', readOn: '25 December 2026' };

export const UPSC: { photo: FileSpec; signature: FileSpec } = {
  photo: {
    file: 'photo.jpg', minKb: 20, maxKb: 200,
    look: [
      'Your face covers at least three quarters of the photo.',
      'The background is plain white.',
      'You face the camera, with your head centred, both ears visible and your eyes open.',
      'There are no dark glasses, uniform, shadows or glare.',
      'The photo is in colour and has no signature on it.',
    ],
  },
  signature: {
    file: 'signature.jpg', minKb: 20, maxKb: 100, minPx: 350, maxPx: 500,
    look: [
      'You signed three times, one below another, with a clear gap between signatures.',
      'The ink is black.',
      'The paper is plain white with no lines.',
      'The sheet is upright, and every signature is clear and complete.',
    ],
  },
};
