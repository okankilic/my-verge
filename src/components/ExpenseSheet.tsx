import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { EXPENSE_NOTE_MAX_LENGTH } from '../types';
import { CURRENCIES } from '../data/currencies';
import { currencySymbol, parseAmount } from '../utils/expenses';
import { Sheet } from './Sheet';
import { t } from '../i18n';

interface ExpenseSheetProps {
  isOpen: boolean;
  title: string; // the wish's title, shown so it's clear where the money goes
  currency: string; // the wish's ISO code, picked to start with
  // currency is set only when it differs from the wish's
  onSave: (amount: number, note?: string, currency?: string) => void;
  onClose: () => void;
}

// Logs money spent on a wish: an amount in a currency (the wish's by default) and an optional short note
export const ExpenseSheet: React.FC<ExpenseSheetProps> = ({ isOpen, title, currency, onSave, onClose }) => {
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  // null: follow the wish's currency
  const [picked, setPicked] = useState<string | null>(null);
  const code = picked ?? currency;
  const amount = parseAmount(amountText);

  if (!isOpen) return null;

  const close = () => {
    setAmountText('');
    setNote('');
    setPicked(null);
    onClose();
  };

  // The wish's currency plus the listed ones, so an unlisted wish currency still shows
  const codes = CURRENCIES.some((c) => c.code === currency)
    ? CURRENCIES.map((c) => c.code)
    : [currency, ...CURRENCIES.map((c) => c.code)];

  return (
    // Stacked: it can open over the item detail sheet. Dismissing it adds nothing.
    <Sheet isOpen onClose={close} width="md" stacked labelledBy="expense-sheet-title">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // Sheet isn't a portal: keep this submit from reaching a form the sheet was opened from
          e.stopPropagation();
          if (amount === null) return;
          onSave(amount, note.trim() || undefined, code === currency ? undefined : code);
          close();
        }}
        className="flex-1 overflow-y-auto"
      >
        <div className="px-4 py-3 border-b border-ink/10">
          <span id="expense-sheet-title" className="font-serif-journal text-base text-ink block">
            {t('expense.add')}
          </span>
          <span className="text-[11px] text-ink/55 block truncate">{title}</span>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-stretch gap-2">
            <label className="flex-1 min-w-0 flex items-center gap-2 min-h-[52px] px-3 bg-card border border-ink/15 rounded-xl focus-within:border-ink">
              <span aria-hidden className="font-mono-journal text-lg text-ink/50">
                {currencySymbol(code)}
              </span>
              <input
                autoFocus
                type="text"
                inputMode="decimal"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="0"
                aria-label={t('expense.amount')}
                className="flex-1 min-w-0 bg-transparent font-mono-journal text-lg text-ink placeholder-ink/30 focus:outline-none"
              />
            </label>
            <div className="relative shrink-0">
              <select
                value={code}
                onChange={(e) => setPicked(e.target.value)}
                aria-label={t('expense.currency')}
                title={t('expense.currency')}
                className="appearance-none h-full min-h-[52px] min-w-[44px] pl-3 pr-8 bg-card border border-ink/15 rounded-xl font-mono-journal text-sm text-ink focus:outline-none focus:border-ink"
              >
                {codes.map((c) => (
                  <option key={c} value={c}>
                    {c} · {currencySymbol(c)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/50" />
            </div>
          </div>
          <input
            type="text"
            value={note}
            maxLength={EXPENSE_NOTE_MAX_LENGTH}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('expense.notePlaceholder')}
            aria-label={t('expense.note')}
            className="w-full min-h-[44px] px-3 py-2 text-sm bg-card border border-ink/15 rounded-xl text-ink placeholder-ink/40 focus:outline-none focus:border-ink"
          />
        </div>

        <div className="px-4 pb-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={close}
            className="min-h-[44px] px-4 text-xs font-medium text-ink/70 hover:text-ink rounded-lg hover:bg-ink/5 transition-colors"
          >
            {t('actions.cancel')}
          </button>
          <button
            type="submit"
            disabled={amount === null}
            className="min-h-[44px] px-4 text-xs font-semibold bg-ink text-paper rounded-lg hover:bg-ink/85 disabled:opacity-40 transition-colors"
          >
            {t('actions.save')}
          </button>
        </div>
      </form>
    </Sheet>
  );
};
