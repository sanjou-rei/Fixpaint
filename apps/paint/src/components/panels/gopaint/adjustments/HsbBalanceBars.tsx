import { motion } from '../../../../data/gopaint/motionBridge';
import { X } from 'lucide-react';
import { AdjustmentValues, ToneRange } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';
import { SegmentedTabs, TabOption } from '../ui/SegmentedTabs';

interface HsbBarProps {
  values: AdjustmentValues['hsb'];
  onChange: (next: AdjustmentValues['hsb']) => void;
  onClose: () => void;
}

export function HsbBottomBar({ values, onChange, onClose }: HsbBarProps) {
  return (
    <div
      data-testid="adj-bar-hsb"
      className="w-[min(640px,calc(100vw-28px))] rounded-[20px] studio-chrome shadow-[0_20px_50px_rgba(0,0,0,0.48)] px-4 py-3"
    >
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[13px] font-semibold tracking-tight">Rona/Saturasi/Kecerahan</span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={onClose}
          aria-label="Tutup Rona/Saturasi/Kecerahan"
          className="flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </motion.button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {[
          {
            key: 'hue' as const,
            label: 'Rona',
            val: values.hue,
            bg: 'linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
          },
          {
            key: 'saturation' as const,
            label: 'Saturasi',
            val: values.saturation,
            bg: 'linear-gradient(to right, #808080, #2E8BFF)',
          },
          {
            key: 'brightness' as const,
            label: 'Kecerahan',
            val: values.brightness,
            bg: 'linear-gradient(to right, #000000, #FFFFFF)',
          },
        ].map((item) => (
          <div key={item.key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-[var(--text-secondary)]">{item.label}</span>
              <span className="text-[var(--text-muted)] tabular-nums">{item.val}%</span>
            </div>
            <GradientSlider
              label={item.label}
              value={item.val}
              min={0}
              max={100}
              compact
              showBadge={false}
              background={item.bg}
              onChange={(next) => onChange({ ...values, [item.key]: next })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

const TONE_TABS: readonly TabOption<ToneRange>[] = [
  { id: 'bayangan', label: 'Bayangan' },
  { id: 'tengah', label: 'Warna tengah-tengah' },
  { id: 'sorotan', label: 'Sorotan' },
];

interface ColorBalanceBarProps {
  tone: ToneRange;
  balance: AdjustmentValues['balance'];
  onToneChange: (tone: ToneRange) => void;
  onChangeTriple: (tone: ToneRange, next: AdjustmentValues['balance'][ToneRange]) => void;
  onClose: () => void;
}

export function ColorBalanceBottomBar({
  tone,
  balance,
  onToneChange,
  onChangeTriple,
  onClose,
}: ColorBalanceBarProps) {
  const current = balance[tone];

  return (
    <div
      data-testid="adj-bar-color-balance"
      className="w-[min(650px,calc(100vw-28px))] rounded-[20px] studio-chrome shadow-[0_20px_50px_rgba(0,0,0,0.48)] px-4 py-3"
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 mb-3">
        <span className="order-1 text-[13px] font-semibold tracking-tight whitespace-nowrap">
          Keseimbangan warna
        </span>

        <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-[348px]">
          <SegmentedTabs
            tabs={TONE_TABS}
            activeId={tone}
            onChange={onToneChange}
            layoutId="balanceTonePill"
            ariaLabel="Rentang nada keseimbangan warna"
            pillBgClass="bg-[#46464C]"
          />
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={onClose}
          aria-label="Tutup Keseimbangan warna"
          className="order-2 sm:order-3 flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </motion.button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {[
          {
            key: 'cyanRed' as const,
            left: 'Sian',
            right: 'Merah',
            val: current.cyanRed,
            bg: 'linear-gradient(to right, #06B6D4, #71717A, #EF4444)',
          },
          {
            key: 'magentaGreen' as const,
            left: 'Magenta',
            right: 'Hijau',
            val: current.magentaGreen,
            bg: 'linear-gradient(to right, #EC4899, #71717A, #22C55E)',
          },
          {
            key: 'yellowBlue' as const,
            left: 'Kuning',
            right: 'Biru',
            val: current.yellowBlue,
            bg: 'linear-gradient(to right, #EAB308, #71717A, #3B82F6)',
          },
        ].map((slider) => (
          <div key={slider.key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--text-muted)]">{slider.left}</span>
              <span className="text-[var(--text-secondary)] tabular-nums">{slider.val}%</span>
              <span className="text-[var(--text-muted)]">{slider.right}</span>
            </div>
            <GradientSlider
              label={`${slider.left} ke ${slider.right}`}
              value={slider.val}
              min={-100}
              max={100}
              compact
              showBadge={false}
              background={slider.bg}
              onChange={(next) => onChangeTriple(tone, { ...current, [slider.key]: next })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
