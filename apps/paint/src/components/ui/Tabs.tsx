import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

export interface TabsProps<T extends string = string> {
  options: ReadonlyArray<TabOption<T>>;
  activeId: T;
  onChange: (nextId: T) => void;
  variant?: 'pill' | 'underline';
}

export function Tabs<T extends string = string>({
  options,
  activeId,
  onChange,
  variant = 'pill',
}: TabsProps<T>): React.ReactElement {
  return (
    <div
      role="tablist"
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        gap: '6px',
        padding: variant === 'pill' ? '4px' : '0',
        borderRadius: DESIGN_TOKENS.radius.pill,
        backgroundColor:
          variant === 'pill' ? DESIGN_TOKENS.colors.surfaceElevated : 'transparent',
        border:
          variant === 'pill' ? `1px solid ${DESIGN_TOKENS.colors.borderSubtle}` : 'none',
      }}
    >
      {options.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              minHeight: '32px',
              padding: '0 12px',
              borderRadius: DESIGN_TOKENS.radius.pill,
              backgroundColor: isActive
                ? DESIGN_TOKENS.colors.accent
                : 'transparent',
              color: isActive
                ? '#ffffff'
                : DESIGN_TOKENS.colors.textSecondary,
              border: '1px solid transparent',
              fontFamily: DESIGN_TOKENS.typography.fontSans,
              fontSize: DESIGN_TOKENS.typography.sm,
              fontWeight: isActive ? 600 : 500,
              cursor: 'pointer',
              transition: 'background-color 160ms cubic-bezier(0.23, 1, 0.32, 1), color 160ms ease',
            }}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                style={{
                  fontSize: DESIGN_TOKENS.typography.xs,
                  fontFamily: DESIGN_TOKENS.typography.fontMono,
                  opacity: 0.85,
                }}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
