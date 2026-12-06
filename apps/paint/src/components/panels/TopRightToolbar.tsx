import React from 'react';
import { Compass, Layers, MoreHorizontal, PenTool, Redo2, SlidersHorizontal, Sparkles, Undo2 } from 'lucide-react';

export interface TopRightToolbarProps {
  activeColor: string;
  layerCount: number;
  activePanel: string | null;
  assistedDrawingOn: boolean;
  stylusDiagOpen: boolean;
  rulersBarOpen: boolean;
  leftHanded?: boolean;
  onToggleAssistedDrawing: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleFilters: () => void;
  onToggleStylusDiag: () => void;
  onToggleRulersBar: () => void;
  onToggleMenu: () => void;
  onToggleLayers: () => void;
  onToggleColor: () => void;
  onColorDropCommit?: (hex: string) => void;
}

const PILL_SHADOW = '0 4px 16px rgba(0,0,0,0.32)';

const ChromeIconBtn: React.FC<{ label: string; active?: boolean; onClick: () => void; children: React.ReactNode }> = ({
  label,
  active = false,
  onClick,
  children,
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-pressed={active}
    onClick={onClick}
    style={{
      position: 'relative',
      width: '30px',
      height: '30px',
      borderRadius: '9999px',
      border: 'none',
      backgroundColor: active ? '#3d3d42' : 'transparent',
      color: active ? '#ffffff' : '#d4d4d8',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      padding: 0,
      flexShrink: 0,
      transition: 'background-color 140ms ease-out, color 140ms ease-out',
    }}
  >
    {children}
  </button>
);

export const TopRightToolbar: React.FC<TopRightToolbarProps> = ({
  activeColor, layerCount, activePanel, assistedDrawingOn, stylusDiagOpen, rulersBarOpen, leftHanded = false,
  onToggleAssistedDrawing, onUndo, onRedo, onToggleFilters, onToggleStylusDiag, onToggleRulersBar, onToggleMenu, onToggleLayers, onToggleColor, onColorDropCommit,
}) => (
  <div
    style={{
      position: 'absolute',
      top: '12px',
      [leftHanded ? 'left' : 'right']: '14px',
      zIndex: 30,
      display: 'flex',
      flexDirection: leftHanded ? 'row-reverse' : 'row',
      alignItems: 'center',
      gap: '8px',
    }}
  >
    <button
      type="button"
      aria-label="Bantuan menggambar (QuickShape)"
      title="Bantuan menggambar (QuickShape)"
      aria-pressed={assistedDrawingOn}
      onClick={onToggleAssistedDrawing}
      style={{
        width: '36px',
        height: '36px',
        borderRadius: '9999px',
        backgroundColor: assistedDrawingOn ? '#2b6ff7' : '#242426',
        color: assistedDrawingOn ? '#ffffff' : '#d4d4d8',
        border: 'none',
        boxShadow: PILL_SHADOW,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        padding: 0,
        transition: 'background-color 140ms ease-out, color 140ms ease-out',
      }}
    >
      <Sparkles size={15} strokeWidth={1.65} />
    </button>

    <nav
      aria-label="Alat Kanvas Kanan Atas"
      style={{
        height: '36px',
        borderRadius: '9999px',
        backgroundColor: '#242426',
        border: 'none',
        boxShadow: PILL_SHADOW,
        padding: '0 6px',
        display: 'flex',
        alignItems: 'center',
        gap: '2px',
      }}
    >
      <ChromeIconBtn label="Undo (2-finger tap)" onClick={onUndo}>
        <Undo2 size={15} strokeWidth={1.65} />
      </ChromeIconBtn>
      <ChromeIconBtn label="Redo (3-finger tap)" onClick={onRedo}>
        <Redo2 size={15} strokeWidth={1.65} />
      </ChromeIconBtn>
      <ChromeIconBtn label="Penyesuaian & Filter" active={activePanel === 'filters'} onClick={onToggleFilters}>
        <SlidersHorizontal size={15} strokeWidth={1.65} />
      </ChromeIconBtn>
      <ChromeIconBtn label="M-Pencil Diagnostic (S04)" active={stylusDiagOpen} onClick={onToggleStylusDiag}>
        <PenTool size={15} strokeWidth={1.65} />
      </ChromeIconBtn>
      <ChromeIconBtn label="Garis panduan & Penggaris" active={rulersBarOpen} onClick={onToggleRulersBar}>
        <Compass size={15} strokeWidth={1.65} />
      </ChromeIconBtn>
      <ChromeIconBtn label="Menu Kanvas & Perincian" active={activePanel === 'menu'} onClick={onToggleMenu}>
        <MoreHorizontal size={15} strokeWidth={1.65} />
      </ChromeIconBtn>
      <ChromeIconBtn label="Layers & Reference (S06)" active={activePanel === 'layers'} onClick={onToggleLayers}>
        <Layers size={15} strokeWidth={1.65} />
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '2px',
            right: '2px',
            fontSize: '8px',
            fontWeight: 600,
            lineHeight: 1,
            color: activePanel === 'layers' ? '#d4d4d8' : '#8e8e93',
            pointerEvents: 'none',
          }}
        >
          {layerCount}
        </span>
      </ChromeIconBtn>
      <button
        type="button"
        aria-label="Color Harmony (S05)"
        title="Color Harmony (S05) — Seret ke kanvas untuk Color Drop"
        aria-pressed={activePanel === 'color'}
        draggable
        onDragStart={(e) => e.dataTransfer.setData('text/plain', activeColor)}
        onDragEnd={() => onColorDropCommit?.(activeColor)}
        onClick={onToggleColor}
        style={{
          width: '22px',
          height: '22px',
          margin: '0 2px 0 4px',
          borderRadius: '9999px',
          backgroundColor: activeColor,
          border: '1.5px solid rgba(255,255,255,0.85)',
          cursor: 'grab',
          padding: 0,
          flexShrink: 0,
        }}
      />
    </nav>
  </div>
);
