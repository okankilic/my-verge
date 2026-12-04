import React from 'react';
import { Search, X } from 'lucide-react';
import { t } from '../i18n';

interface SearchBarProps {
  value: string;
  onChange: (q: string) => void;
  onClose: () => void;
}

// Global search box, rendered in the TopNav row in place of the brand while search is open; X closes (and clears) it
export const SearchBar: React.FC<SearchBarProps> = ({ value, onChange, onClose }) => {
  return (
    <div className="relative w-full">
      <Search className="w-4 h-4 text-ink/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        autoFocus
        placeholder={t('search.placeholder')}
        aria-label={t('search.label')}
        className="w-full min-h-[44px] pl-9 pr-11 py-2 text-sm bg-card border border-ink/15 rounded-lg text-ink placeholder:text-ink/40 focus:outline-none focus:border-ink [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        onClick={onClose}
        title={t('search.close')}
        aria-label={t('search.close')}
        className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-ink/40 hover:text-ink"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
