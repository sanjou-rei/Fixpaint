import { motion } from '../../../../data/gopaint/motionBridge';
import { MenuTab } from '../../../../types/gopaint/studio';

interface DetailsTabPanelProps {
  layerCount: number;
  onNavigateTab: (tab: MenuTab) => void;
}

export function DetailsTabPanel({ layerCount, onNavigateTab }: DetailsTabPanelProps) {
  const rows: readonly [string, string][] = [
    ['Ukuran kanvas', '237.07 × 155.79 mm | 300 dpi'],
    ['Lapisan', `${layerCount} / 256`],
    ['Total goresan', '237'],
    ['Waktu yang dihabiskan', '00:10:00'],
    ['Ukuran', '1.71 MB'],
    ['Profil warna', 'P3'],
  ];

  return (
    <motion.div
      key="perincian"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="flex flex-col gap-2.5 py-1 text-[12.5px]"
    >
      {rows.map(([key, value]) => (
        <div key={key} className="flex items-center justify-between gap-3">
          <span className="text-[var(--text-muted)]">{key}</span>
          <span className="text-[var(--text-primary)] font-medium tabular-nums text-right">
            {value}
          </span>
        </div>
      ))}

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={() => onNavigateTab('menu')}
        className="mt-1.5 pt-2 border-t border-white/8 text-center text-[13px] font-medium text-[#60A5FA] hover:text-white cursor-pointer"
      >
        Lihat lainnya
      </motion.button>
    </motion.div>
  );
}
