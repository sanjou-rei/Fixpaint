import { motion } from '../../../../data/gopaint/motionBridge';
import {
  ChevronLeft,
  Crop,
  Layers,
  Redo2,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { ActivePopover, BottomDockState } from '../../../../types/gopaint/studio';

interface TopBarProps {
  activePopover: ActivePopover;
  bottomDock: BottomDockState;
  activeColorHex: string;
  onTogglePopover: (popover: Exclude<ActivePopover, null>) => void;
  onToggleBottomMode: (mode: 'transform' | 'selection') => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetWorkspace: () => void;
}

function SelectionIcon() {
  return (
    <svg viewBox="0 0 20 20" className="w-[18px] h-[18px]" fill="none" aria-hidden="true">
      <circle
        cx="10"
        cy="10"
        r="6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="2.8 2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AdjustmentsCirclesIcon() {
  return (
    <svg viewBox="0 0 20 20" className="w-[18px] h-[18px]" fill="none" aria-hidden="true">
      <circle cx="10" cy="7.2" r="3.4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="7.4" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12.6" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function TopBar({
  activePopover,
  bottomDock,
  activeColorHex,
  onTogglePopover,
  onToggleBottomMode,
  onUndo,
  onRedo,
  onResetWorkspace,
}: TopBarProps) {
  const isAdjustActive = activePopover === 'adjustments' || bottomDock?.kind === 'adjustment';

  return (
    <header className="pointer-events-none fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-3.5 sm:px-5 pt-3.5">
      <motion.button
        type="button"
        onClick={onResetWorkspace}
        whileTap={{ scale: 0.9 }}
        aria-label="Tutup panel dan atur ulang tampilan"
        className="pointer-events-auto flex items-center justify-center w-10 h-10 rounded-full studio-chrome text-white/90 hover:text-white shadow-[0_8px_24px_rgba(0,0,0,0.28)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
      >
        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
      </motion.button>

      <nav
        aria-label="Bilah alat utama"
        className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 h-[42px] px-1.5 sm:px-2 rounded-full studio-chrome shadow-[0_12px_32px_rgba(0,0,0,0.32)]"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={onUndo}
          aria-label="Urungkan"
          className="flex items-center justify-center w-9 h-9 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Undo2 className="w-[17px] h-[17px]" aria-hidden="true" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={onRedo}
          aria-label="Ulangi"
          className="flex items-center justify-center w-9 h-9 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Redo2 className="w-[17px] h-[17px]" aria-hidden="true" />
        </motion.button>

        <div aria-hidden="true" className="w-px h-5 bg-white/12 mx-0.5 sm:mx-1" />

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onTogglePopover('menu')}
          aria-label="Menu kanvas"
          aria-expanded={activePopover === 'menu'}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
            activePopover === 'menu'
              ? 'text-[var(--accent)] bg-white/10'
              : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
          }`}
        >
          <SlidersHorizontal className="w-[17px] h-[17px]" aria-hidden="true" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onToggleBottomMode('selection')}
          aria-label="Seleksi"
          aria-expanded={bottomDock?.kind === 'selection'}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
            bottomDock?.kind === 'selection'
              ? 'text-[var(--accent)] bg-white/10'
              : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
          }`}
        >
          <SelectionIcon />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onToggleBottomMode('transform')}
          aria-label="Transformasi"
          aria-expanded={bottomDock?.kind === 'transform'}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
            bottomDock?.kind === 'transform'
              ? 'text-[var(--accent)] bg-white/10'
              : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
          }`}
        >
          <Crop className="w-[17px] h-[17px]" aria-hidden="true" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onTogglePopover('adjustments')}
          aria-label="Penyesuaian"
          aria-expanded={isAdjustActive}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
            isAdjustActive
              ? 'text-[var(--accent)] bg-white/10'
              : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
          }`}
        >
          <AdjustmentsCirclesIcon />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => onTogglePopover('layers')}
          aria-label="Lapisan"
          aria-expanded={activePopover === 'layers'}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
            activePopover === 'layers'
              ? 'text-[var(--accent)] bg-white/10'
              : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
          }`}
        >
          <Layers className="w-[17px] h-[17px]" aria-hidden="true" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.86 }}
          onClick={() => onTogglePopover('color')}
          aria-label={`Warna aktif ${activeColorHex}`}
          aria-expanded={activePopover === 'color'}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
            activePopover === 'color' ? 'bg-white/12' : 'hover:bg-white/10'
          }`}
        >
          <motion.span
            animate={{ scale: activePopover === 'color' ? 1.12 : 1 }}
            transition={{ type: 'spring', stiffness: 480, damping: 28 }}
            className="w-[22px] h-[22px] rounded-full border-2 border-white/85 shadow-inner"
            style={{ backgroundColor: activeColorHex }}
          />
        </motion.button>
      </nav>
    </header>
  );
}
