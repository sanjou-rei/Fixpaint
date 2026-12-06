import { motion } from '../../../../data/gopaint/motionBridge';
import { hsvToHex, hsvToRgb, rgbToHsv } from '../../../../data/gopaint/colorMath';
import { HsvColor } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';

interface SlidersTabProps {
  hsv: HsvColor;
  direction: number;
  onChangeHsv: (next: HsvColor) => void;
}

export function SlidersTab({ hsv, direction, onChangeHsv }: SlidersTabProps) {
  const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const pureHueHex = hsvToHex({ h: hsv.h, s: 100, v: 100 });

  return (
    <motion.div
      initial={{ opacity: 0, x: direction * 20, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: direction * -16, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      className="flex flex-col gap-3 py-1"
    >
      <div className="flex flex-col gap-2">
        <div className="text-[11px] font-medium text-[var(--text-muted)]">HSB</div>
        <GradientSlider
          label="Rona"
          value={hsv.h}
          min={0}
          max={360}
          suffix="°"
          background="linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)"
          onChange={(h) => onChangeHsv({ ...hsv, h })}
        />
        <GradientSlider
          label="Saturasi"
          value={hsv.s}
          min={0}
          max={100}
          suffix="%"
          background={`linear-gradient(to right, #FFFFFF, ${pureHueHex})`}
          onChange={(s) => onChangeHsv({ ...hsv, s })}
        />
        <GradientSlider
          label="Kecerahan"
          value={hsv.v}
          min={0}
          max={100}
          suffix="%"
          background={`linear-gradient(to right, #000000, ${hsvToHex({ h: hsv.h, s: hsv.s, v: 100 })})`}
          onChange={(v) => onChangeHsv({ ...hsv, v })}
        />
      </div>

      <div className="flex flex-col gap-2 pt-1.5 border-t border-white/8">
        <div className="text-[11px] font-medium text-[var(--text-muted)]">RGB</div>
        <GradientSlider
          label="Merah"
          value={r}
          min={0}
          max={255}
          suffix=""
          background={`linear-gradient(to right, rgb(0,${g},${b}), rgb(255,${g},${b}))`}
          onChange={(nextR) => onChangeHsv(rgbToHsv(nextR, g, b))}
        />
        <GradientSlider
          label="Hijau"
          value={g}
          min={0}
          max={255}
          suffix=""
          background={`linear-gradient(to right, rgb(${r},0,${b}), rgb(${r},255,${b}))`}
          onChange={(nextG) => onChangeHsv(rgbToHsv(r, nextG, b))}
        />
        <GradientSlider
          label="Biru"
          value={b}
          min={0}
          max={255}
          suffix=""
          background={`linear-gradient(to right, rgb(${r},${g},0), rgb(${r},${g},255))`}
          onChange={(nextB) => onChangeHsv(rgbToHsv(r, g, nextB))}
        />
      </div>
    </motion.div>
  );
}
