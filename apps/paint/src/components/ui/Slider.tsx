import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  orientation?: 'horizontal' | 'vertical';
  onChange: (nextValue: number) => void;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  orientation = 'horizontal',
  onChange,
}) => {
  const isVertical = orientation === 'vertical';
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1e-6, max - min)) * 100));

  if (isVertical) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          padding: '6px 4px',
          borderRadius: DESIGN_TOKENS.radius.pill,
          backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
          userSelect: 'none',
        }}
      >
        <div style={{ position: 'relative', height: '104px', width: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div aria-hidden="true" style={{ position: 'relative', width: '6px', height: '96px', borderRadius: DESIGN_TOKENS.radius.pill, backgroundColor: '#3a3a3e', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${pct}%`, backgroundColor: DESIGN_TOKENS.colors.accent, borderRadius: DESIGN_TOKENS.radius.pill }} />
          </div>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: `calc(${pct}% * 0.84 + 2px)`,
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              backgroundColor: '#ffffff',
              boxShadow: '0 1px 4px rgba(0,0,0,0.5)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="range"
            aria-label={label}
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            style={{
              position: 'absolute',
              width: '96px',
              height: '28px',
              transform: 'rotate(-90deg)',
              opacity: 0,
              cursor: 'pointer',
            }}
          />
        </div>
        <span style={{ fontSize: '10px', fontFamily: DESIGN_TOKENS.typography.fontMono, color: DESIGN_TOKENS.colors.textSecondary }}>
          {value}{unit}
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: '#d4d4d8', fontWeight: 400 }}>
          {label}
        </span>
        <span style={{ fontSize: '11px', fontFamily: DESIGN_TOKENS.typography.fontMono, color: '#9a9aa0', fontWeight: 500 }}>
          {unit ? `${Math.round(value)}${unit}` : `${Math.round(pct)}%`}
        </span>
      </div>
      <div style={{ position: 'relative', height: '18px', display: 'flex', alignItems: 'center' }}>
        <div aria-hidden="true" style={{ position: 'relative', width: '100%', height: '16px', borderRadius: DESIGN_TOKENS.radius.pill, backgroundColor: '#3a3a3d', overflow: 'hidden' }}>
          {pct > 0 && (
            <div style={{ width: `calc(16px + (100% - 16px) * ${pct / 100})`, height: '100%', borderRadius: DESIGN_TOKENS.radius.pill, backgroundColor: '#2b74f8' }} />
          )}
        </div>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: `calc(4px + (100% - 16px) * ${pct / 100})`,
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            pointerEvents: 'none',
          }}
        />
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
        />
      </div>
    </div>
  );
};
