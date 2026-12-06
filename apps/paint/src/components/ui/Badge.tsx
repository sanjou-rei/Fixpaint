import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  mono?: boolean;
  title?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; fg: string; border: string }> = {
  neutral: {
    bg: DESIGN_TOKENS.colors.surfaceInteractive,
    fg: DESIGN_TOKENS.colors.textSecondary,
    border: DESIGN_TOKENS.colors.borderSubtle,
  },
  accent: {
    bg: DESIGN_TOKENS.colors.accentSoft,
    fg: DESIGN_TOKENS.colors.accent,
    border: DESIGN_TOKENS.colors.borderAccent,
  },
  success: {
    bg: DESIGN_TOKENS.colors.emeraldSoft,
    fg: DESIGN_TOKENS.colors.emerald,
    border: 'rgba(16, 185, 129, 0.35)',
  },
  warning: {
    bg: DESIGN_TOKENS.colors.amberSoft,
    fg: DESIGN_TOKENS.colors.amber,
    border: 'rgba(245, 158, 11, 0.35)',
  },
  danger: {
    bg: DESIGN_TOKENS.colors.dangerSoft,
    fg: DESIGN_TOKENS.colors.danger,
    border: 'rgba(244, 63, 94, 0.35)',
  },
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  mono = false,
  title,
}) => {
  const palette = VARIANT_STYLES[variant];
  return (
    <span
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: DESIGN_TOKENS.radius.pill,
        backgroundColor: palette.bg,
        color: palette.fg,
        border: `1px solid ${palette.border}`,
        fontSize: DESIGN_TOKENS.typography.xs,
        fontFamily: mono ? DESIGN_TOKENS.typography.fontMono : DESIGN_TOKENS.typography.fontSans,
        fontWeight: 600,
        letterSpacing: '0.02em',
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
};
