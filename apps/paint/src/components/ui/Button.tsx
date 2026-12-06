import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_MAP: Record<ButtonVariant, { bg: string; color: string; border: string }> = {
  primary: {
    bg: DESIGN_TOKENS.colors.accentStrong,
    color: '#ffffff',
    border: DESIGN_TOKENS.colors.borderAccent,
  },
  secondary: {
    bg: DESIGN_TOKENS.colors.surfaceInteractive,
    color: DESIGN_TOKENS.colors.textPrimary,
    border: DESIGN_TOKENS.colors.borderStrong,
  },
  ghost: {
    bg: 'transparent',
    color: DESIGN_TOKENS.colors.textSecondary,
    border: 'transparent',
  },
  danger: {
    bg: DESIGN_TOKENS.colors.dangerSoft,
    color: DESIGN_TOKENS.colors.danger,
    border: 'rgba(244, 63, 94, 0.4)',
  },
};

const SIZE_MAP: Record<ButtonSize, { minHeight: string; padding: string; fontSize: string }> = {
  sm: { minHeight: '36px', padding: '0 12px', fontSize: DESIGN_TOKENS.typography.sm },
  md: { minHeight: '44px', padding: '0 16px', fontSize: DESIGN_TOKENS.typography.md },
  lg: { minHeight: '48px', padding: '0 20px', fontSize: DESIGN_TOKENS.typography.lg },
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  icon,
  fullWidth = false,
  disabled = false,
  children,
  style,
  ...rest
}) => {
  const v = VARIANT_MAP[variant];
  const s = SIZE_MAP[size];

  return (
    <button
      type="button"
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        width: fullWidth ? '100%' : undefined,
        minHeight: s.minHeight,
        padding: s.padding,
        borderRadius: DESIGN_TOKENS.radius.md,
        backgroundColor: v.bg,
        color: v.color,
        border: `1px solid ${v.border}`,
        fontFamily: DESIGN_TOKENS.typography.fontSans,
        fontSize: s.fontSize,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'background-color 140ms ease, transform 100ms ease',
        userSelect: 'none',
        ...style,
      }}
      {...rest}
    >
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      <span>{children}</span>
    </button>
  );
};
