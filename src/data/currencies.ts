// Currencies a wish can be priced in, stored as ISO 4217 codes (BucketItem.currency)
export const CURRENCIES: { code: string; label: string }[] = [
  { code: 'USD', label: 'US dollar' },
  { code: 'EUR', label: 'Euro' },
  { code: 'GBP', label: 'British pound' },
  { code: 'TRY', label: 'Turkish lira' },
  { code: 'JPY', label: 'Japanese yen' },
  { code: 'CHF', label: 'Swiss franc' },
  { code: 'CAD', label: 'Canadian dollar' },
  { code: 'AUD', label: 'Australian dollar' },
  { code: 'CNY', label: 'Chinese yuan' },
  { code: 'INR', label: 'Indian rupee' },
  { code: 'SEK', label: 'Swedish krona' },
  { code: 'NOK', label: 'Norwegian krone' },
  { code: 'DKK', label: 'Danish krone' },
  { code: 'PLN', label: 'Polish złoty' },
  { code: 'BRL', label: 'Brazilian real' },
  { code: 'MXN', label: 'Mexican peso' },
];

export const DEFAULT_CURRENCY = 'USD';

// Region (ISO 3166) → the listed currency it uses, for picking what new wishes start with
const EURO_REGIONS = [
  'DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'PT', 'IE', 'FI', 'GR', 'LU',
  'SK', 'SI', 'EE', 'LV', 'LT', 'MT', 'CY', 'HR',
];
const REGION_CURRENCY: Record<string, string> = {
  US: 'USD', GB: 'GBP', TR: 'TRY', JP: 'JPY', CH: 'CHF', LI: 'CHF', CA: 'CAD',
  AU: 'AUD', CN: 'CNY', IN: 'INR', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN',
  BR: 'BRL', MX: 'MXN',
  ...Object.fromEntries(EURO_REGIONS.map((r) => [r, 'EUR'])),
};

// The currency new wishes start with: the device's region, else USD
export function deviceCurrency(): string {
  if (typeof navigator === 'undefined') return DEFAULT_CURRENCY;
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of tags) {
    try {
      const region = new Intl.Locale(tag).maximize().region;
      if (region && REGION_CURRENCY[region]) return REGION_CURRENCY[region];
    } catch {
      // Skip tags Intl can't read
    }
  }
  return DEFAULT_CURRENCY;
}

// Older builds stored a symbol on the budget; these map to their codes (anything else becomes USD)
export const LEGACY_CURRENCY_SYMBOLS: Record<string, string> = {
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '₺': 'TRY',
  '¥': 'JPY',
};

export const isCurrencyCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z]{3}$/.test(value);
