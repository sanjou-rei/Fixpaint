import { motion } from 'motion-react/react';
import { SPRING_PILL } from '../../data/motionPresets';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface TabOption<T extends string> {
  id: T;
  label: string;
}

export interface SegmentedTabsProps<T extends string> {
  tabs: readonly TabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  ariaLabel: string;
  pillColor?: string;
}

export function SegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  layoutId,
  ariaLabel,
  pillColor = '#3E3E42',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '2px',
        padding: '3px',
        borderRadius: '9999px',
        backgroundColor: '#19191B',
        width: '100%',
        boxSizing: 'border-box',
      }}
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
            style={{
              position: 'relative',
              flex: 1,
              height: '28px',
              padding: '0 8px',
              borderRadius: '9999px',
              border: 'none',
              backgroundColor: 'transparent',
              color: isSelected ? '#FFFFFF' : '#A1A1AA',
              fontFamily: DESIGN_TOKENS.typography.fontSans,
              fontSize: '12px',
              fontWeight: isSelected ? 600 : 500,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              transition: 'color 140ms ease',
            }}
          >
            {isSelected && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_PILL}
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '9999px',
                  backgroundColor: pillColor,
                }}
              />
            )}
            <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
