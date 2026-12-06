import { AdjustmentId, AdjustmentValues, LiquifyMode } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';
import { SegmentedTabs, TabOption } from '../ui/SegmentedTabs';

interface LiquifyAndBlurControlsProps {
  id: Exclude<AdjustmentId, 'hsb' | 'color-balance' | 'curves' | 'bloom' | 'gradient-map' | 'invert'>;
  title: string;
  values: AdjustmentValues;
  onChange: (next: AdjustmentValues) => void;
}

const LIQUIFY_TABS: readonly TabOption<LiquifyMode>[] = [
  { id: 'dorong', label: 'Dorong' },
  { id: 'putar-kiri', label: 'Putar Kiri' },
  { id: 'putar-kanan', label: 'Putar Kanan' },
  { id: 'cubit', label: 'Cubit' },
  { id: 'perluas', label: 'Perluas' },
];

export function LiquifyAndBlurControls({
  id,
  title,
  values,
  onChange,
}: LiquifyAndBlurControlsProps) {
  if (id === 'gaussian-blur' || id === 'sharpen' || id === 'noise') {
    const val =
      id === 'gaussian-blur'
        ? values.gaussianBlur
        : id === 'sharpen'
        ? values.sharpen
        : values.noise;

    return (
      <div className="flex items-center gap-3">
        <GradientSlider
          label={title}
          value={val}
          min={0}
          max={100}
          accentFill
          compact
          onChange={(next) => {
            if (id === 'gaussian-blur') onChange({ ...values, gaussianBlur: next });
            else if (id === 'sharpen') onChange({ ...values, sharpen: next });
            else onChange({ ...values, noise: next });
          }}
        />
      </div>
    );
  }

  if (id === 'motion-blur') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-[var(--text-muted)]">Intensitas</span>
          <GradientSlider
            label="Intensitas pengaburan gerakan"
            value={values.motionBlur.amount}
            min={0}
            max={100}
            accentFill
            compact
            onChange={(amount) =>
              onChange({ ...values, motionBlur: { ...values.motionBlur, amount } })
            }
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-[var(--text-muted)]">Sudut arah</span>
          <GradientSlider
            label="Sudut pengaburan gerakan"
            value={values.motionBlur.angle}
            min={0}
            max={360}
            suffix="°"
            accentFill
            compact
            onChange={(angle) =>
              onChange({ ...values, motionBlur: { ...values.motionBlur, angle } })
            }
          />
        </div>
      </div>
    );
  }

  if (id === 'perspective-blur') {
    return (
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <SegmentedTabs
          tabs={[
            { id: 'arah', label: 'Arah' },
            { id: 'radial', label: 'Radial' },
          ]}
          activeId={values.perspectiveBlur.mode}
          onChange={(mode) =>
            onChange({ ...values, perspectiveBlur: { ...values.perspectiveBlur, mode } })
          }
          layoutId="perspBlurTab"
          ariaLabel="Mode pengaburan perspektif"
          variant="compact"
        />
        <GradientSlider
          label="Intensitas pengaburan perspektif"
          value={values.perspectiveBlur.amount}
          min={0}
          max={100}
          accentFill
          compact
          onChange={(amount) =>
            onChange({ ...values, perspectiveBlur: { ...values.perspectiveBlur, amount } })
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <SegmentedTabs
        tabs={LIQUIFY_TABS}
        activeId={values.liquify.mode}
        onChange={(mode) => onChange({ ...values, liquify: { ...values.liquify, mode } })}
        layoutId="liquifyModePill"
        ariaLabel="Mode pencairan"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-[var(--text-muted)]">Ukuran</span>
          <GradientSlider
            label="Ukuran pencairan"
            value={values.liquify.size}
            min={5}
            max={100}
            accentFill
            compact
            onChange={(size) => onChange({ ...values, liquify: { ...values.liquify, size } })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-[var(--text-muted)]">Tekanan</span>
          <GradientSlider
            label="Tekanan pencairan"
            value={values.liquify.pressure}
            min={0}
            max={100}
            accentFill
            compact
            onChange={(pressure) =>
              onChange({ ...values, liquify: { ...values.liquify, pressure } })
            }
          />
        </div>
      </div>
    </div>
  );
}
