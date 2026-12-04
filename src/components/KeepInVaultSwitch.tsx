import React from 'react';
import { Eye, EyeOff, LucideIcon } from 'lucide-react';
import { BucketItem } from '../types';
import { canBeInMoments } from '../utils/moments';
import { t } from '../i18n';

interface SettingSwitchProps {
  checked: boolean;
  onToggle: () => void;
  icon: LucideIcon;
  label: string;
  onText: string;
  offText: string;
}

// Full-row switch, so the whole line is the touch target
export const SettingSwitch: React.FC<SettingSwitchProps> = ({
  checked,
  onToggle,
  icon: Icon,
  label,
  onText,
  offText,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3 bg-card border border-ink/15 rounded-xl text-left"
  >
    <span className="flex items-center gap-2.5 min-w-0">
      <Icon className="w-4 h-4 shrink-0 text-ink/60" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block text-[11px] text-ink/55">{checked ? onText : offText}</span>
      </span>
    </span>
    <span
      aria-hidden
      className={`relative w-10 h-6 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-switch-on' : 'bg-ink/20'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-4' : ''
        }`}
      />
    </span>
  </button>
);

interface SwitchProps {
  checked: boolean;
  onToggle: () => void;
}

export const HideInMemoriesSwitch: React.FC<SwitchProps> = (props) => (
  <SettingSwitch
    {...props}
    icon={EyeOff}
    label={t('hide.label')}
    onText={t('hide.on')}
    offText={t('hide.off')}
  />
);

// For tasks: they stay off Moments unless switched on here
export const ShowInMemoriesSwitch: React.FC<SwitchProps> = (props) => (
  <SettingSwitch
    {...props}
    icon={Eye}
    label={t('show.label')}
    onText={t('show.on')}
    offText={t('show.off')}
  />
);

// The Moments switch a finished wish gets: Hide for plans, Show for tasks, none for routines
export const MomentsSwitch: React.FC<{ item: BucketItem; onToggle: () => void }> = ({ item, onToggle }) => {
  if (!canBeInMoments(item)) return null;
  return item.type === 'task' ? (
    <ShowInMemoriesSwitch checked={!item.hiddenInMemories} onToggle={onToggle} />
  ) : (
    <HideInMemoriesSwitch checked={Boolean(item.hiddenInMemories)} onToggle={onToggle} />
  );
};
