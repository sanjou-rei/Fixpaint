import { motion } from '../../../../data/gopaint/motionBridge';
import { Play } from 'lucide-react';
import { MenuTab } from '../../../../types/gopaint/studio';
import { SpringSwitch } from '../ui/SpringSwitch';

interface MenuTabPanelProps {
  showGuides: boolean;
  onToggleGuides: () => void;
  animationAssist: boolean;
  onToggleAnimationAssist: () => void;
  timelapseEnabled: boolean;
  onToggleTimelapse: () => void;
  onOpenImport: () => void;
  onToggleReference: () => void;
  onNavigateTab: (tab: MenuTab) => void;
}

export function MenuTabPanel({
  showGuides,
  onToggleGuides,
  animationAssist,
  onToggleAnimationAssist,
  timelapseEnabled,
  onToggleTimelapse,
  onOpenImport,
  onToggleReference,
  onNavigateTab,
}: MenuTabPanelProps) {
  return (
    <motion.div
      key="menu"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="flex flex-col divide-y divide-white/8 text-[13.5px]"
    >
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        onClick={onOpenImport}
        className="flex items-center justify-between py-2.5 text-left text-[var(--text-primary)] hover:text-white cursor-pointer"
      >
        <span>Impor gambar</span>
      </motion.button>

      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        onClick={onToggleReference}
        className="flex items-center justify-between py-2.5 text-left text-[var(--text-primary)] hover:text-white cursor-pointer"
      >
        <span>Referensi</span>
      </motion.button>

      <div className="flex items-center justify-between py-2.5">
        <span className="text-[var(--text-primary)]">Garis panduan</span>
        <SpringSwitch
          checked={showGuides}
          onToggle={onToggleGuides}
          ariaLabel="Aktifkan garis panduan"
        />
      </div>

      <div className="flex items-center justify-between py-2.5">
        <span className="text-[var(--text-primary)]">Animasi</span>
        <SpringSwitch
          checked={animationAssist}
          onToggle={onToggleAnimationAssist}
          ariaLabel="Aktifkan animasi"
        />
      </div>

      <div className="flex items-center justify-between py-2.5">
        <span className="text-[var(--text-primary)]">Time-lapse</span>
        <div className="flex items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onToggleTimelapse}
            aria-label="Putar pratinjau time-lapse"
            className="flex items-center justify-center w-6 h-6 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[#0A84FF]/30 transition-colors cursor-pointer"
          >
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
          </motion.button>
          <SpringSwitch
            checked={timelapseEnabled}
            onToggle={onToggleTimelapse}
            ariaLabel="Aktifkan time-lapse"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onNavigateTab('perincian')}
        className="flex items-center justify-between py-2.5 text-left text-[var(--text-primary)] hover:text-white cursor-pointer"
      >
        <span>Preferensi</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('ekspor')}
        className="flex items-center justify-between pt-2.5 pb-0.5 text-left text-[var(--text-primary)] hover:text-white cursor-pointer"
      >
        <span>Tutorial &amp; bantuan</span>
      </button>
    </motion.div>
  );
}
