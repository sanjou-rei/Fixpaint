import { useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import { Check, FileImage, FileText, Film, Images } from 'lucide-react';

interface ExportTabPanelProps {
  onExportFormat?: (format: string) => void;
}

export function ExportTabPanel({ onExportFormat }: ExportTabPanelProps) {
  const [exportedFormat, setExportedFormat] = useState<string | null>(null);

  const handleTap = (format: string) => {
    setExportedFormat(format);
    onExportFormat?.(format);
    window.setTimeout(() => {
      setExportedFormat((curr) => (curr === format ? null : curr));
    }, 1100);
  };

  return (
    <motion.div
      key="ekspor"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="flex flex-col gap-3.5 py-1.5"
    >
      <div>
        <div className="text-xs text-[var(--text-muted)] mb-2.5">Ekspor karya seni</div>
        <div className="grid grid-cols-4 gap-2">
          {(['FLAT', 'PSD', 'PNG', 'JPEG'] as const).map((fmt) => {
            const isDone = exportedFormat === fmt;
            return (
              <motion.button
                key={fmt}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => handleTap(fmt)}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/7 hover:bg-white/14 transition-colors cursor-pointer"
              >
                {isDone ? (
                  <Check className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
                ) : fmt === 'PSD' ? (
                  <FileText className="w-5 h-5 text-white/90" aria-hidden="true" />
                ) : (
                  <FileImage className="w-5 h-5 text-white/90" aria-hidden="true" />
                )}
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">{fmt}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-xs text-[var(--text-muted)] mb-2.5">Ekspor animasi</div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'MP4', label: 'MP4', icon: Film },
            { id: 'GIF', label: 'GIF', icon: Film },
            { id: 'BERJILID', label: 'Gambar berjilid', icon: Images },
          ].map(({ id, label, icon: Icon }) => {
            const isDone = exportedFormat === id;
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => handleTap(id)}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-xl bg-white/7 hover:bg-white/14 transition-colors cursor-pointer"
              >
                {isDone ? (
                  <Check className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
                ) : (
                  <Icon className="w-5 h-5 text-white/90" aria-hidden="true" />
                )}
                <span className="text-[11px] font-medium text-[var(--text-secondary)] text-center leading-tight">
                  {label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
