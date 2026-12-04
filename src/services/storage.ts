import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { BucketItem, BudgetInfo, CategoryDefinition, PLAN_TYPES, ReminderConfig, WishStep } from '../types';
import { DEFAULT_CURRENCY, LEGACY_CURRENCY_SYMBOLS, isCurrencyCode } from '../data/currencies';
import { LanguagePreference, isLocale } from '../i18n';
import { LEGACY_PRESET_PATHS } from '../data/presetPhotos';
import { photoKey } from '../utils/photoKey';
import { CATEGORY_VERB_ICONS, DEFAULT_CATEGORIES, KEEP_IN_VAULT_VERBS, MERGED_VERBS } from '../data/categories';
import { withStore } from './idb';
import { isNative } from './platform';

const ITEMS_STORAGE_KEY = 'wishcrumbs_bucket_items_v1';
const CATEGORIES_STORAGE_KEY = 'wishcrumbs_categories_v1';
const THEME_STORAGE_KEY = 'wishcrumbs_theme_v1';
const CURRENCY_STORAGE_KEY = 'wishcrumbs_currency_v1';
const LANGUAGE_STORAGE_KEY = 'wishcrumbs_language_v1';

// Web: an IndexedDB key/value store. Native: one JSON file per key in the app's data
// directory, which the OS doesn't evict the way it can evict WebView storage.
const DB_NAME = 'wishcrumbs_data_v1';
const STORE = 'kv';

async function readKey(key: string): Promise<string | null> {
  if (isNative) {
    try {
      const { data } = await Filesystem.readFile({
        path: `${key}.json`,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return typeof data === 'string' ? data : await data.text();
    } catch (err) {
      // Only a file that isn't there means "nothing saved yet". Any other read error is passed on,
      // so the caller never mistakes saved data it couldn't read for an empty journal.
      const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
      if (!files.some((f) => f.name === `${key}.json`)) return null;
      throw err;
    }
  }
  const value = await withStore<string | undefined>(DB_NAME, STORE, 'readonly', (store) =>
    store.get(key)
  );
  return value ?? null;
}

async function writeKey(key: string, value: string): Promise<void> {
  if (isNative) {
    await Filesystem.writeFile({
      path: `${key}.json`,
      data: value,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    return;
  }
  await withStore(DB_NAME, STORE, 'readwrite', (store) => store.put(value, key));
}

// Writes to the same key run one after another, so a slow write never lands after a newer one
const writeQueues = new Map<string, Promise<void>>();

// Resolves once this write (and every earlier one for the key) has finished; it never rejects
function queueWrite(key: string, value: string, label: string): Promise<void> {
  const previous = writeQueues.get(key) ?? Promise.resolve();
  const next = previous
    .then(() => writeKey(key, value))
    .catch((err) => console.error(`Failed to save ${label} to storage:`, err));
  writeQueues.set(key, next);
  return next;
}

export interface LoadedList<T> {
  value: T[];
  // Set when the stored value couldn't be understood: it was copied to this key before the seed took over
  keptCopyAs?: string;
}

// Loads a list key. Nothing saved (or an empty list) gives the seed (saved at once unless it's empty).
// A read error throws, so App can offer a retry instead of saving over data it just couldn't reach.
// A value that reads fine but can't be parsed is copied to `<key>_unreadable_<ms>` first, then
// replaced by the seed.
async function loadList<T>(
  key: string,
  label: string,
  seed: T[],
  save: (value: T[]) => void,
  normalize: (raw: unknown[]) => T[]
): Promise<LoadedList<T>> {
  const raw = await readKey(key);
  if (!raw) {
    if (seed.length > 0) save(seed);
    return { value: seed };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 0) {
      if (seed.length > 0) save(seed);
      return { value: seed };
    }
    if (!Array.isArray(parsed)) throw new Error(`Stored ${label} isn't a list`);
    return { value: normalize(parsed) };
  } catch (err) {
    console.error(`Couldn't understand the stored ${label}:`, err);
    const copyKey = `${key}_unreadable_${Date.now()}`;
    // Awaited, not queued: if keeping the copy fails, this throws and nothing gets overwritten
    await writeKey(copyKey, raw);
    return { value: seed, keptCopyAs: copyKey };
  }
}

export function loadBucketItems(): Promise<LoadedList<BucketItem>> {
  // A new journal starts empty
  return loadList<BucketItem>(ITEMS_STORAGE_KEY, 'bucket items', [], saveBucketItems, (raw) =>
    normalizeItems(raw as BucketItem[])
  );
}

const MERGED_CATEGORY_IDS: Record<string, string> = Object.fromEntries(
  Object.entries(MERGED_VERBS).map(([from, to]) => [from.toLowerCase(), to.toLowerCase()])
);

// Keeps only well-formed steps; an empty list becomes undefined
function cleanSteps(raw: unknown): WishStep[] | undefined {
  const steps = Array.isArray(raw)
    ? raw.filter((s) => s && typeof s.id === 'string' && typeof s.title === 'string' && s.title.trim())
    : [];
  return steps.length > 0 ? steps : undefined;
}

// Older builds had sub-categories; drop the field so it doesn't linger in saves and backups.
// Wishes in a retired verb move to the verb it merged into.
// The old per-wish keptInVault flag is dropped: the Vault now follows each category's Settings toggle.
// Preset photos saved under their old dev-only paths move to their public/presets ones, captions included.
// Malformed steps (in either checklist) and expenses are dropped.
// The budget's old currency symbol moves to the wish as an ISO code; invalid codes are dropped.
// Items without a known type (plan, task, routine) become plans.
// Entries that aren't objects are dropped, and photos that aren't a list of strings are cleaned, so one damaged entry can't break loading.
export function normalizeItems<T extends BucketItem>(raw: T[]): BucketItem[] {
  return raw.filter(isRecord).map((entry) => {
    const {
      subCategory: _subCategory,
      keptInVault: _keptInVault,
      ...item
    } = entry as T & { subCategory?: string; keptInVault?: boolean };
    item.photos = Array.isArray(item.photos) ? item.photos.filter((p) => typeof p === 'string') : [];
    if (item.photos.some((p) => p in LEGACY_PRESET_PATHS)) {
      const notes: Record<string, string> = { ...item.photoNotes };
      item.photos = item.photos.map((p) => {
        const next = LEGACY_PRESET_PATHS[p];
        if (!next) return p;
        const note = notes[photoKey(p)];
        if (note !== undefined) {
          delete notes[photoKey(p)];
          notes[photoKey(next)] = note;
        }
        return next;
      });
      if (item.photoNotes) item.photoNotes = notes;
    }
    item.categoryId = MERGED_CATEGORY_IDS[item.categoryId] ?? item.categoryId;
    // Snoozing was removed, so a stored snooze is dropped
    if (item.reminder && 'snoozedUntil' in item.reminder) {
      const { snoozedUntil: _snoozedUntil, ...reminder } = item.reminder as ReminderConfig & {
        snoozedUntil?: string | null;
      };
      item.reminder = reminder;
    }
    // The currency used to be a symbol on the budget; it's now an ISO code on the wish
    if (item.budget && 'currency' in item.budget) {
      const { currency: symbol, ...budget } = item.budget as BudgetInfo & { currency?: string };
      item.budget = budget;
      if (!isCurrencyCode(item.currency)) {
        item.currency = isCurrencyCode(symbol)
          ? symbol
          : (symbol && LEGACY_CURRENCY_SYMBOLS[symbol]) || DEFAULT_CURRENCY;
      }
    }
    if (item.currency !== undefined && !isCurrencyCode(item.currency)) item.currency = undefined;
    // Only Until (with a date) and Someday are left: a plan with a target date is Until, and the retired
    // timeframes (Urgent, This week, This month, This year) without one become Someday
    if (typeof item.targetDate === 'string' && item.targetDate.trim()) {
      item.priority = 'until';
    } else {
      item.priority = 'someday';
      item.targetDate = undefined;
    }
    // Steps from a hand-edited or damaged backup: keep only well-formed ones
    if (item.steps !== undefined) item.steps = cleanSteps(item.steps);
    if (item.prepSteps !== undefined) item.prepSteps = cleanSteps(item.prepSteps);
    // Same for expenses: keep only ones with an id, a positive amount and a date
    if (item.expenses !== undefined) {
      const expenses = Array.isArray(item.expenses)
        ? item.expenses.filter(
            (e) =>
              e &&
              typeof e.id === 'string' &&
              typeof e.amount === 'number' &&
              Number.isFinite(e.amount) &&
              e.amount > 0 &&
              typeof e.spentAt === 'string'
          )
        : [];
      item.expenses = expenses.length > 0 ? expenses : undefined;
    }
    if (!PLAN_TYPES.includes(item.type)) item.type = 'plan';
    return item;
  });
}

function isRecord(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function saveBucketItems(items: BucketItem[]): Promise<void> {
  return queueWrite(ITEMS_STORAGE_KEY, JSON.stringify(items), 'bucket items');
}

// Older data stored the label in `name` (sometimes as "Want to X"); fold it into `verb`.
// Sub-categories were removed, so their list is dropped.
// Known verbs always get their fixed icon, replacing icons hand-picked by older builds.
// Every verb is a built-in category: missing ones are added, and the list follows the default order.
// Retired verbs are dropped (normalizeItems moves their wishes).
// Categories created by older builds are kept as they are, so their items keep pointing at them.
export function normalizeCategories(raw: unknown[]): CategoryDefinition[] {
  const stored = raw.filter(isRecord).map((entry) => {
    const { name, defaultSubCategories: _subCategories, tagline: _tagline, ...cat } = entry as CategoryDefinition & {
      name?: string;
      defaultSubCategories?: string[];
      tagline?: string;
    };
    const label = (cat.verb || name || '').replace(/^want to\s+/i, '').trim();
    const verb = label.charAt(0).toUpperCase() + label.slice(1);
    return {
      ...cat,
      verb,
      icon: CATEGORY_VERB_ICONS[verb] ?? cat.icon,
      keepInVault: cat.keepInVault ?? KEEP_IN_VAULT_VERBS.has(verb),
    };
  }).filter((cat) => !(cat.id in MERGED_CATEGORY_IDS));
  const storedVerbs = new Set(stored.map((cat) => cat.verb));
  const merged = [...stored, ...DEFAULT_CATEGORIES.filter((cat) => !storedVerbs.has(cat.verb))];
  const order = new Map(DEFAULT_CATEGORIES.map((cat, index) => [cat.verb, index]));
  const rank = (cat: CategoryDefinition) => order.get(cat.verb) ?? DEFAULT_CATEGORIES.length;
  return merged.sort((a, b) => rank(a) - rank(b));
}

export function loadCategories(): Promise<LoadedList<CategoryDefinition>> {
  return loadList(CATEGORIES_STORAGE_KEY, 'categories', DEFAULT_CATEGORIES, saveCategories, normalizeCategories);
}

export function saveCategories(categories: CategoryDefinition[]): void {
  queueWrite(CATEGORIES_STORAGE_KEY, JSON.stringify(categories), 'categories');
}

export type ThemePreference = 'system' | 'light' | 'dark';

export async function loadTheme(): Promise<ThemePreference> {
  try {
    const raw = await readKey(THEME_STORAGE_KEY);
    return raw === 'light' || raw === 'dark' ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function saveTheme(theme: ThemePreference): void {
  queueWrite(THEME_STORAGE_KEY, theme, 'theme');
}

// The currency new wishes start with (Settings)
export async function loadDefaultCurrency(): Promise<string> {
  try {
    const raw = await readKey(CURRENCY_STORAGE_KEY);
    return isCurrencyCode(raw) ? raw : DEFAULT_CURRENCY;
  } catch {
    return DEFAULT_CURRENCY;
  }
}

export function saveDefaultCurrency(code: string): void {
  queueWrite(CURRENCY_STORAGE_KEY, code, 'currency');
}

// 'system' follows the device language; stored as a raw string like the theme
export async function loadLanguage(): Promise<LanguagePreference> {
  try {
    const raw = await readKey(LANGUAGE_STORAGE_KEY);
    return isLocale(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function saveLanguage(language: LanguagePreference): void {
  queueWrite(LANGUAGE_STORAGE_KEY, language, 'language');
}
