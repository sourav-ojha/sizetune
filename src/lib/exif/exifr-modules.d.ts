// exifr ships types for its bundles only. These are the parts of its modular source (see "Modularity" in its README) that read-tags.ts uses.
declare module 'exifr/src/options.mjs' {
  export class Options { constructor(options: Record<string, unknown>) }
}
declare module 'exifr/src/segment-parsers/tiff-exif.mjs' {
  import type { Options } from 'exifr/src/options.mjs';
  type Block = Record<string, unknown>;
  export class TiffExif {
    constructor(chunk: Uint8Array, options: Options, file: Uint8Array);
    errors: string[];
    parse(): Promise<{ ifd0?: Block; exif?: Block; gps?: Block; interop?: Block; makerNote?: unknown; userComment?: unknown }>;
  }
}
declare module 'exifr/src/dicts/*';
