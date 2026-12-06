import { useRef, useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import { RotateCcw, X } from 'lucide-react';
import { buildCurveSvgPath, updateCurveNode } from '../../../../data/gopaint/curvesMath';
import { AdjustmentValues, CurveChannel } from '../../../../types/gopaint/studio';

interface CurvesPanelProps {
  channel: CurveChannel;
  curves: AdjustmentValues['curves'];
  onChannelChange: (channel: CurveChannel) => void;
  onUpdatePoints: (channel: CurveChannel, points: AdjustmentValues['curves'][CurveChannel]) => void;
  onResetChannel: (channel: CurveChannel) => void;
  onClose: () => void;
}

const CHANNELS: { id: CurveChannel; label: string; color: string }[] = [
  { id: 'master', label: 'Semua kanal', color: '#FFFFFF' },
  { id: 'r', label: 'Kanal merah', color: '#FF453A' },
  { id: 'g', label: 'Kanal hijau', color: '#32D74B' },
  { id: 'b', label: 'Kanal biru', color: '#0A84FF' },
];

export function CurvesPanel({
  channel,
  curves,
  onChannelChange,
  onUpdatePoints,
  onResetChannel,
  onClose,
}: CurvesPanelProps) {
  const graphRef = useRef<SVGSVGElement | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  const activePoints = curves[channel];
  const activeColor = CHANNELS.find((c) => c.id === channel)?.color ?? '#FFFFFF';
  const pathD = buildCurveSvgPath(activePoints, 160);

  const moveNodeFromPointer = (clientX: number, clientY: number, idx: number) => {
    const rect = graphRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (clientX - rect.left) / rect.width;
    const ny = 1 - (clientY - rect.top) / rect.height;
    onUpdatePoints(channel, updateCurveNode(activePoints, idx, nx, ny));
  };

  return (
    <div
      data-testid="adj-bar-curves"
      className="w-[264px] rounded-[20px] studio-chrome shadow-[0_22px_54px_rgba(0,0,0,0.5)] p-3.5"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[13.5px] font-semibold tracking-tight">Kurva</span>
        <div className="flex items-center gap-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={() => onResetChannel(channel)}
            aria-label="Atur ulang kurva"
            className="flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={onClose}
            aria-label="Tutup Kurva"
            className="flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </motion.button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div role="radiogroup" aria-label="Kanal kurva" className="flex flex-col gap-2.5">
          {CHANNELS.map((ch) => {
            const isSelected = channel === ch.id;
            return (
              <motion.button
                key={ch.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={ch.label}
                whileTap={{ scale: 0.85 }}
                onClick={() => onChannelChange(ch.id)}
                className="relative flex items-center justify-center w-6 h-6 rounded-full cursor-pointer"
              >
                {isSelected && (
                  <motion.span
                    layoutId="curveChannelRing"
                    transition={{ type: 'spring', stiffness: 480, damping: 30 }}
                    className="absolute inset-0 rounded-full ring-2 ring-white ring-offset-2 ring-offset-[#242426]"
                  />
                )}
                <span className="w-5 h-5 rounded-full" style={{ backgroundColor: ch.color }} />
              </motion.button>
            );
          })}
        </div>

        <svg
          ref={graphRef}
          viewBox="0 0 160 160"
          className="w-[172px] h-[172px] rounded-xl bg-[#1A1A1D] border border-white/12 touch-none select-none overflow-visible"
          onPointerMove={(e) => {
            if (draggingIdx !== null) moveNodeFromPointer(e.clientX, e.clientY, draggingIdx);
          }}
          onPointerUp={() => setDraggingIdx(null)}
          onPointerCancel={() => setDraggingIdx(null)}
        >
          {[40, 80, 120].map((pos) => (
            <g key={pos}>
              <line x1={pos} y1={0} x2={pos} y2={160} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
              <line x1={0} y1={pos} x2={160} y2={pos} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
            </g>
          ))}

          <line
            x1={0}
            y1={160}
            x2={160}
            y2={0}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          <path d={pathD} fill="none" stroke={activeColor} strokeWidth="2.2" strokeLinecap="round" />

          {activePoints.map((pt, idx) => {
            const cx = pt.x * 160;
            const cy = (1 - pt.y) * 160;
            const isDragging = draggingIdx === idx;
            return (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={isDragging ? 7.5 : 5.5}
                fill={activeColor}
                stroke="#18181B"
                strokeWidth="2"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
                  setDraggingIdx(idx);
                }}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
