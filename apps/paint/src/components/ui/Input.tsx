import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label?: string;
  value: string | number;
  onChange: (nextValue: string) => void;
  suffix?: string;
  errorText?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  value,
  onChange,
  suffix,
  errorText,
  style,
  ...rest
}) => {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && (
        <span
          style={{
            fontSize: DESIGN_TOKENS.typography.sm,
            color: DESIGN_TOKENS.colors.textSecondary,
            fontWeight: 600,
          }}
        >
          {label}
        </span>
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          minHeight: `${DESIGN_TOKENS.touch.minTargetPx}px`,
          padding: '0 12px',
          borderRadius: DESIGN_TOKENS.radius.md,
          backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
          border: `1px solid ${
            errorText ? DESIGN_TOKENS.colors.danger : DESIGN_TOKENS.colors.borderStrong
          }`,
        }}
      >
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            flex: 1,
            width: '100%',
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: DESIGN_TOKENS.colors.textPrimary,
            fontFamily: DESIGN_TOKENS.typography.fontSans,
            fontSize: DESIGN_TOKENS.typography.md,
            ...style,
          }}
          {...rest}
        />
        {suffix && (
          <span
            style={{
              marginLeft: '8px',
              fontSize: DESIGN_TOKENS.typography.xs,
              fontFamily: DESIGN_TOKENS.typography.fontMono,
              color: DESIGN_TOKENS.colors.textMuted,
              fontWeight: 600,
            }}
          >
            {suffix}
          </span>
        )}
      </div>
      {errorText && (
        <span style={{ fontSize: DESIGN_TOKENS.typography.xs, color: DESIGN_TOKENS.colors.danger }}>
          {errorText}
        </span>
      )}
    </label>
  );
};
