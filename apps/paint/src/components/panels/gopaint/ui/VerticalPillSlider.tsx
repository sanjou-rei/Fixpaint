import { useRef, useState } from 'react';
import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { clamp } from '../../../../data/gopaint/colorMath';

interface VerticalPillSliderProps {
  label: string;
  value: number;
  unit: string;
  onChange: (next: number) => void;
}

export function VerticalPillSlider({
  label,
  value,
  unit,
  onChange,
}: VerticalPillSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromClientY = (clientY: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = 1 - clamp((clientY - rect.top) / rect.height, 0, 1);
    onChange(Math.round(ratio * 100));
  };

  return (
    <div className="relative flex items-center justify-center py-1">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(clamp(value + 5, 0, 100));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(clamp(value - 5, 0, 100));
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromClientY(e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className="relative w-5 h-[132px] sm:h-[156px] rounded-full bg-white/12 cursor-ns-resize touch-none select-none overflow-visible focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
      >
        <div
          className="absolute bottom-0 left-0 right-0 rounded-full bg-white/24 pointer-events-none"
          style={{ height: `${value}%` }}
        />

        <motion.div
          animate={{ scale: dragging ? 1.24 : 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          className="absolute left-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-[#ECECEE] shadow-[0_2px_8px_rgba(0,0,0,0.45)] pointer-events-none"
          style={{ bottom: `calc(${value}% - 9px)` }}
        />
      </div>

      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0, x: -6, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
            className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-lg studio-chrome text-xs font-medium tabular-nums whitespace-nowrap shadow-xl"
          >
            {label} {value}
            {unit}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
