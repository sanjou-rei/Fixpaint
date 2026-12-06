import { motion } from '../../../../data/gopaint/motionBridge';
import { Camera, Image as ImageIcon, X } from 'lucide-react';
import { SAMPLE_IMPORT_STUDIES } from '../../../../data/gopaint/studioPresets';

interface ImportModalProps {
  onClose: () => void;
  onPickSample: (gradient: string) => void;
}

export function ImportModal({ onClose, onPickSample }: ImportModalProps) {
  return (
    <motion.div
      data-testid="import-modal"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Impor gambar"
        initial={{ opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 10 }}
        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[332px] rounded-[22px] studio-chrome shadow-[0_28px_70px_rgba(0,0,0,0.55)] p-4"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[13px] font-medium text-[var(--text-secondary)]">Foto terakhir</h2>
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={onClose}
            aria-label="Tutup jendela impor"
            className="flex items-center justify-center w-7 h-7 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </motion.button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 mb-4">
          {SAMPLE_IMPORT_STUDIES.map((item) => (
            <motion.button
              key={item.id}
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.93 }}
              onClick={() => onPickSample(item.gradient)}
              aria-label={`Pilih ${item.label}`}
              className="aspect-square rounded-[10px] border border-white/10 cursor-pointer shadow-inner"
              style={{ background: item.gradient }}
            />
          ))}
        </div>

        <div className="pt-2 border-t border-white/8 flex flex-col gap-1">
          <div className="text-[11.5px] text-[var(--text-muted)] mb-1">Opsi lainnya</div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => onPickSample(SAMPLE_IMPORT_STUDIES[0].gradient)}
            className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13.5px] text-[var(--text-primary)] hover:bg-white/8 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>Ambil foto</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => onPickSample(SAMPLE_IMPORT_STUDIES[4].gradient)}
            className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13.5px] text-[var(--text-primary)] hover:bg-white/8 transition-colors cursor-pointer"
          >
            <ImageIcon className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>Pilih dari Galeri</span>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
