import { describe, expect, it } from 'vitest';
import { largerIsExpected } from '../src/components/tool/larger';
import type { ResultView } from '../src/components/tool/session';

const view = (options: Partial<ResultView['options']>, data: { status?: string; width?: number; height?: number } = {}) => ({
  options, data: { status: 'ok', width: 100, height: 50, bytes: 900, source: { bytes: 500, width: 100, height: 50 }, ...data },
}) as unknown as ResultView;

describe('largerIsExpected', () => {
  it('a chosen format with no size limit', () => expect(largerIsExpected(view({ format: 'png' }))).toBe(true));
  it('more pixels than the original, even with a limit', () => expect(largerIsExpected(view({ format: 'jpeg', maxKb: 50 }, { width: 200, height: 100 }))).toBe(true));
  it('raised to a minimum', () => expect(largerIsExpected(view({ minKb: 20 }, { status: 'raised' }))).toBe(true));
  it('with a size limit it is a warning', () => expect(largerIsExpected(view({ format: 'jpeg', maxKb: 200 }))).toBe(false));
  it('with the format kept as it was it is a warning', () => expect(largerIsExpected(view({ format: 'auto' }))).toBe(false));
});
