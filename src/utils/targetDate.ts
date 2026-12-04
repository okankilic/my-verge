import { BucketItem } from '../types';
import { isReminderDue, reminderDueAt, reminderNextAt } from '../services/notifications';

// An Until target date as a timestamp. A date-only value is read as local midnight, so it lands on
// the picked day in every time zone; an unreadable value gives null.
export const targetDateTime = (item: Pick<BucketItem, 'targetDate'>): number | null => {
  const value = item.targetDate?.trim();
  if (!value) return null;
  const time = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value).getTime();
  return Number.isNaN(time) ? null : time;
};

const startOfDay = (time: number): number => {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

// Where a plan sits on the Horizon. A reminder decides first: due while it is due, else at its
// next alert. Without a readable upcoming reminder the Until date decides: due once its day has
// passed (a plan due today stays under Today), else on that day. With neither, it's Someday.
export type HorizonSlot =
  | { kind: 'due'; at: number; source: 'reminder' | 'until' }
  | { kind: 'upcoming'; at: number; source: 'reminder' | 'until' }
  | { kind: 'someday' };

export const horizonSlot = (
  item: Pick<BucketItem, 'reminder' | 'targetDate'>,
  now = Date.now()
): HorizonSlot => {
  const reminder = item.reminder?.date ? item.reminder : undefined;
  if (reminder) {
    if (isReminderDue(reminder, now)) {
      return { kind: 'due', at: reminderDueAt(reminder, now) ?? now, source: 'reminder' };
    }
    const next = reminderNextAt(reminder, now);
    if (next !== null) return { kind: 'upcoming', at: next, source: 'reminder' };
  }
  const target = targetDateTime(item);
  if (target === null) return { kind: 'someday' };
  return target < startOfDay(now)
    ? { kind: 'due', at: target, source: 'until' }
    : { kind: 'upcoming', at: target, source: 'until' };
};

// The time a plan sits at on the Horizon: now while it is due, else its next alert or Until date;
// null for Someday. The Horizon time filter goes by this, so due plans show in every range.
export const horizonTime = (
  item: Pick<BucketItem, 'reminder' | 'targetDate'>,
  now = Date.now()
): number | null => {
  const slot = horizonSlot(item, now);
  if (slot.kind === 'due') return now;
  return slot.kind === 'upcoming' ? slot.at : null;
};

// The plans in the Horizon's Due group (active, not started), which its badge counts
export const getHorizonDueItems = (items: BucketItem[], now = Date.now()): BucketItem[] =>
  items.filter(
    (item) => item.status === 'active' && !item.startedAt && horizonSlot(item, now).kind === 'due'
  );
