import React from 'react';
import { AnimatePresence, motion } from 'motion-react/react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { SPRING_POPOVER } from '../../data/motionPresets';

export interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthPx?: number;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  subtitle,
  maxWidthPx = 540,
  onClose,
  footer,
  children,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={`modal-${title}`}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.14 } }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            backgroundColor: 'rgba(6, 8, 14, 0.74)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 6, transition: { duration: 0.14 } }}
            transition={SPRING_POPOVER}
            style={{
              width: '100%',
              maxWidth: `${maxWidthPx}px`,
              borderRadius: DESIGN_TOKENS.radius.lg,
              backgroundColor: DESIGN_TOKENS.colors.panelGlass,
              border: `1px solid ${DESIGN_TOKENS.colors.borderStrong}`,
              boxShadow: DESIGN_TOKENS.shadows.popover,
              transformOrigin: 'center center',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                color: DESIGN_TOKENS.colors.textPrimary,
                fontSize: DESIGN_TOKENS.typography.xl,
                fontWeight: 700,
              }}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                style={{
                  margin: '4px 0 0',
                  color: DESIGN_TOKENS.colors.textSecondary,
                  fontSize: DESIGN_TOKENS.typography.sm,
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={`Close ${title}`}
            onClick={onClose}
            style={{
              minWidth: '38px',
              minHeight: '38px',
              borderRadius: DESIGN_TOKENS.radius.sm,
              backgroundColor: DESIGN_TOKENS.colors.surfaceInteractive,
              color: DESIGN_TOKENS.colors.textSecondary,
              border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
              cursor: 'pointer',
              fontSize: '18px',
              fontWeight: 700,
            }}
          >
            ×
          </button>
        </header>

        <div style={{ padding: '20px', overflowY: 'auto', maxHeight: '70vh' }}>{children}</div>

        {footer && (
          <footer
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              padding: '14px 20px',
              borderTop: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
              backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
            }}
          >
            {footer}
          </footer>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
