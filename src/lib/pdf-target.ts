// Fits a finished PDF under a size limit by reducing the pictures inside it (FEATURE-021). Pure: the caller supplies the encoder and the PDF builder.
import { MAX_KB_LIMIT, parseNumber } from '../components/tool/options';

/** Most times the PDF is built for one limit, the first (unreduced) build included. */
export const MAX_FIT_BUILDS = 5;

export type Limit = { kind: 'none' } | { kind: 'ok'; kb: number; bytes: number } | { kind: 'bad'; message: string };

/** The typed limit. Here 1 KB is 1,000 bytes, so the file also passes a form that counts 1 KB as 1,024. */
export function parseLimit(raw: string): Limit {
  const p = parseNumber(raw, 'kb');
  if (p.kind === 'empty') return { kind: 'none' };
  if (p.kind === 'bad' || p.value < 1 || p.value > MAX_KB_LIMIT) return { kind: 'bad', message: `Enter a size between 1 and ${MAX_KB_LIMIT.toLocaleString('en-US')} KB, for example 100, or leave it empty.` };
  return { kind: 'ok', kb: p.value, bytes: Math.floor(p.value * 1000) };
}

/** The most bytes any one picture may have so that together they use `budget`: smaller pictures are left as they are and the rest share what remains. */
function capFor(sizes: number[], budget: number): number {
  const ascending = [...sizes].sort((a, b) => a - b);
  let left = budget;
  for (const [i, size] of ascending.entries()) {
    const share = left / (ascending.length - i);
    if (size > share) return Math.max(1, Math.floor(share));
    left -= size;
  }
  return ascending[ascending.length - 1];
}

export interface FitInput<P> {
  /** The pictures at the quality the user chose. */
  pages: P[];
  sizeOf: (page: P) => number;
  maxBytes: number;
  build: (pages: P[]) => Promise<Uint8Array>;
  /** Encodes picture `index` again from its original, at most `maxBytes` if it can, otherwise as small as it can. */
  shrink: (index: number, maxBytes: number) => Promise<P>;
}
export interface FitResult<P> { pdf: Uint8Array; pages: P[]; met: boolean }

/**
 * Builds the PDF and, only while the finished file is over the limit, reduces the largest pictures and builds again.
 * `met: false` means the returned PDF is the smallest one reached.
 */
export async function fitPdf<P>({ pages, sizeOf, maxBytes, build, shrink }: FitInput<P>): Promise<FitResult<P>> {
  const current = [...pages];
  const atMinimum = new Set<number>(); // pictures that could not get as small as they were asked to
  let pdf = await build(current);
  for (let builds = 1; pdf.length > maxBytes && builds < MAX_FIT_BUILDS; builds++) {
    const open = current.map((_, i) => i).filter((i) => !atMinimum.has(i));
    const sizes = open.map((i) => sizeOf(current[i]));
    const rest = pdf.length - sizes.reduce((n, s) => n + s, 0);
    const cap = builds === MAX_FIT_BUILDS - 1 ? 1 : capFor(sizes, maxBytes - rest);
    let changed = false;
    for (const i of open) {
      if (sizeOf(current[i]) <= cap) continue;
      const next = await shrink(i, cap);
      if (sizeOf(next) > cap) atMinimum.add(i);
      if (sizeOf(next) < sizeOf(current[i])) { current[i] = next; changed = true; }
    }
    if (!changed) {
      if (atMinimum.size === current.length) break;
      continue; // the pictures already at their minimum leave less room, so the next pass asks more of the others
    }
    pdf = await build(current);
  }
  return { pdf, pages: current, met: pdf.length <= maxBytes };
}
