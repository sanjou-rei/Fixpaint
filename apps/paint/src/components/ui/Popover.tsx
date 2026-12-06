import React from 'react';
import { AnimatePresence, motion } from 'motion-react/react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { SPRING_POPOVER } from '../../data/motionPresets';

export interface PopoverProps {
  open: boolean;
  title: string;
  subtitle?: string;
  anchor?: 'left' | 'right' | 'top-right';
  widthPx?: number;
  hideHeader?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export const Popover: React.FC<PopoverProps> = ({
  open,
  title,
  subtitle,
  anchor = 'right',
  widthPx = 320,
  hideHeader = false,
  onClose,
  children,
}) => {
  const posStyle: React.CSSProperties =
    anchor === 'left'
      ? { top: '54px', left: '58px', maxHeight: 'calc(100vh - 70px)' }
      : anchor === 'top-right'
        ? { top: '54px', right: '14px', maxHeight: 'calc(100vh - 70px)' }
        : { top: '54px', right: '58px', maxHeight: 'calc(100vh - 70px)' };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="studio-popover"
          role="dialog"
          aria-label={title}
          layout
          initial={{ opacity: 0, scale: 0.92, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: -8, transition: { duration: 0.14 } }}
          transition={SPRING_POPOVER}
          style={{
            position: 'absolute',
            zIndex: 35,
            width: `${widthPx}px`,
            maxWidth: 'calc(100vw - 74px)',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '18px',
            backgroundColor: 'rgba(36, 36, 38, 0.95)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 22px 54px rgba(0, 0, 0, 0.48)',
            overflow: 'hidden',
            transformOrigin: anchor === 'left' ? 'top left' : 'top right',
            ...posStyle,
          }}
        >
          {!hideHeader && (
            <header
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 14px 8px', borderBottom: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
              }}
            >
              <div>
                <div style={{ color: DESIGN_TOKENS.colors.textPrimary, fontSize: DESIGN_TOKENS.typography.md, fontWeight: 700 }}>{title}</div>
                {subtitle && <div style={{ color: DESIGN_TOKENS.colors.textSecondary, fontSize: DESIGN_TOKENS.typography.xs }}>{subtitle}</div>}
              </div>
              <button
                type="button"
                aria-label={`Close ${title}`}
                onClick={onClose}
                style={{
                  minWidth: '32px', minHeight: '32px', borderRadius: DESIGN_TOKENS.radius.pill,
                  backgroundColor: DESIGN_TOKENS.colors.surfaceInteractive, color: DESIGN_TOKENS.colors.textSecondary,
                  border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`, cursor: 'pointer', fontWeight: 600,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                ×
              </button>
            </header>
          )}
          <div style={{ padding: hideHeader ? '12px' : '12px 14px 14px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {children}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
