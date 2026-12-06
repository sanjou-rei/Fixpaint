import { motion } from '../../../../data/gopaint/motionBridge';
import { PALETTE_CARDS } from '../../../../data/gopaint/colorMath';

interface SwatchCardsTabProps {
  activeHex: string;
  direction: number;
  onSelectSwatch: (hex: string) => void;
}

export function SwatchCardsTab({ activeHex, direction, onSelectSwatch }: SwatchCardsTabProps) {
  return (
    <motion.div
      initial={{ opacity: 0, x: direction * 20, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: direction * -16, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      className="flex flex-col gap-3 max-h-[268px] overflow-y-auto studio-scroll pr-0.5 py-0.5"
    >
      {PALETTE_CARDS.map((card) => (
        <div key={card.name} className="flex flex-col gap-1.5">
          <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            {card.name}
          </span>
          <div className="grid grid-cols-10 gap-1">
            {card.colors.map((hex) => {
              const isSelected = activeHex.toUpperCase() === hex.toUpperCase();
              return (
                <motion.button
                  key={`${card.name}-${hex}`}
                  type="button"
                  whileHover={{ scale: 1.16 }}
                  whileTap={{ scale: 0.84 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                  onClick={() => onSelectSwatch(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  aria-pressed={isSelected}
                  className={`aspect-square rounded-[5px] cursor-pointer transition-shadow ${
                    isSelected
                      ? 'ring-2 ring-white ring-offset-1 ring-offset-[#242426]'
                      : 'border border-white/10'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </div>
      ))}
    </motion.div>
  );
}
