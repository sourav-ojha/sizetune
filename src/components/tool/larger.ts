import type { ResultView } from './session';

/** A larger file is what was asked for: more pixels, a higher minimum, or another format with no size limit. Then it is a plain result, not a warning. */
export function largerIsExpected({ data, options }: Pick<ResultView, 'data' | 'options'>): boolean {
  if (data.status === 'raised' || data.width * data.height > data.source.width * data.source.height) return true;
  return options.maxKb == null && options.format != null && options.format !== 'auto';
}
