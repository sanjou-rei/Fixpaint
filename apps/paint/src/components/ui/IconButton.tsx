import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export type IconButtonVariant = 'subtle' | 'active' | 'floating' | 'dock';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: React.ReactNode;
  variant?: IconButtonVariant;
  active?: boolean;
  badgeText?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  icon,
  variant = 'subtle',
  active = false,
  badgeText,
  disabled = false,
  children,
  style,
  ...rest
}) => {
  const isSelected = active || variant === 'active';
  const bg = isSelected
    ? DESIGN_TOKENS.colors.accent
    : variant === 'floating' || variant === 'dock'
      ? DESIGN_TOKENS.colors.surfaceElevated
      : 'transparent';
  const border = isSelected
    ? `1px solid ${DESIGN_TOKENS.colors.accent}`
    : variant === 'floating' || variant === 'dock'
      ? `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`
      : '1px solid transparent';
  const color = isSelected
    ? '#ffffff'
    : DESIGN_TOKENS.colors.textPrimary;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={isSelected}
      disabled={disabled}
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: '40px',
        minHeight: '40px',
        padding: '6px',
        borderRadius: DESIGN_TOKENS.radius.pill,
        backgroundColor: bg,
        color,
        border,
        fontFamily: DESIGN_TOKENS.typography.fontSans,
        fontSize: DESIGN_TOKENS.typography.xs,
        fontWeight: isSelected ? 600 : 500,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.42 : 1,
        userSelect: 'none',
        transition: 'background-color 150ms cubic-bezier(0.23, 1, 0.32, 1), color 150ms ease, transform 100ms ease',
        ...style,
      }}
      {...rest}
    >
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      {children && <span style={{ marginTop: icon ? '2px' : 0 }}>{children}</span>}
      {badgeText && (
        <span
          style={{
            position: 'absolute',
            top: '3px',
            right: '3px',
            padding: '1px 4px',
            borderRadius: DESIGN_TOKENS.radius.pill,
            backgroundColor: DESIGN_TOKENS.colors.accentStrong,
            color: '#fff',
            fontSize: '9px',
            fontWeight: 700,
            lineHeight: 1.1,
          }}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
};
