// Price and cost calculations (FEATURE-047). Pure functions: no DOM, no network, no storage.
// Amounts stay unrounded between steps and are rounded once, when they are formatted.

/** Largest number a field accepts (₹10,000 crore) and largest answer shown. Up to here a double still holds the paise exactly enough. */
const MAX_INPUT = 1e11;
const MAX_RESULT = 1e12;
const MAX_DECIMALS = 6;

const positive = (...n: number[]): boolean => n.every((x) => Number.isFinite(x) && x > 0);
const notNegative = (n: number): boolean => Number.isFinite(n) && n >= 0;

/** Null unless every figure is a number small enough to show. */
function checked<T extends Record<string, number>>(result: T): T | null {
  return Object.values(result).every((n) => Math.abs(n) <= MAX_RESULT) ? result : null;
}
const checkedOne = (n: number): number | null => (checked({ n }) ? n : null);

/** Price after `percent` off, and the amount saved. */
export function discount(price: number, percent: number) {
  if (!positive(price) || !notNegative(percent) || percent > 100) return null;
  // Not price minus saving: that subtraction can leave an exact half just low, and show a paisa too little.
  return checked({ final: (price * (100 - percent)) / 100, saved: (price * percent) / 100 });
}

/** Discount in percent; negative when the sale price is above the original. */
export function discountPercent(price: number, sale: number): number | null {
  return positive(price) && notNegative(sale) ? checkedOne(((price - sale) / price) * 100) : null;
}

/** Margin is profit as a share of the selling price, markup is profit as a share of the cost. All three are negative for a loss. */
export function marginAndMarkup(cost: number, price: number) {
  if (!positive(cost, price)) return null;
  const profit = price - cost;
  return checked({ profit, margin: (profit / price) * 100, markup: (profit / cost) * 100 });
}

export function priceFromMargin(cost: number, margin: number): number | null {
  return positive(cost) && notNegative(margin) && margin < 100 ? checkedOne((cost * 100) / (100 - margin)) : null;
}

export function priceFromMarkup(cost: number, markup: number): number | null {
  return positive(cost) && notNegative(markup) ? checkedOne(cost + (cost * markup) / 100) : null;
}

export function splitTip(bill: number, percent: number, people: number) {
  if (!positive(bill, people) || !notNegative(percent) || !Number.isInteger(people)) return null;
  const tip = (bill * percent) / 100;
  const total = bill + tip;
  return checked({ tip, total, perPerson: total / people });
}

/** Distance in km, mileage in km per litre, price per litre. */
export function tripFuel(distance: number, kmPerLitre: number, pricePerLitre: number) {
  if (!positive(distance, kmPerLitre, pricePerLitre)) return null;
  const litres = distance / kmPerLitre;
  const cost = litres * pricePerLitre;
  return checked({ litres, cost, costPerKm: cost / distance });
}

/** Mileage in km per litre from the distance driven and the fuel used. */
export function mileage(distance: number, litres: number): number | null {
  return positive(distance, litres) ? checkedOne(distance / litres) : null;
}

const twoDecimals = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const asTyped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: MAX_DECIMALS });

function signed(n: number, prefix: string): string {
  // 15 significant digits drop binary noise first, so 1.005 (held as 1.00499999999999989) rounds up as it does on paper.
  const text = twoDecimals.format(Number(Math.abs(n).toPrecision(15)));
  return `${n < 0 && /[1-9]/.test(text) ? '-' : ''}${prefix}${text}`;
}

/** Two decimals with Indian digit grouping: 150000 is "1,50,000.00". */
export const formatNumber = (n: number): string => signed(n, '');
export const formatRupees = (n: number): string => signed(n, '₹');
/** True when the shares, as shown, add up to the total as shown. */
export function dividesEvenly(total: number, share: number, people: number): boolean {
  const paise = (n: number) => Number(formatNumber(n).replace(/\D/g, ''));
  return paise(share) * people === paise(total);
}
/** A number as the person typed it, grouped, for the worked formula. */
export const formatPlain = (n: number): string => asTyped.format(n);

export interface FieldRule {
  /** Completes "The … must be more than 0." in messages. */
  name: string;
  /** Allows a leading ₹ or a trailing % in what was typed. */
  unit?: 'money' | 'percent';
  /** Zero is allowed (by default the number must be above 0). */
  zero?: boolean;
  max?: number;
  /** Exclusive upper limit. */
  below?: number;
  whole?: boolean;
}
export interface FieldValue { value: number | null; error: string }

const GROUPED = /^([1-9]\d{0,2}(,\d{3})+|[1-9]\d?(,\d{2})*,\d{3})(\.\d*)?$/; // 150,000 or 1,50,000; never 0,500
const PLAIN = /^(\d+\.?\d*|\.\d+)$/;

/** Reads what a person typed. Anything ambiguous, such as a decimal comma, is refused with a message instead of guessed. An empty field has neither value nor error. */
export function readField(text: string, rule: FieldRule): FieldValue {
  const no = (error: string): FieldValue => ({ value: null, error });
  let t = text.trim();
  if (t === '') return no('');
  if (rule.unit === 'money') t = t.replace(/^₹\s*/, '');
  if (rule.unit === 'percent') t = t.replace(/\s*%$/, '');
  if (/^[-−]\s*[\d.]/.test(t)) return no(`The ${rule.name} cannot be negative.`);
  if (!GROUPED.test(t) && !PLAIN.test(t)) return no('Use digits only, with a point for decimals, such as 1500 or 1,500.50.');
  t = t.replace(/,/g, '');
  if ((t.split('.')[1] ?? '').length > MAX_DECIMALS) return no(`Use at most ${MAX_DECIMALS} decimal places.`);
  const value = Number(t);
  if (value === 0 && !rule.zero) return no(`The ${rule.name} must be more than 0.`);
  if (rule.whole && !Number.isInteger(value)) return no(`The ${rule.name} must be a whole number.`);
  if (rule.max !== undefined && value > rule.max) return no(`The ${rule.name} must be ${formatPlain(rule.max)} or less.`);
  if (rule.below !== undefined && value >= rule.below) return no(`The ${rule.name} must be below ${formatPlain(rule.below)}.`);
  if (value > MAX_INPUT) return no(`Enter a number up to ${formatPlain(MAX_INPUT)}.`);
  return { value, error: '' };
}
