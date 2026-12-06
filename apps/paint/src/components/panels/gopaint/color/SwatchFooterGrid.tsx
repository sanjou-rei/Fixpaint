import { motion } from '../../../../data/gopaint/motionBridge';
import { HIDUP_BARU_SWATCHES } from '../../../../data/gopaint/colorMath';

interface SwatchFooterGridProps {
  activeHex: string;
  recentColors: string[];
  onSelectSwatch: (hex: string) => void;
}

export function SwatchFooterGrid({
  activeHex,
  recentColors,
  onSelectSwatch,
}: SwatchFooterGridProps) {
  const upperActive = activeHex.toUpperCase();

  return (
    <div className="mt-1.5 pt-2 border-t border-white/8 flex flex-col gap-2.5">
      <div>
        <div className="text-[11px] text-[var(--text-muted)] mb-1.5">Warna sebelumnya</div>
        <div className="grid grid-cols-10 gap-1">
          {recentColors.slice(0, 10).map((hex, index) => {
            const isActive = upperActive === hex.toUpperCase();
            return (
              <motion.button
                key={`${hex}-${index}`}
                type="button"
                whileHover={{ scale: 1.16 }}
                whileTap={{ scale: 0.84 }}
                transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                onClick={() => onSelectSwatch(hex)}
                aria-label={`Warna sebelumnya ${hex}`}
                className={`aspect-square rounded-[5px] cursor-pointer ${
                  isActive
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-[#242426]'
                    : 'border border-white/10'
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[11px] text-[var(--text-muted)] mb-1.5">Hidup baru</div>
        <div className="grid grid-cols-10 gap-1">
          {HIDUP_BARU_SWATCHES.map((hex) => {
            const isActive = upperActive === hex.toUpperCase();
            return (
              <motion.button
                key={hex}
                type="button"
                whileHover={{ scale: 1.16 }}
                whileTap={{ scale: 0.84 }}
                transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                onClick={() => onSelectSwatch(hex)}
                aria-label={`Pilih warna ${hex}`}
                className={`aspect-square rounded-[5px] cursor-pointer ${
                  isActive
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-[#242426]'
                    : 'border border-white/10'
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
