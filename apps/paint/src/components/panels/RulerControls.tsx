import React from 'react';
import { Check } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { RulerConfig, RulerMode, VectorEraserMode } from '../../types/vectorAndRulerTypes';
import { Slider } from '../ui/Slider';

export interface RulerControlsProps {
  config: RulerConfig;
  vectorEraserMode: VectorEraserMode;
  onChangeConfig: (next: RulerConfig) => void;
  onChangeEraserMode: (mode: VectorEraserMode) => void;
  onClose?: () => void;
}

type GuideCategory = 'off' | 'perspective' | 'symmetry';

const CATEGORY_TABS: ReadonlyArray<{ id: GuideCategory; label: string }> = [
  { id: 'off', label: 'Kisi / Off' },
  { id: 'perspective', label: 'Perspektif' },
  { id: 'symmetry', label: 'Simetri' },
];

const PERSPECTIVE_MODES: ReadonlyArray<{ id: RulerMode; label: string }> = [
  { id: 'perspective1', label: '1-Point' },
  { id: 'perspective2', label: '2-Point' },
  { id: 'perspective3', label: '3-Point' },
];

const SYMMETRY_MODES: ReadonlyArray<{ id: RulerMode; label: string }> = [
  { id: 'symmetry', label: 'Mirror' },
  { id: 'radial', label: 'Radial' },
  { id: 'kaleidoscope', label: 'Kaleido' },
];

const ERASER_MODES: ReadonlyArray<{ id: VectorEraserMode; label: string }> = [
  { id: 'segment', label: 'Segment' },
  { id: 'intersection', label: 'Intersection' },
  { id: 'wholeStroke', label: 'Whole Stroke' },
];

function getCategory(mode: RulerMode): GuideCategory {
  if (mode === 'perspective1' || mode === 'perspective2' || mode === 'perspective3') return 'perspective';
  if (mode === 'symmetry' || mode === 'radial' || mode === 'kaleidoscope') return 'symmetry';
  return 'off';
}

const subPillStyle = (active: boolean): React.CSSProperties => ({
  height: '26px',
  padding: '0 10px',
  borderRadius: '9999px',
  border: 'none',
  backgroundColor: active ? '#3e3e42' : '#2f2f32',
  color: active ? '#ffffff' : '#b0b0b6',
  fontFamily: DESIGN_TOKENS.typography.fontSans,
  fontSize: '11px',
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'background-color 140ms ease-out, color 140ms ease-out',
});

export const RulerControls: React.FC<RulerControlsProps> = ({
  config,
  vectorEraserMode,
  onChangeConfig,
  onChangeEraserMode,
  onClose,
}) => {
  const category = getCategory(config.mode);
  const showDivisions = config.mode === 'radial' || config.mode === 'kaleidoscope';

  return (
    <section
      aria-label="Garis panduan dan Penggaris"
      style={{
        position: 'absolute',
        bottom: '14px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 32,
        width: 'min(380px, calc(100vw - 36px))',
        backgroundColor: '#242426',
        borderRadius: '14px',
        border: 'none',
        padding: '10px 14px',
        boxShadow: '0 8px 28px rgba(0,0,0,0.38)',
        display: 'flex',
        flexDirection: 'column',
        gap: '9px',
        fontFamily: DESIGN_TOKENS.typography.fontSans,
        color: '#f2f2f4',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '13px', fontWeight: 500, letterSpacing: '0.01em', color: '#f2f2f4' }}>
          Garis panduan
        </span>
        <button
          type="button"
          aria-label="Selesai atur garis panduan"
          onClick={() => onClose?.()}
          style={{
            width: '26px',
            height: '26px',
            border: 'none',
            backgroundColor: 'transparent',
            color: '#e4e4e7',
            padding: 0,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Check size={16} strokeWidth={2} />
        </button>
      </div>

      <div role="group" aria-label="Kategori garis panduan" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (tab.id === 'off') onChangeConfig({ ...config, mode: 'none' });
                else if (tab.id === 'perspective' && category !== 'perspective') onChangeConfig({ ...config, mode: 'perspective1' });
                else if (tab.id === 'symmetry' && category !== 'symmetry') onChangeConfig({ ...config, mode: 'symmetry' });
              }}
              style={{
                height: '28px',
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: active ? '#2b6ff7' : '#2f2f32',
                color: active ? '#ffffff' : '#b8b8be',
                fontFamily: DESIGN_TOKENS.typography.fontSans,
                fontSize: '11px',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'background-color 140ms ease-out, color 140ms ease-out',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {category === 'perspective' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {PERSPECTIVE_MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={config.mode === m.id} onClick={() => onChangeConfig({ ...config, mode: m.id })} style={subPillStyle(config.mode === m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      )}

      {category === 'symmetry' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {SYMMETRY_MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={config.mode === m.id} onClick={() => onChangeConfig({ ...config, mode: m.id })} style={subPillStyle(config.mode === m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          {showDivisions && (
            <Slider label="Divisi Simetri" value={Math.round(config.divisions)} min={2} max={16} step={1} onChange={(divisions) => onChangeConfig({ ...config, divisions })} />
          )}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '11px', color: '#a0a0a6', fontWeight: 500, flexShrink: 0 }}>Warna</span>
        <div
          aria-hidden="true"
          style={{
            position: 'relative',
            flex: 1,
            height: '6px',
            borderRadius: '9999px',
            background: 'linear-gradient(90deg, #ff4d4f 0%, #faad14 18%, #52c41a 35%, #2dd4bf 52%, #38bdf8 68%, #2b6ff7 82%, #a855f7 100%)',
          }}
        >
          <span
            style={{
              position: 'absolute',
              left: '52%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#ffffff',
              boxShadow: '0 1px 3px rgba(0,0,0,0.45)',
            }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '11px', color: '#8e8e93', fontWeight: 500 }}>Vector Eraser</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {ERASER_MODES.map((item) => {
            const active = vectorEraserMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeEraserMode(item.id)}
                style={{
                  height: '22px',
                  padding: '0 8px',
                  borderRadius: '9999px',
                  border: 'none',
                  backgroundColor: active ? '#3e3e42' : 'transparent',
                  color: active ? '#ffffff' : '#9e9ea6',
                  fontFamily: DESIGN_TOKENS.typography.fontSans,
                  fontSize: '11px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'background-color 140ms ease-out, color 140ms ease-out',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
