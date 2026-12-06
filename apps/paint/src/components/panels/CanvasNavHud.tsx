import React from 'react';
import { FlipHorizontal, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { CanvasViewTransform } from '../../services/canvasTransformService';

export interface CanvasNavHudProps {
  transform: CanvasViewTransform;
  onChangeTransform: (next: CanvasViewTransform) => void;
  onReset: () => void;
}

const HUD_BTN: React.CSSProperties = {
  width: '26px',
  height: '26px',
  borderRadius: '9999px',
  border: 'none',
  backgroundColor: 'transparent',
  color: '#d4d4d8',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  padding: 0,
};

export const CanvasNavHud: React.FC<CanvasNavHudProps> = ({
  transform,
  onChangeTransform,
  onReset,
}) => {
  const isDirty =
    Math.abs(transform.zoom - 1) > 0.01 ||
    Math.abs(transform.panX) > 2 ||
    Math.abs(transform.panY) > 2 ||
    Math.abs(transform.rotationDeg) > 0.5 ||
    transform.flipH;

  return (
    <div
      role="toolbar"
      aria-label="Navigasi Kanvas"
      style={{
        position: 'absolute',
        left: '50%',
        bottom: '14px',
        transform: 'translateX(-50%)',
        height: '34px',
        padding: '0 8px',
        borderRadius: '9999px',
        backgroundColor: 'rgba(28, 28, 32, 0.88)',
        backdropFilter: 'blur(14px)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.36)',
        display: 'flex',
        alignItems: 'center',
        gap: '2px',
        zIndex: 28,
        fontFamily: DESIGN_TOKENS.typography.fontMono,
        fontSize: '11px',
        color: '#e4e4e7',
        userSelect: 'none',
      }}
    >
      <button
        type="button"
        aria-label="Perkecil Kanvas"
        title="Perkecil"
        style={HUD_BTN}
        onClick={() => onChangeTransform({ ...transform, zoom: Math.max(0.25, transform.zoom * 0.85) })}
      >
        <Minus size={13} />
      </button>
      <button
        type="button"
        aria-label="Zum Kanvas"
        title="Reset Zum 100%"
        onClick={() => onChangeTransform({ ...transform, zoom: 1, panX: 0, panY: 0 })}
        style={{
          minWidth: '42px',
          height: '24px',
          borderRadius: '9999px',
          border: 'none',
          backgroundColor: 'transparent',
          color: '#f4f4f6',
          fontFamily: DESIGN_TOKENS.typography.fontMono,
          fontSize: '11px',
          fontWeight: 600,
          cursor: 'pointer',
          padding: '0 4px',
        }}
      >
        {Math.round(transform.zoom * 100)}%
      </button>
      <button
        type="button"
        aria-label="Perbesar Kanvas"
        title="Perbesar"
        style={HUD_BTN}
        onClick={() => onChangeTransform({ ...transform, zoom: Math.min(8, transform.zoom * 1.18) })}
      >
        <Plus size={13} />
      </button>

      <span style={{ width: '1px', height: '14px', backgroundColor: 'rgba(255,255,255,0.12)', margin: '0 3px' }} />

      <button
        type="button"
        aria-label="Putar Kiri"
        title="Putar -15°"
        style={HUD_BTN}
        onClick={() => onChangeTransform({ ...transform, rotationDeg: transform.rotationDeg - 15 })}
      >
        <RotateCcw size={13} />
      </button>
      <span style={{ minWidth: '34px', textAlign: 'center', fontSize: '10.5px', color: '#a1a1aa' }}>
        {Math.round(transform.rotationDeg)}°
      </span>
      <button
        type="button"
        aria-label="Putar Kanan"
        title="Putar +15°"
        style={HUD_BTN}
        onClick={() => onChangeTransform({ ...transform, rotationDeg: transform.rotationDeg + 15 })}
      >
        <RotateCw size={13} />
      </button>

      <span style={{ width: '1px', height: '14px', backgroundColor: 'rgba(255,255,255,0.12)', margin: '0 3px' }} />

      <button
        type="button"
        aria-label="Balik Horizontal Kanvas"
        aria-pressed={transform.flipH}
        title="Cermin Horizontal (Flip H)"
        onClick={() => onChangeTransform({ ...transform, flipH: !transform.flipH })}
        style={{
          ...HUD_BTN,
          backgroundColor: transform.flipH ? '#2b6ff7' : 'transparent',
          color: transform.flipH ? '#ffffff' : '#d4d4d8',
        }}
      >
        <FlipHorizontal size={13} />
      </button>

      {isDirty && (
        <button
          type="button"
          aria-label="Reset Tampilan Kanvas"
          onClick={onReset}
          style={{
            height: '22px',
            marginLeft: '3px',
            padding: '0 8px',
            borderRadius: '9999px',
            border: 'none',
            backgroundColor: '#2b6ff7',
            color: '#ffffff',
            fontFamily: DESIGN_TOKENS.typography.fontSans,
            fontSize: '10.5px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Pas
        </button>
      )}
    </div>
  );
};
