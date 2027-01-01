import { describe, it, expect } from 'vitest';
import {
  discount, discountPercent, dividesEvenly, formatNumber, formatPlain, formatRupees, marginAndMarkup, mileage, priceFromMargin, priceFromMarkup, readField, splitTip, tripFuel,
} from '../src/lib/money';

const shown = (r: Record<string, number> | null) => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, formatNumber(v)]));

// FEATURE-047 AC-11: a fixed vector for every formula. Expected values are written out by hand, as shown to two decimals.
describe('formulas (AC-2 to AC-5, AC-11)', () => {
  it('discount: final price and amount saved', () => {
    expect(shown(discount(2000, 15))).toEqual({ final: '1,700.00', saved: '300.00' });
    expect(shown(discount(2000, 0))).toEqual({ final: '2,000.00', saved: '0.00' });
    expect(shown(discount(2000, 100))).toEqual({ final: '0.00', saved: '2,000.00' });
  });
  it('discount percent, negative when the sale price is higher', () => {
    expect(formatNumber(discountPercent(2000, 1700)!)).toBe('15.00');
    expect(formatNumber(discountPercent(2000, 2200)!)).toBe('-10.00');
  });
  it('margin and markup, negative for a loss', () => {
    expect(shown(marginAndMarkup(80, 100))).toEqual({ profit: '20.00', margin: '20.00', markup: '25.00' });
    expect(shown(marginAndMarkup(100, 80))).toEqual({ profit: '-20.00', margin: '-25.00', markup: '-20.00' });
  });
  it('selling price from a target margin or markup', () => {
    expect(formatNumber(priceFromMargin(80, 20)!)).toBe('100.00');
    expect(formatNumber(priceFromMarkup(80, 25)!)).toBe('100.00');
  });
  it('tip split', () => {
    expect(shown(splitTip(1200, 10, 4))).toEqual({ tip: '120.00', total: '1,320.00', perPerson: '330.00' });
    expect(shown(splitTip(1200, 0, 1))).toEqual({ tip: '0.00', total: '1,200.00', perPerson: '1,200.00' });
  });
  it('trip fuel and mileage', () => {
    expect(shown(tripFuel(450, 15, 100))).toEqual({ litres: '30.00', cost: '3,000.00', costPerKm: '6.67' });
    expect(formatNumber(mileage(300, 20)!)).toBe('15.00');
  });
});

describe('rounding happens once, at display (AC-11, section 12)', () => {
  it('19.99 less 15% is 16.9915, shown as 16.99', () => {
    expect(discount(19.99, 15)!.final).toBeCloseTo(16.9915, 10);
    expect(shown(discount(19.99, 15))).toEqual({ final: '16.99', saved: '3.00' });
  });
  it('a rounded step is never fed into the next: 100 km at 3 km/L and 100 a litre costs 3,333.33, not 3,333.00', () => {
    expect(shown(tripFuel(100, 3, 100))).toEqual({ litres: '33.33', cost: '3,333.33', costPerKm: '33.33' });
  });
  // GOOD TEST, caught a real bug: 4,551.85 less 90% was shown one paisa too low.
  it('an exact half rounds up although binary fractions sit just below it', () => {
    expect(shown(discount(1.7, 15))!.final).toBe('1.45'); // 1.445, held as 1.4449999999999998
    expect(shown(discount(2.3, 5))!.final).toBe('2.19'); // 2.185
    expect(shown(discount(4551.85, 90))!.final).toBe('455.19'); // 455.185; price minus saving would show 455.18
    expect(shown(discount(9.5, 93))!.final).toBe('0.67'); // 0.665
  });
});

describe('shares that add up to the shown total (section 11)', () => {
  const even = (bill: number, percent: number, people: number) => { const r = splitTip(bill, percent, people)!; return dividesEvenly(r.total, r.perPerson, people); };
  // GOOD TEST, caught a real bug: the same rounding mistake, in shares that have to add up.
  it('compares the amounts as they are shown', () => {
    expect(even(1200, 10, 4)).toBe(true);
    expect(even(1200, 10, 7)).toBe(false);
    expect(even(63, 7.5, 2)).toBe(false); // 67.73 shown, but 2 x 33.86 = 67.72
    expect(even(73, 7.5, 2)).toBe(true); // 78.48 shown, 2 x 39.24
  });
});

describe('impossible input gives null, never NaN or Infinity (AC-10, AC-11)', () => {
  it.each([
    ['discount above 100%', discount(100, 101)], ['negative discount', discount(100, -1)], ['no original price', discountPercent(0, 10)],
    ['cost of 0', marginAndMarkup(0, 10)], ['selling price of 0', marginAndMarkup(10, 0)], ['margin of 100%', priceFromMargin(80, 100)],
    ['margin above 100%', priceFromMargin(80, 120)], ['negative markup', priceFromMarkup(80, -5)], ['0 people', splitTip(100, 10, 0)], ['2.5 people', splitTip(100, 10, 2.5)],
    ['distance 0', tripFuel(0, 15, 100)], ['mileage 0', tripFuel(100, 0, 100)], ['no fuel used', mileage(100, 0)], ['NaN', discount(NaN, 10)],
    ['an answer too large to show exactly', marginAndMarkup(0.000001, 1e11)],
  ])('%s', (_, result) => expect(result).toBeNull());
});

describe('formatting (FR-13)', () => {
  it('groups digits the Indian way, without exponents or a negative zero', () => {
    expect(formatRupees(150000)).toBe('₹1,50,000.00');
    expect(formatRupees(-20)).toBe('-₹20.00');
    expect(formatRupees(-0.001)).toBe('₹0.00');
    expect(formatRupees(1e11)).toBe('₹1,00,00,00,00,000.00');
    expect(formatPlain(0.000001)).toBe('0.000001');
  });
});

describe('reading a field (AC-10, section 11)', () => {
  const money = { name: 'price', unit: 'money' } as const;
  it.each([['2000', 2000], [' ₹ 1,50,000.50 ', 150000.5], ['150,000', 150000], ['.5', 0.5], ['100000000000', 1e11]])('accepts %j', (text, value) => {
    expect(readField(text, money)).toEqual({ value, error: '' });
  });
  it.each(['12,50', '1,5', '0,500', '1.500,00', '1 500', 'abc', '1e5', '-5', '₹', '$5', '15%', '0', '100000000001', '1.1234567'])('refuses %j with a message', (text) => {
    const r = readField(text, money);
    expect(r.value).toBeNull();
    expect(r.error).not.toBe('');
  });
  it('an empty field has no value and no error', () => expect(readField('  ', money)).toEqual({ value: null, error: '' }));
  it('applies the limits of the field', () => {
    const pct = { name: 'discount', unit: 'percent', zero: true, max: 100 } as const;
    expect(readField('15 %', pct).value).toBe(15);
    expect(readField('0', pct).value).toBe(0);
    expect(readField('100', pct).value).toBe(100);
    expect(readField('100.5', pct).error).toMatch(/100 or less/);
    expect(readField('100', { name: 'margin', unit: 'percent', zero: true, below: 100 }).error).toMatch(/below 100/);
    expect(readField('2.5', { name: 'number of people', whole: true }).error).toMatch(/whole number/);
  });
});
