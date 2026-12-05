import React, { useState } from 'react';
import { Trophy, Star } from 'lucide-react';
import { BucketItem } from '../types';
import { Sheet } from './Sheet';
import { MomentsSwitch } from './KeepInVaultSwitch';
import { ExpenseList } from './ExpenseList';
import { wishCurrency } from '../utils/expenses';
import { toLocalDate, withLocalDay } from '../utils/localDate';
import { isRateable } from '../data/categories';
import { t, kindKey } from '../i18n';

interface MilestoneSheetProps {
  item: BucketItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveReflection: (itemId: string, reflection: string, rating: number, completedAt?: string) => void;
  onToggleHide: (item: BucketItem) => void;
  onAddExpense: (item: BucketItem, amount: number, note?: string, currency?: string) => void;
  onRemoveExpense: (item: BucketItem, expenseId: string) => void;
}

export const MilestoneSheet: React.FC<MilestoneSheetProps> = ({
  item,
  isOpen,
  onClose,
  onSaveReflection,
  onToggleHide,
  onAddExpense,
  onRemoveExpense,
}) => {
  // App.tsx keys this sheet by item id, so state is seeded fresh for each item
  const [reflection, setReflection] = useState(item?.completionReflection || '');
  // 0 means unrated: closing without tapping a star stores no rating
  const [rating, setRating] = useState(item?.completionRating ?? 0);
  // The day it was done, optional: it starts on the finish date, and a cleared field changes nothing
  const originalDay = item?.completedAt ? toLocalDate(new Date(item.completedAt)) : '';
  const [doneOn, setDoneOn] = useState(originalDay);

  if (!isOpen || !item) return null;

  const today = toLocalDate(new Date());
  // A plan can't be done in the future: a typed later day quietly becomes today
  const clampDoneOn = (value: string) => (value && value > today ? today : value);

  // Every way out (Close, backdrop, Escape) saves the rating, note and date first
  const handleClose = () => {
    const trimmed = reflection.trim();
    const day = clampDoneOn(doneOn);
    const completedAt =
      day && day !== originalDay ? withLocalDay(item.completedAt ?? new Date().toISOString(), day) : undefined;
    if (
      trimmed !== (item.completionReflection || '') ||
      rating !== (item.completionRating ?? 0) ||
      completedAt
    ) {
      onSaveReflection(item.id, trimmed, rating, completedAt);
    }
    onClose();
  };

  return (
    <Sheet isOpen onClose={handleClose} width="md" labelledBy="milestone-title">
      <div className="overflow-y-auto p-6 sm:p-7">
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-positive/15 text-positive rounded-2xl mx-auto flex items-center justify-center mb-3">
            <Trophy className="w-6 h-6 stroke-[2]" />
          </div>
          <h2 id="milestone-title" className="font-serif-journal text-2xl font-semibold text-ink">
            {t(kindKey('milestone.title', item?.type))}
          </h2>
          <p className="text-xs text-ink/70 mt-1 max-w-xs mx-auto">
            {t('milestone.subtitle')}
          </p>
          <p className="font-serif-journal text-base font-medium text-ink mt-1.5 px-4">
            “{item.title}”
          </p>
        </div>

        {/* Not a form: ExpenseList opens ExpenseSheet (a form) inside it, and Sheet is not a portal */}
        <div className="space-y-4">
          {/* Milestone Star Rating, only for plans worth rating (isRateable) */}
          {isRateable(item) && (
          <div className="text-center">
            <label className="block text-xs uppercase tracking-wider text-ink/60 font-semibold mb-2">
              {t('milestone.rating')}
            </label>
            <div className="flex items-center justify-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  aria-label={t('milestone.stars', { count: star })}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-ink/20 hover:text-accent transition-colors"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating ? 'text-accent fill-accent' : 'text-ink/20'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
          )}

          {/* When it was done; saved on close like the stars and note */}
          <div>
            <label
              htmlFor="milestone-done-on"
              className="block text-xs uppercase tracking-wider text-ink/60 font-semibold mb-1.5"
            >
              {t('milestone.doneOn')}
            </label>
            <input
              id="milestone-done-on"
              type="date"
              value={doneOn}
              max={today}
              onChange={(e) => setDoneOn(e.target.value)}
              onBlur={() => {
                const clamped = clampDoneOn(doneOn);
                if (clamped !== doneOn) setDoneOn(clamped);
              }}
              onInvalid={(e) => {
                if (!e.currentTarget.validity.rangeOverflow) return;
                e.preventDefault();
                setDoneOn(today);
              }}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-card border border-ink/15 rounded-xl text-ink focus:outline-none focus:border-ink"
            />
          </div>

          {/* Reflection Journal Note */}
          <div>
            <label className="block text-xs uppercase tracking-wider text-ink/60 font-semibold mb-1.5">
              {t('milestone.note')}
            </label>
            <textarea
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder={t(kindKey('milestone.notePlaceholder', item?.type))}
              className="w-full px-3.5 py-2.5 text-sm bg-card border border-ink/15 rounded-xl text-ink placeholder-ink/40 focus:outline-none focus:border-ink"
            />
          </div>

          {/* What it cost, for wishes finished without a stop on Now; applies at once, not on close */}
          <ExpenseList
            expenses={item.expenses || []}
            title={item.title}
            currency={wishCurrency(item)}
            onAdd={(amount, note, code) => onAddExpense(item, amount, note, code)}
            onRemove={(expenseId) => onRemoveExpense(item, expenseId)}
          />

          {/* Applies at once, not on close */}
          <MomentsSwitch item={item} onToggle={() => onToggleHide(item)} />

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] px-6 py-2.5 text-xs font-semibold text-white bg-[#4A6B56] hover:bg-[#3d5a47] rounded-xl shadow-md transition-all"
            >
              {t('actions.close')}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
};
