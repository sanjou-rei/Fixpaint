import { useRef, useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import { SPRING_LOUPE } from '../../../../data/gopaint/studioPresets';
import { hsvToHex, pointToSv, vectorToHue } from '../../../../data/gopaint/colorMath';
import { HsvColor } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';

interface ColorWheelTabProps {
  hsv: HsvColor;
  direction: number;
  onChangeHsv: (next: HsvColor) => void;
  onCommitColor: (hex: string) => void;
}

export function ColorWheelTab({
  hsv,
  direction,
  onChangeHsv,
  onCommitColor,
}: ColorWheelTabProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [dragMode, setDragMode] = useState<'ring' | 'inner' | null>(null);

  const activeHex = hsvToHex(hsv);
  const pureHueHex = hsvToHex({ h: hsv.h, s: 100, v: 100 });

  const updateHue = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextH = vectorToHue(
      clientX - (rect.left + rect.width / 2),
      clientY - (rect.top + rect.height / 2)
    );
    onChangeHsv({ ...hsv, h: nextH });
  };

  const updateInnerSv = (clientX: number, clientY: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const { s, v } = pointToSv(
      (clientX - rect.left) / rect.width,
      (clientY - rect.top) / rect.height
    );
    onChangeHsv({ ...hsv, s, v });
  };

  const ringRad = ((hsv.h - 90) * Math.PI) / 180;
  const knobX = 96 + Math.cos(ringRad) * 84;
  const knobY = 96 + Math.sin(ringRad) * 84;

  return (
    <motion.div
      initial={{ opacity: 0, x: direction * 20, scale: 0.94 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: direction * -16, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
      className="flex flex-col gap-2.5"
    >
      <div className="flex justify-center py-0.5">
        <div
          ref={wheelRef}
          data-testid="cincin-hue-wheel"
          onPointerDown={(e) => {
            const rect = wheelRef.current?.getBoundingClientRect();
            if (!rect) return;
            const dist = Math.hypot(
              e.clientX - (rect.left + rect.width / 2),
              e.clientY - (rect.top + rect.height / 2)
            );
            if (dist >= 70) {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragMode('ring');
              updateHue(e.clientX, e.clientY);
            }
          }}
          onPointerMove={(e) => {
            if (dragMode === 'ring') updateHue(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            if (dragMode === 'ring') {
              setDragMode(null);
              onCommitColor(hsvToHex(hsv));
            }
          }}
          onPointerCancel={() => setDragMode(null)}
          className="relative w-[192px] h-[192px] rounded-full flex items-center justify-center touch-none cursor-pointer"
          style={{
            background:
              'conic-gradient(from 0deg, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
          }}
        >
          <div className="w-[146px] h-[146px] rounded-full bg-[#242426] flex items-center justify-center">
            <div
              data-testid="cincin-sv-box"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragMode('inner');
                updateInnerSv(e.clientX, e.clientY, e.currentTarget);
              }}
              onPointerMove={(e) => {
                if (dragMode === 'inner') updateInnerSv(e.clientX, e.clientY, e.currentTarget);
              }}
              onPointerUp={() => {
                setDragMode(null);
                onCommitColor(hsvToHex(hsv));
              }}
              onPointerCancel={() => setDragMode(null)}
              className="relative w-[100px] h-[100px] rounded-[6px] cursor-crosshair touch-none overflow-visible"
            >
              <div
                className="w-full h-full rounded-[6px] border border-white/12 shadow-inner"
                style={{
                  backgroundColor: pureHueHex,
                  backgroundImage:
                    'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                }}
              />

              <motion.div
                animate={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%` }}
                transition={
                  dragMode === 'inner'
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 420, damping: 30 }
                }
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
              >
                <motion.div
                  data-testid="cincin-loupe"
                  data-expanded={String(dragMode === 'inner')}
                  animate={
                    dragMode === 'inner'
                      ? { width: 46, height: 46, y: -14, borderWidth: 2 }
                      : { width: 14, height: 14, y: 0, borderWidth: 2 }
                  }
                  transition={SPRING_LOUPE}
                  className="relative flex items-end justify-center rounded-full border-white shadow-[0_6px_22px_rgba(0,0,0,0.48)]"
                  style={{ backgroundColor: dragMode === 'inner' ? activeHex : 'transparent' }}
                >
                  <motion.span
                    animate={{
                      scale: dragMode === 'inner' ? 1 : 0,
                      opacity: dragMode === 'inner' ? 0.72 : 0,
                    }}
                    transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                    className="mb-1 w-3.5 h-3.5 rounded-full bg-white/85 blur-[0.4px]"
                  />
                </motion.div>
              </motion.div>
            </div>
          </div>

          <motion.div
            animate={{
              left: `${knobX}px`,
              top: `${knobY}px`,
              scale: dragMode === 'ring' ? 1.32 : 1,
            }}
            transition={
              dragMode === 'ring'
                ? { left: { duration: 0 }, top: { duration: 0 }, scale: { type: 'spring', stiffness: 500, damping: 26 } }
                : { type: 'spring', stiffness: 420, damping: 30 }
            }
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[18px] h-[18px] rounded-full border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
            style={{ backgroundColor: pureHueHex }}
          />
        </div>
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
