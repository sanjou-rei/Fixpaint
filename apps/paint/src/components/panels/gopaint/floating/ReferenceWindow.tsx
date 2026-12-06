import { useRef, useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import { Plus, X } from 'lucide-react';
import { clamp } from '../../../../data/gopaint/colorMath';
import { SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';

interface ReferenceWindowProps {
  onClose: () => void;
  onOpenImport: () => void;
  selectedSampleGradient: string | null;
  onClearSample: () => void;
}

export function ReferenceWindow({
  onClose,
  onOpenImport,
  selectedSampleGradient,
  onClearSample,
}: ReferenceWindowProps) {
  const [pos, setPos] = useState({ x: 68, y: 66 });
  const [size, setSize] = useState({ width: 296, height: 390 });
  const [interaction, setInteraction] = useState<'drag' | 'resize' | null>(null);

  const originRef = useRef({
    clientX: 0,
    clientY: 0,
    x: 68,
    y: 66,
    width: 296,
    height: 390,
  });

  return (
    <motion.section
      data-testid="reference-window"
      aria-label="Gambar referensi"
      initial={{ opacity: 0, scale: 0.9, y: -12 }}
      animate={{ opacity: 1, scale: 1, x: pos.x, y: pos.y, width: size.width, height: size.height }}
      exit={{ opacity: 0, scale: 0.88, y: -10, transition: { duration: 0.14 } }}
      transition={interaction !== null ? { duration: 0 } : SPRING_POPOVER}
      style={{ transformOrigin: 'top left' }}
      className="fixed top-0 left-0 z-25 flex flex-col rounded-[18px] studio-chrome shadow-[0_24px_60px_rgba(0,0,0,0.45)] overflow-hidden select-none"
    >
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setInteraction('drag');
          originRef.current = {
            clientX: e.clientX,
            clientY: e.clientY,
            x: pos.x,
            y: pos.y,
            width: size.width,
            height: size.height,
          };
        }}
        onPointerMove={(e) => {
          if (interaction !== 'drag') return;
          const maxX = Math.max(16, window.innerWidth - size.width - 16);
          const maxY = Math.max(56, window.innerHeight - size.height - 16);
          setPos({
            x: clamp(originRef.current.x + (e.clientX - originRef.current.clientX), 16, maxX),
            y: clamp(originRef.current.y + (e.clientY - originRef.current.clientY), 56, maxY),
          });
        }}
        onPointerUp={() => setInteraction(null)}
        onPointerCancel={() => setInteraction(null)}
        className="relative flex items-center justify-between px-3.5 pt-3 pb-2.5 cursor-grab active:cursor-grabbing touch-none"
      >
        <div
          aria-hidden="true"
          className="absolute top-1.5 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-white/30"
        />

        <span className="text-[12.5px] font-medium text-[var(--text-secondary)]">
          Gambar referensi
        </span>

        <motion.button
          type="button"
          whileTap={{ scale: 0.84 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          aria-label="Tutup gambar referensi"
          className="flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </motion.button>
      </div>

      <div className="relative flex-1 m-1.5 mt-0 rounded-[13px] bg-[#36363A] flex items-center justify-center overflow-hidden">
        {selectedSampleGradient ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full h-full flex items-end justify-end p-2.5"
            style={{ background: selectedSampleGradient }}
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onClearSample}
              className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md text-[11px] font-medium text-white hover:bg-black/70 cursor-pointer"
            >
              Ganti referensi
            </motion.button>
          </motion.div>
        ) : (
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Impor gambar</span>
          </motion.button>
        )}
      </div>

      <div
        role="separator"
        aria-label="Ubah ukuran jendela referensi"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          setInteraction('resize');
          originRef.current = {
            clientX: e.clientX,
            clientY: e.clientY,
            x: pos.x,
            y: pos.y,
            width: size.width,
            height: size.height,
          };
        }}
        onPointerMove={(e) => {
          if (interaction !== 'resize') return;
          const nextW = clamp(
            originRef.current.width + (e.clientX - originRef.current.clientX),
            220,
            Math.min(540, window.innerWidth - pos.x - 24)
          );
          const nextH = clamp(
            originRef.current.height + (e.clientY - originRef.current.clientY),
            230,
            Math.min(620, window.innerHeight - pos.y - 24)
          );
          setSize({ width: Math.round(nextW), height: Math.round(nextH) });
        }}
        onPointerUp={() => setInteraction(null)}
        onPointerCancel={() => setInteraction(null)}
        className="absolute bottom-1.5 right-1.5 w-6 h-6 flex items-end justify-end p-1 cursor-nwse-resize touch-none"
      >
        <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-white/35 rounded-br-[3px]" />
      </div>
    </motion.section>
  );
}
