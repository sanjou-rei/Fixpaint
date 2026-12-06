import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface ToggleProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label: string;
  description?: string;
  compact?: boolean;
  disabled?: boolean;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
  description,
  compact = false,
  disabled = false,
}) => {
  const trackWidth = compact ? 38 : 44;
  const trackHeight = compact ? 22 : 26;
  const knobSize = trackHeight - 6;

  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        minHeight: compact ? '34px' : '40px',
        padding: compact ? '4px 2px' : '6px 2px',
        backgroundColor: 'transparent',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        userSelect: 'none',
      }}
    >
      <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span
          style={{
            color: DESIGN_TOKENS.colors.textPrimary,
            fontSize: DESIGN_TOKENS.typography.md,
            fontWeight: 600,
          }}
        >
          {label}
        </span>
        {description && (
          <span
            style={{
              color: DESIGN_TOKENS.colors.textSecondary,
              fontSize: DESIGN_TOKENS.typography.xs,
            }}
          >
            {description}
          </span>
        )}
      </span>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        style={{
          position: 'relative',
          width: `${trackWidth}px`,
          height: `${trackHeight}px`,
          borderRadius: DESIGN_TOKENS.radius.pill,
          backgroundColor: checked
            ? DESIGN_TOKENS.colors.accentStrong
            : DESIGN_TOKENS.colors.surfaceInteractive,
          border: `1px solid ${
            checked ? DESIGN_TOKENS.colors.borderAccent : DESIGN_TOKENS.colors.borderStrong
          }`,
          padding: 0,
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'background-color 140ms ease',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '2px',
            left: checked ? `${trackWidth - knobSize - 4}px` : '2px',
            width: `${knobSize}px`,
            height: `${knobSize}px`,
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            transition: 'left 140ms ease',
          }}
        />
      </button>
    </label>
  );
};
