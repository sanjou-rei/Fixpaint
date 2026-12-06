import { useRef, useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import { clamp } from '../../../../data/gopaint/colorMath';

interface GradientSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  background?: string;
  accentFill?: boolean;
  showBadge?: boolean;
  compact?: boolean;
  onChange: (next: number) => void;
  onCommit?: () => void;
}

export function GradientSlider({
  label,
  value,
  min,
  max,
  suffix = '%',
  background,
  accentFill = false,
  showBadge = true,
  compact = false,
  onChange,
  onCommit,
}: GradientSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const ratio = clamp((value - min) / (max - min || 1), 0, 1);

  const updateFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextRatio = clamp((clientX - rect.left) / rect.width, 0, 1);
    onChange(Math.round(min + nextRatio * (max - min)));
  };

  return (
    <div className="flex items-center gap-2.5 w-full">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onKeyDown={(e) => {
          const step = Math.max(1, Math.round((max - min) / 50));
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(clamp(value + step, min, max));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(clamp(value - step, min, max));
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          setDragging(false);
          onCommit?.();
        }}
        onPointerCancel={() => setDragging(false)}
        className={`relative flex-1 ${
          compact ? 'h-[12px]' : 'h-[20px]'
        } rounded-full cursor-ew-resize touch-none select-none border border-white/12 overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]`}
        style={{
          background: background ?? 'rgba(255,255,255,0.14)',
        }}
      >
        {accentFill && (
          <div
            className="absolute top-0 bottom-0 left-0 rounded-full bg-[var(--accent)] pointer-events-none"
            style={{ width: `${ratio * 100}%` }}
          />
        )}

        <motion.div
          animate={{ scale: dragging ? 1.26 : 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 ${
            compact
              ? 'w-[16px] h-[16px] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.5)]'
              : 'w-[18px] h-[18px] border-2 border-white bg-black/25 shadow-[0_2px_6px_rgba(0,0,0,0.55)]'
          } rounded-full pointer-events-none`}
          style={{ left: `${ratio * 100}%` }}
        />
      </div>

      {showBadge && (
        <span className="w-[46px] py-0.5 px-1.5 rounded-md bg-[var(--chrome-elevated)] text-[11px] font-medium text-[var(--text-secondary)] tabular-nums text-center shrink-0">
          {value}
          {suffix}
        </span>
      )}
    </div>
  );
}
