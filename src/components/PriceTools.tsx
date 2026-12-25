import { useRef, useState } from 'preact/hooks';
import {
  discount, discountPercent, formatNumber, formatPlain as num, formatRupees, marginAndMarkup, mileage, priceFromMargin, priceFromMarkup, readField, splitTip, tripFuel,
  type FieldRule,
} from '../lib/money';
import { btnToggleOff, btnToggleOn, errCls, focusRing, hintCls, inputCls, labelCls, panelCls } from './tool/ui';

const rs = (n: number) => `₹${num(n)}`;
const pct = (n: number) => `${formatNumber(n)}%`;

interface FieldDef { id: string; label: string; hint: string; rule: FieldRule; /** Values offered as buttons under the field. */ quick?: number[] }
/** One line of the answer: the formula in words until there is a result, then with the person's own numbers. */
interface Row { id: string; label: string; formula: string }
interface Answer { /** Per row: the value and the formula filled in. */ rows: Array<[value: string, worked: string]>; note?: string }

interface CalcProps {
  id: string;
  title: string;
  fields: FieldDef[];
  rows: Row[];
  /** Called only when every field holds a valid number. Null when the answer is too large to show. */
  solve: (...values: number[]) => Answer | null;
  children?: preact.ComponentChildren;
}

function Calc({ id, title, fields, rows, solve, children }: CalcProps) {
  const [texts, setTexts] = useState<string[]>(() => fields.map(() => ''));
  const set = (i: number, text: string) => setTexts((old) => old.map((t, k) => (k === i ? text : t)));
  const read = fields.map((f, i) => readField(texts[i], f.rule));
  const values = read.map((r) => r.value).filter((v) => v !== null);
  const complete = values.length === fields.length;
  const started = texts.some((t) => t.trim() !== '');
  const answer = complete ? solve(...values) : null;
  return (
    <section aria-labelledby={`${id}-h`} className="min-w-0 space-y-4">
      <h2 id={`${id}-h`} className="text-xl font-semibold text-slate-950">{title}</h2>
      {children}
      {fields.map((f, i) => {
        const { error } = read[i];
        const missing = started && texts[i].trim() === '';
        return (
          <div key={f.id}>
            <label htmlFor={f.id} className={labelCls}>{f.label}</label>
            <input
              id={f.id} data-testid={f.id} type="text" inputMode={f.rule.whole ? 'numeric' : 'decimal'} autoComplete="off" className={inputCls} value={texts[i]}
              onInput={(e) => set(i, e.currentTarget.value)} aria-invalid={error ? true : undefined} aria-describedby={`${f.id}-msg`}
            />
            <div id={`${f.id}-msg`} data-testid={`${f.id}-msg`}>
              {!error && <p className={hintCls}>{missing ? `Enter the ${f.rule.name}.` : f.hint}</p>}
              {/* Only errors are announced; a changed hint on a field the person has not reached yet is not. */}
              <div aria-live="polite">{error && <p className={errCls}>{error}</p>}</div>
            </div>
            {f.quick && (
              <div role="group" aria-label={`Common values: ${f.label}`} className="mt-2 flex flex-wrap gap-2">
                {f.quick.map((q) => (
                  <button
                    key={q} type="button" data-testid={`${id}-quick-${q}`} aria-pressed={read[i].value === q} onClick={() => set(i, String(q))}
                    className={`min-h-11 min-w-14 rounded-xl border px-3 text-base font-medium ${focusRing} ${read[i].value === q ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-300 bg-white text-slate-900 hover:border-teal-700'}`}
                  >{q}%</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div role="status" aria-atomic="false" className="rounded-2xl bg-slate-50 p-4" data-testid={`${id}-out`}>
        {complete && !answer && <p className={`${errCls} mb-3`} data-testid={`${id}-error`}>The answer is too large to show. Check the numbers above.</p>}
        <dl className="space-y-3">
          {rows.map((r, i) => (
            <div key={r.id} aria-atomic="true" className="flex flex-wrap items-baseline justify-between gap-x-4">
              <dt className="font-medium text-slate-900">{r.label}</dt>
              {answer && <dd className="min-w-0 break-words text-xl font-semibold tabular-nums text-slate-950" data-testid={r.id}>{answer.rows[i][0]}</dd>}
              <dd className="w-full min-w-0 break-words text-sm text-slate-600" data-testid={`${r.id}-formula`}>{answer ? answer.rows[i][1] : r.formula}</dd>
            </div>
          ))}
        </dl>
        {answer?.note && <p className="mt-3 text-sm text-slate-700" data-testid={`${id}-note`}>{answer.note}</p>}
      </div>
    </section>
  );
}

const COST: FieldRule = { name: 'cost', unit: 'money' };
const ORIGINAL: FieldRule = { name: 'original price', unit: 'money' };
const DISTANCE: FieldRule = { name: 'distance' };

function DiscountTab() {
  return (
    <>
      <Calc
        id="sale" title="Price after a discount"
        fields={[
          { id: 'sale-price', label: 'Original price (₹)', hint: 'For example 2000', rule: ORIGINAL },
          { id: 'sale-percent', label: 'Discount (%)', hint: 'From 0 to 100', rule: { name: 'discount', unit: 'percent', zero: true, max: 100 } },
        ]}
        rows={[
          { id: 'sale-final', label: 'Final price', formula: 'Original price × (1 − discount ÷ 100)' },
          { id: 'sale-saved', label: 'You save', formula: 'Original price × discount ÷ 100' },
        ]}
        solve={(price, off) => {
          const r = discount(price, off);
          return r && { rows: [[formatRupees(r.final), `${rs(price)} × (1 − ${num(off)} ÷ 100)`], [formatRupees(r.saved), `${rs(price)} × ${num(off)} ÷ 100`]] };
        }}
      />
      <Calc
        id="off" title="Discount from two prices"
        fields={[
          { id: 'off-price', label: 'Original price (₹)', hint: 'The price before the sale', rule: ORIGINAL },
          { id: 'off-sale', label: 'Sale price (₹)', hint: 'The price you pay', rule: { name: 'sale price', unit: 'money', zero: true } },
        ]}
        rows={[{ id: 'off-percent', label: 'Discount', formula: '(Original price − sale price) ÷ original price × 100' }]}
        solve={(price, sale) => {
          const r = discountPercent(price, sale);
          return r === null ? null : {
            rows: [[pct(r), `(${rs(price)} − ${rs(sale)}) ÷ ${rs(price)} × 100`]],
            note: sale > price ? 'The sale price is higher than the original price, so this is an increase, not a discount.' : undefined,
          };
        }}
      />
    </>
  );
}

function MarginTab() {
  const [target, setTarget] = useState<'margin' | 'markup'>('margin');
  const isMargin = target === 'margin';
  return (
    <>
      <Calc
        id="margin" title="Margin and markup"
        fields={[
          { id: 'margin-cost', label: 'Cost (₹)', hint: 'What the item costs you', rule: COST },
          { id: 'margin-price', label: 'Selling price (₹)', hint: 'What the customer pays', rule: { name: 'selling price', unit: 'money' } },
        ]}
        rows={[
          { id: 'margin-profit', label: 'Profit', formula: 'Selling price − cost' },
          { id: 'margin-margin', label: 'Margin', formula: 'Profit ÷ selling price × 100' },
          { id: 'margin-markup', label: 'Markup', formula: 'Profit ÷ cost × 100' },
        ]}
        solve={(cost, price) => {
          const r = marginAndMarkup(cost, price);
          const profit = `${rs(price)} − ${rs(cost)}`;
          return r && {
            rows: [[formatRupees(r.profit), profit], [pct(r.margin), `(${profit}) ÷ ${rs(price)} × 100`], [pct(r.markup), `(${profit}) ÷ ${rs(cost)} × 100`]],
            note: price < cost ? 'The selling price is below the cost, so this is a loss.' : undefined,
          };
        }}
      />
      <Calc
        id="target" title="Selling price for a target"
        fields={[
          { id: 'target-cost', label: 'Cost (₹)', hint: 'What the item costs you', rule: COST },
          isMargin
            ? { id: 'target-percent', label: 'Target margin (%)', hint: 'Below 100', rule: { name: 'target margin', unit: 'percent', zero: true, below: 100 } }
            : { id: 'target-percent', label: 'Target markup (%)', hint: 'Can be above 100', rule: { name: 'target markup', unit: 'percent', zero: true } },
        ]}
        rows={[{ id: 'target-price', label: 'Selling price', formula: isMargin ? 'Cost ÷ (1 − margin ÷ 100)' : 'Cost × (1 + markup ÷ 100)' }]}
        solve={(cost, percent) => {
          const r = isMargin ? priceFromMargin(cost, percent) : priceFromMarkup(cost, percent);
          return r === null ? null : { rows: [[formatRupees(r), isMargin ? `${rs(cost)} ÷ (1 − ${num(percent)} ÷ 100)` : `${rs(cost)} × (1 + ${num(percent)} ÷ 100)`]] };
        }}
      >
        <div>
          <label htmlFor="target-kind" className={labelCls}>Work from</label>
          <select id="target-kind" data-testid="target-kind" className={inputCls} value={target} onChange={(e) => setTarget(e.currentTarget.value === 'markup' ? 'markup' : 'margin')}>
            <option value="margin">A target margin</option>
            <option value="markup">A target markup</option>
          </select>
        </div>
      </Calc>
    </>
  );
}

function TipTab() {
  return (
    <Calc
      id="tip" title="Tip and share per person"
      fields={[
        { id: 'tip-bill', label: 'Bill (₹)', hint: 'For example 1200', rule: { name: 'bill', unit: 'money' } },
        { id: 'tip-percent', label: 'Tip (%)', hint: 'Type a percentage or pick one', rule: { name: 'tip', unit: 'percent', zero: true }, quick: [5, 10, 15] },
        { id: 'tip-people', label: 'Number of people', hint: 'A whole number', rule: { name: 'number of people', whole: true } },
      ]}
      rows={[
        { id: 'tip-tip', label: 'Tip', formula: 'Bill × tip ÷ 100' },
        { id: 'tip-total', label: 'Total with tip', formula: 'Bill + tip' },
        { id: 'tip-share', label: 'Each person pays', formula: 'Total ÷ number of people' },
      ]}
      solve={(bill, percent, people) => {
        const r = splitTip(bill, percent, people);
        if (!r) return null;
        const tip = `${rs(bill)} × ${num(percent)} ÷ 100`;
        const even = Math.round(r.perPerson * 100) * people === Math.round(r.total * 100);
        return {
          rows: [[formatRupees(r.tip), tip], [formatRupees(r.total), `${rs(bill)} + ${tip}`], [formatRupees(r.perPerson), `(${rs(bill)} + ${tip}) ÷ ${num(people)}`]],
          note: even ? undefined : 'The total does not divide evenly. Each share is rounded, so some people may need to pay a paisa more or less.',
        };
      }}
    />
  );
}

function FuelTab() {
  return (
    <>
      <Calc
        id="trip" title="Fuel cost of a trip"
        fields={[
          { id: 'trip-distance', label: 'Distance (km)', hint: 'Both ways for a return trip', rule: DISTANCE },
          { id: 'trip-mileage', label: 'Mileage (km per litre)', hint: 'For example 15', rule: { name: 'mileage' } },
          { id: 'trip-price', label: 'Fuel price (₹ per litre)', hint: 'The price at your pump', rule: { name: 'fuel price', unit: 'money' } },
        ]}
        rows={[
          { id: 'trip-litres', label: 'Fuel needed', formula: 'Distance ÷ mileage' },
          { id: 'trip-cost', label: 'Trip cost', formula: 'Fuel needed × price per litre' },
          { id: 'trip-perkm', label: 'Cost per km', formula: 'Trip cost ÷ distance' },
        ]}
        solve={(distance, kmpl, price) => {
          const r = tripFuel(distance, kmpl, price);
          const litres = `${num(distance)} ÷ ${num(kmpl)}`;
          return r && { rows: [[`${formatNumber(r.litres)} L`, litres], [formatRupees(r.cost), `${litres} × ${rs(price)}`], [formatRupees(r.costPerKm), `(${litres} × ${rs(price)}) ÷ ${num(distance)}`]] };
        }}
      />
      <Calc
        id="mileage" title="Mileage from fuel used"
        fields={[
          { id: 'mileage-distance', label: 'Distance driven (km)', hint: 'From the trip meter', rule: DISTANCE },
          { id: 'mileage-fuel', label: 'Fuel used (litres)', hint: 'For example 20', rule: { name: 'fuel used' } },
        ]}
        rows={[{ id: 'mileage-kmpl', label: 'Mileage', formula: 'Distance ÷ fuel used' }]}
        solve={(distance, litres) => {
          const r = mileage(distance, litres);
          return r === null ? null : { rows: [[`${formatNumber(r)} km/L`, `${num(distance)} ÷ ${num(litres)}`]] };
        }}
      />
    </>
  );
}

const TABS = [
  { id: 'discount', label: 'Discount', Panel: DiscountTab },
  { id: 'margin', label: 'Margin and markup', Panel: MarginTab },
  { id: 'tip', label: 'Tip split', Panel: TipTab },
  { id: 'fuel', label: 'Fuel and mileage', Panel: FuelTab },
];

/** Discount, margin and markup, tip split, fuel cost and mileage. Everything runs in the browser; nothing is stored or sent. */
export default function PriceTools() {
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const last = TABS.length - 1;
    const to = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1) : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    tabs.current[to]?.focus();
  };
  return (
    <section data-testid="tool" aria-label="Price and cost calculators" className={panelCls}>
      <div role="tablist" aria-label="Calculators" className="mb-6 flex flex-wrap gap-2">
        {TABS.map(({ id, label }, i) => (
          <button
            key={id} type="button" role="tab" id={`price-tab-${id}`} data-testid={`tab-${id}`} aria-selected={i === active} aria-controls={`price-panel-${id}`}
            tabIndex={i === active ? 0 : -1} ref={(el) => { tabs.current[i] = el; }} className={i === active ? btnToggleOn : btnToggleOff}
            onClick={() => setActive(i)} onKeyDown={(e) => onKey(e, i)}
          >{label}</button>
        ))}
      </div>
      {/* Every panel stays mounted, so each tab keeps what was typed in it. */}
      {TABS.map(({ id, Panel }, i) => (
        <div key={id} role="tabpanel" id={`price-panel-${id}`} aria-labelledby={`price-tab-${id}`} hidden={i !== active}>
          <div className={`grid gap-x-10 gap-y-10 ${id === 'tip' ? 'max-w-xl' : 'md:grid-cols-2'}`}><Panel /></div>
        </div>
      ))}
    </section>
  );
}
