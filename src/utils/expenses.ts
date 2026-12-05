import { BucketItem, WishExpense } from '../types';
import { DEFAULT_CURRENCY } from '../data/currencies';
import { getLocale } from '../i18n';

const formatters = new Map<string, Intl.NumberFormat>();

// One formatter per language, currency and whole/fractional style, so lists don't rebuild them
function formatterFor(code: string, whole: boolean): Intl.NumberFormat {
  const locale = getLocale();
  const key = `${locale}:${code}:${whole}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

// Formats an amount in a currency code for the user's locale, e.g. "$1,800" or "1.234,50 €"
export function formatMoney(amount: number | undefined, code: string = DEFAULT_CURRENCY): string {
  const value = amount ?? 0;
  try {
    return formatterFor(code, Number.isInteger(value)).format(value);
  } catch {
    return `${code} ${value.toLocaleString(getLocale())}`;
  }
}

// The short symbol shown in front of an amount input and in currency pickers, e.g. "€" or "₺"
export function currencySymbol(code: string = DEFAULT_CURRENCY): string {
  try {
    return (
      new Intl.NumberFormat(getLocale(), { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value ?? code
    );
  } catch {
    return code;
  }
}

// The currency's name in the app's language, e.g. "Euro" or "Türk lirası"
export function currencyName(code: string, fallback = code): string {
  try {
    return new Intl.DisplayNames(getLocale(), { type: 'currency' }).of(code) ?? fallback;
  } catch {
    return fallback;
  }
}

export const wishCurrency = (item: BucketItem): string => item.currency ?? DEFAULT_CURRENCY;

// Gives wishes without a currency the default, so changing the default later only affects new wishes
export const stampCurrency = (items: BucketItem[], code: string): BucketItem[] =>
  items.some((i) => !i.currency) ? items.map((i) => (i.currency ? i : { ...i, currency: code })) : items;

// The currency an expense was paid in: its own, else the wish's
export const expenseCurrency = (expense: WishExpense, wishCode: string): string => expense.currency ?? wishCode;

// Totals per currency, never added across currencies; the wish's currency comes first
export function expenseTotals(expenses: WishExpense[] | undefined, wishCode: string): [string, number][] {
  const totals = new Map<string, number>();
  for (const e of expenses ?? []) {
    const code = expenseCurrency(e, wishCode);
    totals.set(code, (totals.get(code) ?? 0) + e.amount);
  }
  return [...totals.entries()].sort(([a], [b]) => (a === wishCode ? -1 : b === wishCode ? 1 : 0));
}

// What was spent, e.g. "₺1.200 + €40"; empty when nothing was
export const formatSpent = (expenses: WishExpense[] | undefined, wishCode: string): string =>
  expenseTotals(expenses, wishCode)
    .map(([code, amount]) => formatMoney(amount, code))
    .join(' + ');

export function newExpense(amount: number, note?: string, currency?: string): WishExpense {
  return {
    id: `expense-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    amount,
    ...(currency ? { currency } : {}),
    note: note || undefined,
    spentAt: new Date().toISOString(),
  };
}

// Reads a typed amount, accepting a comma as the decimal separator; null unless it's above zero
export function parseAmount(text: string): number | null {
  const amount = Number(text.trim().replace(',', '.'));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : null;
}
