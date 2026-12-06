import { useRef, useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import { SPRING_LOUPE } from '../../../../data/gopaint/studioPresets';
import { hsvToHex, pointToSv } from '../../../../data/gopaint/colorMath';
import { HsvColor } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';

interface SvPaletteTabProps {
  hsv: HsvColor;
  direction: number;
  onChangeHsv: (next: HsvColor) => void;
  onCommitColor: (hex: string) => void;
}

export function SvPaletteTab({
  hsv,
  direction,
  onChangeHsv,
  onCommitColor,
}: SvPaletteTabProps) {
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const [isPicking, setIsPicking] = useState(false);

  const activeHex = hsvToHex(hsv);
  const pureHueHex = hsvToHex({ h: hsv.h, s: 100, v: 100 });

  const updateSv = (clientX: number, clientY: number) => {
    const rect = svBoxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const { s, v } = pointToSv(
      (clientX - rect.left) / rect.width,
      (clientY - rect.top) / rect.height
    );
    onChangeHsv({ ...hsv, s, v });
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: direction * 20, scale: 0.97 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: direction * -16, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      className="flex flex-col gap-2.5"
    >
      <div
        ref={svBoxRef}
        data-testid="sv-palette-box"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setIsPicking(true);
          updateSv(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (isPicking) updateSv(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          setIsPicking(false);
          onCommitColor(hsvToHex(hsv));
        }}
        onPointerCancel={() => setIsPicking(false)}
        className="relative w-full h-[182px] rounded-[8px] cursor-crosshair touch-none overflow-visible"
        style={{
          backgroundColor: pureHueHex,
          backgroundImage:
            'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
        }}
      >
        <motion.div
          animate={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%` }}
          transition={
            isPicking ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 30 }
          }
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
        >
          <motion.div
            data-testid="color-loupe"
            data-expanded={String(isPicking)}
            animate={
              isPicking
                ? { width: 48, height: 48, y: -14, borderWidth: 2 }
                : { width: 14, height: 14, y: 0, borderWidth: 2 }
            }
            transition={SPRING_LOUPE}
            className="relative flex items-end justify-center rounded-full border-white shadow-[0_6px_22px_rgba(0,0,0,0.48)]"
            style={{ backgroundColor: isPicking ? activeHex : 'transparent' }}
          >
            <motion.span
              animate={{ scale: isPicking ? 1 : 0, opacity: isPicking ? 0.72 : 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 30 }}
              className="mb-1 w-3.5 h-3.5 rounded-full bg-white/85 blur-[0.4px]"
            />
          </motion.div>
        </motion.div>
      </div>

      <div className="flex flex-col gap-2 pt-0.5">
        <GradientSlider
          label="Rona"
          value={hsv.h}
          min={0}
          max={360}
          suffix="°"
          background="linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)"
          onChange={(h) => onChangeHsv({ ...hsv, h })}
          onCommit={() => onCommitColor(hsvToHex(hsv))}
        />
        <GradientSlider
          label="Saturasi"
          value={hsv.s}
          min={0}
          max={100}
          suffix="%"
          background={`linear-gradient(to right, #FFFFFF, ${pureHueHex})`}
          onChange={(s) => onChangeHsv({ ...hsv, s })}
          onCommit={() => onCommitColor(hsvToHex(hsv))}
        />
        <GradientSlider
          label="Kecerahan"
          value={hsv.v}
          min={0}
          max={100}
          suffix="%"
          background={`linear-gradient(to right, #000000, ${hsvToHex({ h: hsv.h, s: hsv.s, v: 100 })})`}
          onChange={(v) => onChangeHsv({ ...hsv, v })}
          onCommit={() => onCommitColor(hsvToHex(hsv))}
        />
      </div>
    </motion.div>
  );
}
