import { motion } from '../../../../data/gopaint/motionBridge';
import { ADJUSTMENT_LIST, SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';
import { AdjustmentId } from '../../../../types/gopaint/studio';

interface AdjustmentsPopoverProps {
  activeAdjustmentId: AdjustmentId | null;
  onSelectAdjustment: (id: AdjustmentId) => void;
}

export function AdjustmentsPopover({
  activeAdjustmentId,
  onSelectAdjustment,
}: AdjustmentsPopoverProps) {
  return (
    <motion.section
      aria-label="Panel penyesuaian"
      initial={{ opacity: 0, scale: 0.92, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: -8, transition: { duration: 0.14 } }}
      transition={SPRING_POPOVER}
      style={{ transformOrigin: 'top right' }}
      className="fixed top-[66px] right-3.5 sm:right-5 z-30 w-[264px] sm:w-[278px] rounded-[20px] studio-chrome shadow-[0_22px_54px_rgba(0,0,0,0.45)] overflow-hidden"
    >
      <div className="py-2 px-2 max-h-[430px] overflow-y-auto studio-scroll flex flex-col gap-0.5">
        {ADJUSTMENT_LIST.map((item) => {
          const isSelected = activeAdjustmentId === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectAdjustment(item.id)}
              className={`flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-left text-[13.5px] transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--accent-soft)] text-[#60A5FA] font-medium'
                  : 'text-[var(--text-primary)] hover:bg-white/8'
              }`}
            >
              <span>{item.label}</span>
            </motion.button>
          );
        })}
      </div>
    </motion.section>
  );
}
