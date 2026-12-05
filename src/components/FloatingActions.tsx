import React from 'react';
import { Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { t } from '../i18n';

interface FloatingActionsProps {
  onOpenCreate: () => void;
  isSearchOpen: boolean;
  onToggleSearch: () => void;
  isFilterOpen: boolean;
  onToggleFilter: () => void;
  hasActiveFilter: boolean;
}

const roundButton = (isOpen: boolean) =>
  `relative w-12 h-12 rounded-full flex items-center justify-center border shadow-md transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 ${
    isOpen ? 'bg-paper border-ink/40 text-ink' : 'bg-card border-ink/15 text-ink'
  }`;

// Search, Filter and New float at the bottom-right on every width: above the dock on phones, in the corner from md:.
// z-30 keeps them under the dock (z-40), sheets (z-50) and toasts (z-[70]).
export const FloatingActions: React.FC<FloatingActionsProps> = ({
  onOpenCreate,
  isSearchOpen,
  onToggleSearch,
  isFilterOpen,
  onToggleFilter,
  hasActiveFilter,
}) => {
  const filterLabel = isFilterOpen
    ? t('filter.close')
    : hasActiveFilter
      ? t('filter.openActive')
      : t('filter.open');

  return (
    <div
      className="fixed z-30 flex flex-col items-center gap-3 right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(5rem+env(safe-area-inset-bottom))] md:right-[calc(1.5rem+env(safe-area-inset-right))] md:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]"
    >
      <button
        type="button"
        onClick={onToggleSearch}
        title={isSearchOpen ? t('search.close') : t('search.open')}
        aria-label={isSearchOpen ? t('search.close') : t('search.open')}
        aria-pressed={isSearchOpen}
        className={roundButton(isSearchOpen)}
      >
        {isSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
      </button>

      <button
        type="button"
        onClick={onToggleFilter}
        title={filterLabel}
        aria-label={filterLabel}
        aria-pressed={isFilterOpen}
        className={roundButton(isFilterOpen)}
      >
        {isFilterOpen ? <X className="w-5 h-5" /> : <SlidersHorizontal className="w-5 h-5" />}
        {hasActiveFilter && !isFilterOpen && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-card"
          />
        )}
      </button>

      <button
        type="button"
        onClick={onOpenCreate}
        title={t('actions.newPlan.plan')}
        aria-label={t('actions.newPlan.plan')}
        className="w-14 h-14 rounded-full flex items-center justify-center bg-ink text-paper shadow-lg shadow-black/20 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </button>
    </div>
  );
};
