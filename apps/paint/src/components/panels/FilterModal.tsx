import React, { useEffect, useState } from 'react';
import { Sliders, Sparkles, X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { getCoreCanvasFilterCss } from '../../services/illustrationFilterService';
import type { FilterKind, FilterParams } from '../../types/threeDAndFilterTypes';
import { Button } from '../ui/Button';
import { Slider } from '../ui/Slider';

export interface FilterModalProps {
  open: boolean;
  initialFilter?: FilterKind;
  onApplyFilter?: (kind: FilterKind, params: FilterParams) => void;
  onClose: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: FilterKind; label: string }> = [
  { id: 'gaussianBlur', label: 'Gaussian Blur' },
  { id: 'directionalBlur', label: 'Motion Blur' },
  { id: 'glow', label: 'Glow' },
  { id: 'dropShadow', label: 'Drop Shadow' },
  { id: 'colorAdjust', label: 'Color Adjust' },
  { id: 'autoOutline', label: 'Auto Outline' },
  { id: 'chromaticAberration', label: 'Chromatic' },
  { id: 'screentone', label: 'Screentone' },
];

const OUTLINE_SWATCHES = ['#111111', '#ffffff', '#2b6ff7', '#ef4444', '#f59e0b', '#10b981'];

export const FilterModal: React.FC<FilterModalProps> = ({
  open,
  initialFilter = 'gaussianBlur',
  onApplyFilter,
  onClose,
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterKind>(initialFilter);
  const [radius, setRadius] = useState(4);
  const [strength, setStrength] = useState(0.8);
  const [angleDeg, setAngleDeg] = useState(45);
  const [dotSpacing, setDotSpacing] = useState(6);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [colorHex, setColorHex] = useState('#111111');

  useEffect(() => {
    setActiveFilter(initialFilter);
  }, [initialFilter, open]);

  if (!open) return null;

  const params: FilterParams = {
    radius,
    strength,
    angleDeg,
    dotSpacing,
    brightness,
    contrast,
    saturation,
    colorHex,
  };

  const cssPreview = getCoreCanvasFilterCss(activeFilter, params);

  return (
    <div
      role="dialog"
      aria-label="Filter Ilustrasi"
      style={{
        position: 'fixed',
        top: '56px',
        right: '56px',
        zIndex: 55,
        width: '320px',
        maxHeight: 'calc(100vh - 80px)',
        overflowY: 'auto',
        backgroundColor: '#242426',
        border: `1px solid ${DESIGN_TOKENS.colors.borderStrong}`,
        borderRadius: DESIGN_TOKENS.radius.lg,
        boxShadow: DESIGN_TOKENS.shadows.popover,
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        color: DESIGN_TOKENS.colors.textPrimary,
        fontFamily: DESIGN_TOKENS.typography.fontSans,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sliders size={16} color={DESIGN_TOKENS.colors.accent} />
          <span style={{ fontSize: '14px', fontWeight: 600 }}>Filter Ilustrasi</span>
        </div>
        <button
          type="button"
          aria-label="Tutup Filter"
          onClick={onClose}
          style={{
            width: '32px',
            height: '32px',
            borderRadius: DESIGN_TOKENS.radius.sm,
            border: 'none',
            backgroundColor: 'transparent',
            color: DESIGN_TOKENS.colors.textSecondary,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {FILTER_OPTIONS.map((item) => {
          const isActive = item.id === activeFilter;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveFilter(item.id)}
              style={{
                padding: '6px 10px',
                borderRadius: DESIGN_TOKENS.radius.pill,
                border: 'none',
                backgroundColor: isActive ? '#2b6ff7' : DESIGN_TOKENS.colors.surfaceInteractive,
                color: isActive ? '#ffffff' : DESIGN_TOKENS.colors.textSecondary,
                fontSize: '12px',
                fontWeight: isActive ? 600 : 500,
                cursor: 'pointer',
                transition: 'background-color 140ms ease, color 140ms ease',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {activeFilter !== 'colorAdjust' && activeFilter !== 'screentone' && (
          <Slider label="Radius" value={radius} min={1} max={24} step={1} unit="px" onChange={setRadius} />
        )}
        {(activeFilter === 'glow' || activeFilter === 'dropShadow') && (
          <Slider label="Kekuatan" value={strength} min={0.1} max={2} step={0.1} onChange={setStrength} />
        )}
        {(activeFilter === 'directionalBlur' || activeFilter === 'dropShadow') && (
          <Slider label="Sudut" value={angleDeg} min={0} max={360} step={5} unit="°" onChange={setAngleDeg} />
        )}
        {activeFilter === 'screentone' && (
          <Slider label="Jarak Titik" value={dotSpacing} min={2} max={16} step={1} unit="px" onChange={setDotSpacing} />
        )}
        {activeFilter === 'colorAdjust' && (
          <>
            <Slider label="Kecerahan" value={brightness} min={-1} max={1} step={0.05} onChange={setBrightness} />
            <Slider label="Kontras" value={contrast} min={-1} max={1} step={0.05} onChange={setContrast} />
            <Slider label="Saturasi" value={saturation} min={-1} max={1} step={0.05} onChange={setSaturation} />
          </>
        )}
        {(activeFilter === 'autoOutline' || activeFilter === 'glow' || activeFilter === 'dropShadow') && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '12px', color: DESIGN_TOKENS.colors.textSecondary }}>Warna Efek</span>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {OUTLINE_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Warna ${hex}`}
                  onClick={() => setColorHex(hex)}
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    backgroundColor: hex,
                    border: colorHex === hex ? '2px solid #2b6ff7' : '1px solid rgba(255,255,255,0.2)',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          padding: '8px 10px',
          borderRadius: DESIGN_TOKENS.radius.sm,
          backgroundColor: '#1b1b1d',
          border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
          fontSize: '11px',
          fontFamily: DESIGN_TOKENS.typography.fontMono,
          color: DESIGN_TOKENS.colors.textSecondary,
          wordBreak: 'break-word',
        }}
      >
        CSS Core: {cssPreview}
      </div>

      <Button
        variant="primary"
        fullWidth
        icon={<Sparkles size={15} />}
        onClick={() => onApplyFilter?.(activeFilter, params)}
      >
        Terapkan Filter
      </Button>
    </div>
  );
};
