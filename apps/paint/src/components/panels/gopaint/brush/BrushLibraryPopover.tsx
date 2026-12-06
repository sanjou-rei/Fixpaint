import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';
import { BrushStudioPanel, type BrushStudioPanelProps } from '../../BrushStudioPanel';

export interface BrushLibraryPopoverProps extends BrushStudioPanelProps {
  open: boolean;
}

export function BrushLibraryPopover({ open, ...panelProps }: BrushLibraryPopoverProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.section
          key="popover-brush-library"
          aria-label="Panel kuas"
          initial={{ opacity: 0, scale: 0.92, x: -10 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0, scale: 0.92, x: -8, transition: { duration: 0.14 } }}
          transition={SPRING_POPOVER}
          style={{ transformOrigin: 'top left' }}
          className="fixed top-[66px] left-[66px] sm:left-[72px] z-30 w-[332px] sm:w-[356px] rounded-[20px] studio-chrome shadow-[0_24px_60px_rgba(0,0,0,0.48)] p-3 overflow-hidden"
        >
          <BrushStudioPanel {...panelProps} />
        </motion.section>
      )}
    </AnimatePresence>
  );
}
