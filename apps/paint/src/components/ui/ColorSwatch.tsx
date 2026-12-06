import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface ColorSwatchProps {
  color: string;
  selected?: boolean;
  sizePx?: number;
  shape?: 'circle' | 'square' | 'pill';
  label?: string;
  draggableColorDrop?: boolean;
  onSelect?: (colorHex: string) => void;
  onColorDropCommit?: (colorHex: string) => void;
}

export const ColorSwatch: React.FC<ColorSwatchProps> = ({
  color,
  selected = false,
  sizePx = 36,
  shape = 'circle',
  label,
  draggableColorDrop = false,
  onSelect,
  onColorDropCommit,
}) => {
  const radius =
    shape === 'circle' || shape === 'pill'
      ? DESIGN_TOKENS.radius.pill
      : DESIGN_TOKENS.radius.sm;

  return (
    <button
      type="button"
      aria-label={label ?? `Color ${color}`}
      title={
        draggableColorDrop
          ? `${label ?? color} (Drag to canvas for GoPaint Color Drop)`
          : (label ?? color)
      }
      draggable={draggableColorDrop}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', color);
      }}
      onDragEnd={() => {
        if (onColorDropCommit) {
          onColorDropCommit(color);
        }
      }}
      onClick={() => onSelect && onSelect(color)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        width: shape === 'pill' ? 'auto' : `${sizePx}px`,
        minWidth: `${sizePx}px`,
        height: `${sizePx}px`,
        padding: shape === 'pill' ? '0 12px' : 0,
        borderRadius: radius,
        backgroundColor: color,
        border: selected
          ? `3px solid ${DESIGN_TOKENS.colors.accent}`
          : `2px solid ${DESIGN_TOKENS.colors.borderStrong}`,
        boxShadow: selected
          ? `0 0 0 2px ${DESIGN_TOKENS.colors.appBg}, 0 4px 12px rgba(0,0,0,0.45)`
          : '0 2px 6px rgba(0,0,0,0.35)',
        cursor: draggableColorDrop ? 'grab' : 'pointer',
        transition: 'transform 100ms ease, border-color 120ms ease',
        flexShrink: 0,
      }}
    >
      {shape === 'pill' && label && (
        <span
          style={{
            padding: '1px 6px',
            borderRadius: DESIGN_TOKENS.radius.pill,
            backgroundColor: 'rgba(12, 14, 19, 0.72)',
            color: DESIGN_TOKENS.colors.textPrimary,
            fontSize: DESIGN_TOKENS.typography.xs,
            fontFamily: DESIGN_TOKENS.typography.fontMono,
            fontWeight: 700,
          }}
        >
          {label}
        </span>
      )}
    </button>
  );
};
