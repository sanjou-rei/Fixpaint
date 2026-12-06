import { motion } from '../../../../data/gopaint/motionBridge';
import { SPRING_PILL } from '../../../../data/gopaint/studioPresets';

export interface TabOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  tabs: readonly TabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  ariaLabel: string;
  variant?: 'pill' | 'compact';
  pillBgClass?: string;
}

export function SegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  layoutId,
  ariaLabel,
  variant = 'pill',
  pillBgClass = 'bg-[#46464B]',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex items-center gap-0.5 p-1 rounded-full bg-[var(--chrome-track)] ${
        variant === 'compact' ? 'w-fit' : 'w-full'
      }`}
    >
      {tabs.map((tab) => {
        const isSelected = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(tab.id)}
            className={`relative flex-auto py-1.5 px-2 sm:px-2.5 text-[11.5px] font-medium rounded-full whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)] ${
              isSelected
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_PILL}
                className={`absolute inset-0 rounded-full ${pillBgClass}`}
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
