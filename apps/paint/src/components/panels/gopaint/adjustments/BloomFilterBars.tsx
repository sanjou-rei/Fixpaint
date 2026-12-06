import { motion } from '../../../../data/gopaint/motionBridge';
import { X } from 'lucide-react';
import { GRADIENT_MAP_PRESETS } from '../../../../data/gopaint/studioPresets';
import { AdjustmentId, AdjustmentValues } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';
import { SpringSwitch } from '../ui/SpringSwitch';
import { LiquifyAndBlurControls } from './LiquifyAndBlurControls';

interface BloomFilterBarsProps {
  id: Exclude<AdjustmentId, 'hsb' | 'color-balance' | 'curves'>;
  values: AdjustmentValues;
  onChange: (next: AdjustmentValues) => void;
  onClose: () => void;
}

const TITLES: Record<BloomFilterBarsProps['id'], string> = {
  bloom: 'Mekar',
  'gradient-map': 'Peta warna',
  invert: 'Inversi',
  'gaussian-blur': 'Pengaburan Gaussian',
  'motion-blur': 'Pengaburan gerakan',
  'perspective-blur': 'Pengaburan perspektif',
  sharpen: 'Ketajaman',
  noise: 'Derau',
  liquify: 'Pencairan',
};

export function BloomFilterBars({ id, values, onChange, onClose }: BloomFilterBarsProps) {
  return (
    <div
      data-testid={`adj-bar-${id}`}
      className={`${
        id === 'bloom' || id === 'liquify'
          ? 'w-[min(660px,calc(100vw-28px))]'
          : 'w-[min(460px,calc(100vw-28px))]'
      } rounded-[20px] studio-chrome shadow-[0_20px_50px_rgba(0,0,0,0.48)] px-4 py-3`}
    >
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[13px] font-semibold tracking-tight">{TITLES[id]}</span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={onClose}
          aria-label={`Tutup ${TITLES[id]}`}
          className="flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </motion.button>
      </div>

      {id === 'bloom' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              ['nilai', 'Nilai'],
              ['transisi', 'Transisi'],
              ['ukuran', 'Ukuran'],
              ['pergelap', 'Pergelap'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-[var(--text-secondary)]">{label}</span>
                <span className="text-[var(--text-muted)] tabular-nums">{values.bloom[key]}%</span>
              </div>
              <GradientSlider
                label={label}
                value={values.bloom[key]}
                min={0}
                max={100}
                accentFill
                compact
                showBadge={false}
                onChange={(next) =>
                  onChange({ ...values, bloom: { ...values.bloom, [key]: next } })
                }
              />
            </div>
          ))}
        </div>
      )}

      {id === 'gradient-map' && (
        <div className="grid grid-cols-5 gap-2">
          {GRADIENT_MAP_PRESETS.map((preset) => {
            const isActive = values.gradientPreset === preset.id;
            return (
              <motion.button
                key={preset.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onChange({ ...values, gradientPreset: preset.id })}
                className="flex flex-col items-center gap-1 cursor-pointer"
              >
                <span
                  className={`w-full h-7 rounded-lg border-2 transition-all ${
                    isActive ? 'border-[var(--accent)] scale-[1.03]' : 'border-white/15'
                  }`}
                  style={{ background: preset.css }}
                />
                <span className="text-[11px] text-[var(--text-secondary)]">{preset.label}</span>
              </motion.button>
            );
          })}
        </div>
      )}

      {id === 'invert' && (
        <div className="flex items-center justify-between py-1">
          <span className="text-[13px] text-[var(--text-secondary)]">Balikkan warna lapisan</span>
          <SpringSwitch
            checked={values.invertEnabled}
            onToggle={() => onChange({ ...values, invertEnabled: !values.invertEnabled })}
            ariaLabel="Balikkan warna lapisan"
          />
        </div>
      )}

      {id !== 'bloom' && id !== 'gradient-map' && id !== 'invert' && (
        <LiquifyAndBlurControls id={id} title={TITLES[id]} values={values} onChange={onChange} />
      )}
    </div>
  );
}
