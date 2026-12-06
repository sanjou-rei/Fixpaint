import React, { useId } from 'react';
import type { BrushPreset } from '../../types/brushEngineTypes';

export interface BrushStrokePreviewProps {
  preset: BrushPreset;
  color?: string;
}

const STEPS = 32;
const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);
const seeded = (i: number, salt: number): number => {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

const SAMPLES = Array.from({ length: STEPS + 1 }, (_, i) => {
  const t = i / STEPS;
  return { x: 12 + t * 196, y: 17 - Math.sin(t * Math.PI * 2) * 8.5 };
}).map((p, i, arr) => {
  const prev = arr[Math.max(0, i - 1)];
  const next = arr[Math.min(STEPS, i + 1)];
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  return { ...p, nx: -dy / len, ny: dx / len };
});

const CENTER_PATH = `M ${SAMPLES.map((s) => `${s.x.toFixed(1)} ${s.y.toFixed(1)}`).join(' L ')}`;

function buildTaperRibbon(preset: BrushPreset): string {
  const fadeStart = clamp(preset.stabilizer.forceFadeStart || 0.06, 0.02, 0.45);
  const fadeEnd = clamp(preset.stabilizer.forceFadeEnd || 0.08, 0.02, 0.45);
  const maxHalf = clamp(2.1 + preset.baseSize * 0.1, 2.2, 8.6);
  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const s = SAMPLES[i];
    const startMul = t < fadeStart ? Math.max(0.08, t / fadeStart) : 1;
    const endMul = 1 - t < fadeEnd ? Math.max(0.08, (1 - t) / fadeEnd) : 1;
    const hw = maxHalf * startMul * endMul * (0.72 + 0.28 * Math.sin(t * Math.PI));
    upper.push(`${(s.x + s.nx * hw).toFixed(1)} ${(s.y + s.ny * hw).toFixed(1)}`);
    lower.unshift(`${(s.x - s.nx * hw).toFixed(1)} ${(s.y - s.ny * hw).toFixed(1)}`);
  }
  return `M ${upper.join(' L ')} L ${lower.join(' L ')} Z`;
}

export const BrushStrokePreview: React.FC<BrushStrokePreviewProps> = ({ preset, color = '#f2f2f4' }) => {
  const filterId = `blur-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const op = clamp(preset.opacity, 0.25, 1);

  if (preset.category === 'pencil') {
    const sw = clamp(1.3 + preset.baseSize * 0.08, 1.4, 3.8);
    return (
      <svg viewBox="0 0 220 34" width="100%" height={34} aria-hidden="true" style={{ display: 'block' }}>
        <path d={CENTER_PATH} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeOpacity={op * 0.88} />
        <path d={CENTER_PATH} fill="none" stroke={color} strokeWidth={sw * 0.55} strokeDasharray="2 3" strokeLinecap="round" strokeOpacity={op * 0.45} />
        {SAMPLES.filter((_, i) => i % 2 === 1).map((s, i) => (
          <circle key={i} cx={s.x + seeded(i, 1) * (1.5 + preset.scatter * 6)} cy={s.y + seeded(i, 2) * (1.8 + preset.scatter * 6)} r={0.7 + (i % 3) * 0.35} fill={color} fillOpacity={op * 0.45} />
        ))}
      </svg>
    );
  }

  if (preset.category === 'watercolor' || preset.category === 'airbrush') {
    const isAir = preset.category === 'airbrush';
    const w = clamp(5 + preset.baseSize * 0.14, 5, isAir ? 14 : 13);
    const blur = isAir ? 2.4 + preset.scatter * 2 : 1.2 + clamp(preset.wetMix, 0.2, 1) * 1.4;
    return (
      <svg viewBox="0 0 220 34" width="100%" height={34} aria-hidden="true" style={{ display: 'block' }}>
        <defs>
          <filter id={filterId} x="-15%" y="-40%" width="130%" height="180%">
            <feGaussianBlur stdDeviation={blur} />
          </filter>
        </defs>
        <path d={CENTER_PATH} fill="none" stroke={color} strokeWidth={w * (isAir ? 1 : 1.18)} strokeLinecap="round" strokeOpacity={isAir ? clamp(op + 0.15, 0.3, 0.85) : op * 0.28} filter={`url(#${filterId})`} />
        <path d={CENTER_PATH} fill="none" stroke={color} strokeWidth={w * (isAir ? 0.35 : 0.85)} strokeLinecap="round" strokeOpacity={op * (isAir ? 0.5 : 0.44)} />
        {!isAir && <path d={CENTER_PATH} fill="none" stroke={color} strokeWidth={w * 0.42} strokeLinecap="round" strokeOpacity={op * 0.55} />}
        {isAir && preset.scatter > 0.15 && SAMPLES.filter((_, i) => i % 2 === 0).map((s, i) => (
          <circle key={i} cx={s.x + seeded(i, 3) * 8} cy={s.y + seeded(i, 4) * 7} r={1 + (i % 2) * 0.6} fill={color} fillOpacity={op * 0.65} />
        ))}
      </svg>
    );
  }

  if (preset.category === 'effect') {
    const isStar = preset.id.includes('star');
    return (
      <svg viewBox="0 0 220 34" width="100%" height={34} aria-hidden="true" style={{ display: 'block' }}>
        {SAMPLES.filter((_, i) => i % (preset.spacing > 0.45 ? 3 : 2) === 0).map((s, i) => {
          const px = s.x + seeded(i, 5) * preset.scatter * 8;
          const py = clamp(s.y + seeded(i, 6) * preset.scatter * 7, 4, 30);
          const r = clamp(1.8 + (i % 3) * 1.1 + preset.baseSize * 0.03, 1.8, 5.4);
          return isStar ? (
            <path key={i} d={`M ${px} ${py - r} L ${px + r * 0.32} ${py - r * 0.32} L ${px + r} ${py} L ${px + r * 0.32} ${py + r * 0.32} L ${px} ${py + r} L ${px - r * 0.32} ${py + r * 0.32} L ${px - r} ${py} L ${px - r * 0.32} ${py - r * 0.32} Z`} fill={color} fillOpacity={op} />
          ) : (
            <circle key={i} cx={px} cy={py} r={r * 0.85} fill={color} fillOpacity={op * (preset.id.includes('cloud') ? 0.55 : 0.88)} />
          );
        })}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 34" width="100%" height={34} aria-hidden="true" style={{ display: 'block' }}>
      <path d={buildTaperRibbon(preset)} fill={color} fillOpacity={op} />
      {preset.category === 'ink' && preset.scatter > 0.08 && (
        <path d={CENTER_PATH} fill="none" stroke="#1e1e20" strokeWidth={1.1} strokeDasharray="5 4" strokeOpacity={0.55} />
      )}
    </svg>
  );
};
