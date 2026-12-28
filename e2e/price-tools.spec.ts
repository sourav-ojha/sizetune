import { test, expect, type Page } from '@playwright/test';

// FEATURE-047. The formulas themselves are covered by tests/money.test.ts; these tests cover the page around them.
const fill = async (page: Page, values: Record<string, string>) => { for (const [id, v] of Object.entries(values)) await page.getByTestId(id).fill(v); };
const shows = async (page: Page, values: Record<string, string>) => { for (const [id, v] of Object.entries(values)) await expect(page.getByTestId(id)).toHaveText(v); };

test.beforeEach(async ({ page }) => {
  await page.goto('/price-and-cost-calculators/');
  // Server-rendered, so visible before the island hydrates; input typed before then is lost.
  await page.waitForFunction(() => { const i = document.querySelector('astro-island'); return !!i && !i.hasAttribute('ssr'); });
});

test('AC-2, AC-7, AC-9, AC-17: discount both ways, live, in rupees, with the formula filled in', async ({ page }) => {
  await expect(page.getByLabel('Original price (₹)').first()).toBeVisible();
  await shows(page, { 'sale-final-formula': 'Original price × (1 − discount ÷ 100)' });
  await expect(page.getByTestId('sale-final')).toHaveCount(0);
  await fill(page, { 'sale-price': '2000', 'sale-percent': '15', 'off-price': '2000', 'off-sale': '1700' });
  await shows(page, { 'sale-final': '₹1,700.00', 'sale-saved': '₹300.00', 'sale-final-formula': '₹2,000 × (1 − 15 ÷ 100)', 'sale-saved-formula': '₹2,000 × 15 ÷ 100', 'off-percent': '15.00%', 'off-percent-formula': '(₹2,000 − ₹1,700) ÷ ₹2,000 × 100' });
  await fill(page, { 'sale-price': '₹3,00,000', 'sale-percent': '50' });
  await shows(page, { 'sale-final': '₹1,50,000.00' });
  await fill(page, { 'off-sale': '2200' });
  await shows(page, { 'off-percent': '-10.00%', 'off-note': 'The sale price is higher than the original price, so this is an increase, not a discount.' });
});

test('AC-3: margin and markup, a loss, and a price from either target', async ({ page }) => {
  await page.getByTestId('tab-margin').click();
  await fill(page, { 'margin-cost': '80', 'margin-price': '100', 'target-cost': '80', 'target-percent': '20' });
  await shows(page, { 'margin-profit': '₹20.00', 'margin-margin': '20.00%', 'margin-markup': '25.00%', 'target-price': '₹100.00', 'target-price-formula': '₹80 ÷ (1 − 20 ÷ 100)' });
  await shows(page, { 'margin-profit-formula': '₹100 − ₹80', 'margin-margin-formula': '(₹100 − ₹80) ÷ ₹100 × 100', 'margin-markup-formula': '(₹100 − ₹80) ÷ ₹80 × 100' });
  await page.getByTestId('target-kind').selectOption('markup');
  await fill(page, { 'target-percent': '25' });
  await shows(page, { 'target-price': '₹100.00', 'target-price-formula': '₹80 × (1 + 25 ÷ 100)' });
  await fill(page, { 'margin-price': '60' });
  await shows(page, { 'margin-profit': '-₹20.00', 'margin-note': 'The selling price is below the cost, so this is a loss.' });
});

test('AC-4: tip split, with a note only when the shares do not divide evenly', async ({ page }) => {
  await page.getByTestId('tab-tip').click();
  await shows(page, { 'tip-tip-formula': 'Bill × tip ÷ 100', 'tip-total-formula': 'Bill + tip', 'tip-share-formula': 'Total ÷ number of people' });
  await fill(page, { 'tip-bill': '1200', 'tip-people': '4' });
  await page.getByTestId('tip-quick-10').click();
  await shows(page, { 'tip-tip': '₹120.00', 'tip-total': '₹1,320.00', 'tip-share': '₹330.00' });
  await shows(page, { 'tip-tip-formula': '₹1,200 × 10 ÷ 100', 'tip-total-formula': '₹1,200 + ₹1,200 × 10 ÷ 100', 'tip-share-formula': '(₹1,200 + ₹1,200 × 10 ÷ 100) ÷ 4' });
  await expect(page.getByTestId('tip-note')).toHaveCount(0);
  await fill(page, { 'tip-people': '7' });
  await expect(page.getByTestId('tip-note')).toContainText('paisa');
});

test('AC-5, AC-6: trip cost and mileage are both on the fuel tab', async ({ page }) => {
  await page.getByTestId('tab-fuel').click();
  await shows(page, { 'trip-litres-formula': 'Distance ÷ mileage', 'trip-cost-formula': 'Fuel needed × price per litre', 'trip-perkm-formula': 'Trip cost ÷ distance', 'mileage-kmpl-formula': 'Distance ÷ fuel used' });
  await fill(page, { 'trip-distance': '450', 'trip-mileage': '15', 'trip-price': '100', 'mileage-distance': '300', 'mileage-fuel': '20' });
  await shows(page, { 'trip-litres': '30.00 L', 'trip-cost': '₹3,000.00', 'trip-perkm': '₹6.67', 'mileage-kmpl': '15.00 km/L' });
  await shows(page, { 'trip-litres-formula': '450 ÷ 15', 'trip-cost-formula': '450 ÷ 15 × ₹100', 'trip-perkm-formula': '(450 ÷ 15 × ₹100) ÷ 450', 'mileage-kmpl-formula': '300 ÷ 20' });
});

test('AC-10: a bad or missing value is explained beside its field and removes the old result', async ({ page }) => {
  const bad = async (field: string, value: string, message: RegExp, result: string, good: string) => {
    await page.getByTestId(field).fill(good);
    await expect(page.getByTestId(result)).toBeVisible();
    await page.getByTestId(field).fill(value);
    await expect(page.getByTestId(`${field}-msg`)).toHaveText(message);
    await expect(page.getByTestId(result)).toHaveCount(0);
    await expect(page.getByTestId('tool')).not.toContainText(/NaN|Infinity|∞/);
  };
  await fill(page, { 'sale-price': '2000' });
  await bad('sale-percent', '', /^Enter the discount\.$/, 'sale-final', '15');
  await bad('sale-percent', '101', /100 or less/, 'sale-final', '15');
  await bad('sale-percent', '-5', /cannot be negative/, 'sale-final', '15');
  await expect(page.getByTestId('sale-percent')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('sale-percent')).toHaveAccessibleDescription(/cannot be negative/);
  await page.getByTestId('tab-margin').click();
  await fill(page, { 'margin-price': '100', 'target-cost': '80' });
  await bad('margin-cost', '0', /more than 0/, 'margin-markup', '80');
  await bad('target-percent', '100', /below 100/, 'target-price', '20');
  await fill(page, { 'margin-cost': '0.000001', 'margin-price': '100000000000' });
  await expect(page.getByTestId('margin-error')).toContainText('too large');
  await page.getByTestId('tab-tip').click();
  await fill(page, { 'tip-bill': '1200', 'tip-percent': '10' });
  await bad('tip-people', '0', /more than 0/, 'tip-share', '4');
  await bad('tip-people', '2.5', /whole number/, 'tip-share', '4');
  await page.getByTestId('tab-fuel').click();
  await fill(page, { 'trip-distance': '450', 'trip-price': '100' });
  await bad('trip-mileage', '0', /more than 0/, 'trip-cost', '15');
  await fill(page, { 'trip-mileage': '15' });
  await bad('trip-distance', '0', /more than 0/, 'trip-perkm', '450');
});

test('AC-12, AC-15, AC-18: the tabs work by keyboard, keep their values and make no request', async ({ page }) => {
  await page.waitForLoadState('networkidle');
  const seen: string[] = [];
  page.on('request', (r) => { seen.push(r.url()); });
  const tab = (name: string) => page.getByRole('tab', { name });
  await tab('Discount').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('sale-price')).toBeFocused();
  await page.keyboard.type('2000');
  await page.keyboard.press('Tab');
  await page.keyboard.type('15');
  await shows(page, { 'sale-final': '₹1,700.00' });
  await tab('Discount').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tab('Margin and markup')).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Margin and markup' })).toBeVisible();
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  await fill(page, { 'margin-cost': '80', 'margin-price': '100' });
  await tab('Margin and markup').focus();
  await page.keyboard.press('ArrowRight');
  await fill(page, { 'tip-bill': '1200', 'tip-percent': '10', 'tip-people': '4' });
  await tab('Tip split').focus();
  await page.keyboard.press('End');
  await fill(page, { 'trip-distance': '450', 'trip-mileage': '15', 'trip-price': '100' });
  await tab('Fuel and mileage').focus();
  await page.keyboard.press('ArrowRight'); // wraps round
  await expect(page.getByTestId('sale-price')).toHaveValue('2000');
  await shows(page, { 'sale-final': '₹1,700.00' });
  expect(seen).toEqual([]);
  await expect(page).toHaveURL('/price-and-cost-calculators/');
});
