import React, { useState } from 'react';
import { Receipt, X } from 'lucide-react';
import { WishExpense } from '../types';
import { expenseCurrency, formatMoney, formatSpent } from '../utils/expenses';
import { ExpenseSheet } from './ExpenseSheet';
import { InlineConfirm } from './InlineConfirm';
import { formatDate, t } from '../i18n';

interface ExpenseListProps {
  expenses: WishExpense[];
  title: string; // the wish's title, for the add sheet
  currency: string; // the wish's ISO code
  onAdd?: (amount: number, note?: string, currency?: string) => void;
  onRemove: (expenseId: string) => void;
}

// The money spent on a wish, with its totals per currency
export const ExpenseList: React.FC<ExpenseListProps> = ({ expenses, title, currency, onAdd, onRemove }) => {
  const [isAdding, setIsAdding] = useState(false);
  // The expense whose removal is waiting for a confirm
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  // Each expense in the currency it was paid in
  const money = (expense: WishExpense) => formatMoney(expense.amount, expenseCurrency(expense, currency));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-ink/60">
          <Receipt className="w-3.5 h-3.5" />
          <span>{t('expense.heading')}</span>
        </span>
        {expenses.length > 0 && (
          <span className="font-mono-journal text-[11px] text-ink/55">{t('money.spent', { amount: formatSpent(expenses, currency) })}</span>
        )}
      </div>

      {expenses.length > 0 && (
        <ul className="bg-card border border-ink/10 rounded-xl divide-y divide-ink/8">
          {expenses.map((expense) => (
            <li key={expense.id}>
              <div className="flex items-center gap-2 pl-3 pr-1 min-h-[44px]">
              <div className="flex-1 min-w-0">
                <span className="block text-sm text-ink/85 leading-snug truncate">{expense.note || t('expense.untitled')}</span>
                <span className="block font-mono-journal text-[10px] text-ink/45">
                  {formatDate(expense.spentAt, { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <span className="shrink-0 font-mono-journal text-sm text-ink tabular-nums">
                {money(expense)}
              </span>
              <button
                type="button"
                onClick={() => setConfirmingId((prev) => (prev === expense.id ? null : expense.id))}
                aria-expanded={confirmingId === expense.id}
                aria-label={
                  expense.note
                    ? t('expense.removeNoted', { amount: money(expense), note: expense.note })
                    : t('expense.removeLabel', { amount: money(expense) })
                }
                title={t('expense.remove')}
                className="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-lg text-ink/35 hover:text-ink/70"
              >
                <X className="w-4 h-4" />
              </button>
              </div>
              {confirmingId === expense.id && (
                <InlineConfirm
                  className="px-3 pb-3"
                  message={t('confirm.removeExpense', { amount: money(expense) })}
                  confirmLabel={t('actions.remove')}
                  onCancel={() => setConfirmingId(null)}
                  onConfirm={() => {
                    setConfirmingId(null);
                    onRemove(expense.id);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {onAdd && (
        <>
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            aria-label={t('expense.add')}
            className="w-full min-h-[44px] px-4 text-xs font-semibold rounded-xl border border-dashed border-ink/20 bg-card text-ink/70 hover:text-ink transition-colors"
          >
            {t('actions.add')}
          </button>
          <ExpenseSheet
            isOpen={isAdding}
            title={title}
            currency={currency}
            onSave={onAdd}
            onClose={() => setIsAdding(false)}
          />
        </>
      )}
    </div>
  );
};
