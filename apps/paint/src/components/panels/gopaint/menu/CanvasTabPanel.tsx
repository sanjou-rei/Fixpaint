import { motion } from '../../../../data/gopaint/motionBridge';
import { FlipHorizontal2, FlipVertical2, Maximize2, RotateCw } from 'lucide-react';

interface CanvasTabPanelProps {
  canvasRotation: number;
  canvasScale: number;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onRotateCanvas: () => void;
  onToggleCanvasScale: () => void;
}

export function CanvasTabPanel({
  canvasRotation,
  canvasScale,
  onFlipHorizontal,
  onFlipVertical,
  onRotateCanvas,
  onToggleCanvasScale,
}: CanvasTabPanelProps) {
  return (
    <motion.div
      key="kanvas"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="flex flex-col divide-y divide-white/8 text-[13.5px]"
    >
      <button
        type="button"
        onClick={onToggleCanvasScale}
        className="flex items-center justify-between py-2.5 text-left text-[var(--text-primary)] hover:text-white cursor-pointer"
      >
        <span>Sesuaikan kanvas</span>
      </button>

      <div className="flex items-center justify-between py-2.5">
        <span className="text-[var(--text-primary)]">Balikkan kanvas</span>
        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onFlipHorizontal}
            aria-label="Balik horizontal"
            className="flex items-center justify-center w-8 h-7 rounded-lg bg-white/8 hover:bg-white/16 text-white/90 cursor-pointer"
          >
            <FlipHorizontal2 className="w-4 h-4" aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onFlipVertical}
            aria-label="Balik vertikal"
            className="flex items-center justify-center w-8 h-7 rounded-lg bg-white/8 hover:bg-white/16 text-white/90 cursor-pointer"
          >
            <FlipVertical2 className="w-4 h-4" aria-hidden="true" />
          </motion.button>
        </div>
      </div>

      <div className="flex items-center justify-between py-2.5">
        <span className="text-[var(--text-primary)]">Putar kanvas</span>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-[var(--chrome-elevated)] text-xs text-[var(--text-secondary)] tabular-nums">
            {canvasRotation}°
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.88, rotate: 45 }}
            onClick={onRotateCanvas}
            aria-label="Putar 90 derajat"
            className="flex items-center justify-center w-8 h-7 rounded-lg bg-white/8 hover:bg-white/16 text-white/90 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          </motion.button>
        </div>
      </div>

      <div className="flex items-center justify-between py-2.5">
        <span className="text-[var(--text-primary)]">Ubah skala kanvas</span>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-[var(--chrome-elevated)] text-xs text-[var(--text-secondary)] tabular-nums">
            {canvasScale}%
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onToggleCanvasScale}
            aria-label="Ubah skala kanvas"
            className="flex items-center justify-center w-8 h-7 rounded-lg bg-white/8 hover:bg-white/16 text-white/90 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </motion.button>
        </div>
      </div>

      <div className="py-2.5 text-[var(--text-primary)]">Salin kanvas</div>
      <div className="pt-2.5 pb-0.5 text-[var(--text-muted)] opacity-60">Tempel</div>
    </motion.div>
  );
}
