import { BucketItem, CategoryDefinition, PlanType, RecurrenceType } from '../types';

// Verbs whose finished wishes are kept in the Vault unless the user changes it in Settings
export const KEEP_IN_VAULT_VERBS = new Set(['Read', 'Watch', 'Buy']);

const category = (verb: string, icon: string, accentColor: string): CategoryDefinition => ({
  id: verb.toLowerCase(),
  verb,
  icon,
  accentColor,
  keepInVault: KEEP_IN_VAULT_VERBS.has(verb),
});

// Every verb is a built-in category, each with its fixed Lucide icon, in the order the form and category filter show them:
// going out, culture, growing, people, then life admin. Go stays first since it's the form's default
export const DEFAULT_CATEGORIES: CategoryDefinition[] = [
  category('Go', 'Compass', '#B45309'), // amber/terracotta
  category('Have', 'Heart', '#A21CAF'), // fuchsia
  category('Read', 'BookOpen', '#C05621'), // rust
  category('Watch', 'Film', '#BE185D'), // rose / burgundy
  category('Listen', 'Headphones', '#0891B2'), // teal
  category('Learn', 'GraduationCap', '#4338CA'), // indigo
  category('Search', 'ScanSearch', '#0369A1'), // steel blue
  category('Make', 'Hammer', '#CA8A04'), // gold
  category('Cook', 'ChefHat', '#D97706'), // ochre
  category('Get', 'Trophy', '#65A30D'), // olive
  category('Call', 'Phone', '#2563EB'), // blue
  category('Give', 'Gift', '#E11D48'), // rose
  category('Buy', 'ShoppingBag', '#059669'), // forest emerald
  category('Pay', 'Receipt', '#0D9488'), // sea green
  category('Do', 'ListChecks', '#57534E'), // stone
  category('Remember', 'Feather', '#7C3AED'), // violet ink
];

// Verbs whose finished plans aren't rated with stars; tasks and routines aren't either
export const UNRATED_VERBS = new Set(['pay', 'remember', 'buy', 'call', 'give']);

export const isRateable = (item: Pick<BucketItem, 'categoryId' | 'type'>): boolean =>
  !UNRATED_VERBS.has(item.categoryId) && (item.type ?? 'plan') === 'plan';

export const CATEGORY_VERB_ICONS: Record<string, string> = Object.fromEntries(
  DEFAULT_CATEGORIES.map((cat) => [cat.verb, cat.icon])
);

// Verbs retired from older builds, and the verb their wishes moved to. normalizeItems looks a verb up once,
// so every target must be a live verb. Make was retired into Learn and came back; plans moved then stay in Learn
export const MERGED_VERBS: Record<string, string> = {
  Explore: 'Go', Grow: 'Go', Visit: 'Go', See: 'Go',
  Practice: 'Learn', Build: 'Learn', Write: 'Learn', Research: 'Learn',
  Try: 'Have', Taste: 'Have', Play: 'Have',
  Collect: 'Get',
  Send: 'Give',
  Fix: 'Do', Workout: 'Do',
};

// The plan form's fields after Category and Title. form-fields.md describes these; keep the two in sync
export type FormField = 'until' | 'media' | 'notes' | 'link' | 'where' | 'prep' | 'steps' | 'reminder' | 'budget';

// The full order, used for categories without their own shape (custom-* ones from older builds)
export const ALL_FORM_FIELDS: FormField[] = ['until', 'media', 'notes', 'link', 'where', 'prep', 'steps', 'reminder', 'budget'];

// The few form layouts the verbs share; Notes always comes last
export type FieldShape = 'place' | 'media' | 'project' | 'errand' | 'date';

export const FIELD_SHAPES: Record<FieldShape, FormField[]> = {
  place: ['where', 'until', 'prep', 'steps', 'budget', 'reminder', 'link', 'notes'],
  media: ['until', 'media', 'link', 'notes'],
  project: ['until', 'prep', 'steps', 'budget', 'reminder', 'link', 'notes'],
  errand: ['until', 'reminder', 'budget', 'link', 'notes'],
  date: ['reminder', 'budget', 'link', 'notes'],
};

// Which shape each verb's form uses; fields outside it stay hidden unless they already hold a value
export const VERB_SHAPE: Record<string, FieldShape> = {
  go: 'place', have: 'place',
  read: 'media', watch: 'media', listen: 'media',
  learn: 'project', search: 'project', make: 'project', cook: 'project', get: 'project', do: 'project',
  buy: 'errand', call: 'errand', give: 'errand',
  pay: 'date', remember: 'date',
};

export const formFieldsFor = (categoryId: string): FormField[] => {
  const shape = VERB_SHAPE[categoryId];
  return shape ? FIELD_SHAPES[shape] : ALL_FORM_FIELDS;
};

// Verbs whose new plans start with the reminder on, repeating like this
export const REMINDER_DEFAULTS: Record<string, Exclude<RecurrenceType, 'none'>> = {
  pay: 'monthly',
  remember: 'yearly',
};

// The kind a new plan of this verb starts as, while the user hasn't picked one: Pay and Remember repeat,
// Call, Buy and Do (chores and errands) are usually one-off tasks; every other verb starts as a Plan
export const KIND_DEFAULTS: Record<string, PlanType> = {
  pay: 'routine',
  remember: 'routine',
  call: 'task',
  buy: 'task',
  do: 'task',
};

export const kindFor = (categoryId: string | undefined): PlanType =>
  (categoryId && KIND_DEFAULTS[categoryId]) || 'plan';
