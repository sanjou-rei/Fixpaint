import React, { useState } from 'react';
import { Circle, Droplet, Eraser, Hand, Lasso, PenTool, Pipette, Plus } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { ToolId } from '../../types/paintTypes';

export interface QuickSliderBarProps {
  activeTool: ToolId;
  brushSize: number;
  brushOpacity: number;
  activeColor: string;
  leftHanded?: boolean;
  brushMenuOpen?: boolean;
  onSelectTool: (tool: ToolId) => void;
  onToggleBrushLibrary: () => void;
  onChangeBrushSize: (size: number) => void;
  onChangeBrushOpacity: (opacity: number) => void;
  onActivateEyedropper: () => void;
  onColorDropCommit?: (hex: string) => void;
}

interface VerticalSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  isActive: boolean;
  onChange: (next: number) => void;
  onActivate: () => void;
  onDeactivate: () => void;
}

const CAPSULE_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(28, 28, 32, 0.9)',
  backdropFilter: 'blur(16px)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  boxShadow: '0 8px 26px rgba(0, 0, 0, 0.4)',
};

const VerticalSlider: React.FC<VerticalSliderProps> = ({
  label, value, min, max, isActive, onChange, onActivate, onDeactivate,
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1e-6, max - min)) * 100));
  return (
    <div style={{ position: 'relative', flex: 1, width: '100%', minHeight: '72px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div aria-hidden="true" style={{ position: 'relative', width: '6px', height: '100%', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute', bottom: 0, left: 0, right: 0, height: `${pct}%`,
            backgroundColor: isActive ? '#387aff' : 'rgba(255,255,255,0.48)',
            borderRadius: '9999px', transition: 'background-color 140ms ease',
          }}
        />
      </div>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: `calc(${pct}% - ${(pct / 100) * 16}px)`,
          width: '16px', height: '16px', borderRadius: '50%', backgroundColor: '#ffffff',
          boxShadow: isActive ? '0 0 0 3px rgba(56,122,255,0.45), 0 2px 6px rgba(0,0,0,0.5)' : '0 1px 4px rgba(0,0,0,0.5)',
          transform: isActive ? 'scale(1.12)' : 'scale(1)',
          transition: 'transform 130ms ease-out', pointerEvents: 'none',
        }}
      />
      <input
        type="range" aria-label={label} min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={onActivate} onPointerUp={onDeactivate} onPointerCancel={onDeactivate}
        onFocus={onActivate} onBlur={onDeactivate}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', writingMode: 'vertical-lr', direction: 'rtl', opacity: 0, cursor: 'pointer', margin: 0 }}
      />
    </div>
  );
};

export const QuickSliderBar: React.FC<QuickSliderBarProps> = ({
  activeTool, brushSize, brushOpacity, leftHanded = false, brushMenuOpen = false,
  onSelectTool, onToggleBrushLibrary, onChangeBrushSize, onChangeBrushOpacity, onActivateEyedropper,
}) => {
  const [activeSlider, setActiveSlider] = useState<'size' | 'opacity' | null>(null);
  const [bookmarks, setBookmarks] = useState<{ size?: number; opacity?: number }>({});

  const tools: ReadonlyArray<{ id: ToolId; label: string; icon: React.ReactNode }> = [
    { id: 'brush', label: 'Brush', icon: <PenTool size={16} strokeWidth={1.7} /> },
    { id: 'smudge', label: 'Smudge', icon: <Hand size={16} strokeWidth={1.7} /> },
    { id: 'eraser', label: 'Eraser', icon: <Eraser size={16} strokeWidth={1.7} /> },
    { id: 'lasso', label: 'Lasso Selection', icon: <Lasso size={16} strokeWidth={1.7} /> },
  ];

  const handleBookmark = () => {
    if (activeSlider === 'size') setBookmarks((p) => ({ ...p, size: brushSize }));
    else if (activeSlider === 'opacity') setBookmarks((p) => ({ ...p, opacity: brushOpacity }));
  };

  const isEyedropper = activeTool === 'eyedropper';
  const sizePct = Math.round((brushSize / 300) * 100);
  const sideKey = leftHanded ? 'right' : 'left';
  const dotPreview = Math.max(4, Math.min(26, Math.round((brushSize / 300) * 26)));

  return (
    <>
      <aside
        aria-label="GoPaint Quick Slider Bar"
        style={{
          ...CAPSULE_STYLE,
          position: 'absolute', top: '58px', bottom: '62px', [sideKey]: '12px',
          width: '44px', borderRadius: '9999px', zIndex: 25, padding: '6px 0 12px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {tools.map((tool) => {
            const isSelected = activeTool === tool.id || (tool.id === 'brush' && brushMenuOpen);
            return (
              <button
                key={tool.id} type="button" aria-label={tool.label} aria-pressed={activeTool === tool.id} title={tool.label}
                onClick={() => (tool.id === 'brush' && activeTool === 'brush' ? onToggleBrushLibrary() : onSelectTool(tool.id))}
                style={{
                  width: '32px', height: '32px', borderRadius: '9999px', border: 'none', padding: 0,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  backgroundColor: isSelected ? '#2b6ff7' : 'transparent',
                  color: isSelected ? '#ffffff' : '#b4b4bc', cursor: 'pointer', transition: 'background-color 140ms ease',
                }}
              >
                {tool.icon}
              </button>
            );
          })}
        </div>

        <span style={{ width: '20px', height: '1px', backgroundColor: 'rgba(255,255,255,0.08)', margin: '8px 0 4px' }} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', alignItems: 'center', width: '100%', padding: '2px 0 2px', gap: '8px' }}>
          <Circle size={9} style={{ color: activeSlider === 'size' ? '#60a5fa' : '#71717a', flexShrink: 0 }} />
          <VerticalSlider label="Size" min={1} max={300} value={brushSize} isActive={activeSlider === 'size'} onChange={onChangeBrushSize} onActivate={() => setActiveSlider('size')} onDeactivate={() => setActiveSlider((c) => (c === 'size' ? null : c))} />
          <Droplet size={10} style={{ color: activeSlider === 'opacity' ? '#60a5fa' : '#71717a', flexShrink: 0 }} />
          <VerticalSlider label="Opacity" min={1} max={100} value={brushOpacity} isActive={activeSlider === 'opacity'} onChange={onChangeBrushOpacity} onActivate={() => setActiveSlider('opacity')} onDeactivate={() => setActiveSlider((c) => (c === 'opacity' ? null : c))} />
        </div>

        {activeSlider !== null && (
          <div
            role="status" aria-live="polite" className="gp-anim-pill-in"
            style={{
              ...CAPSULE_STYLE,
              position: 'absolute', [sideKey]: '54px', top: activeSlider === 'size' ? '44%' : '74%', transform: 'translateY(-50%)',
              padding: '8px 12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px',
              whiteSpace: 'nowrap', fontFamily: DESIGN_TOKENS.typography.fontSans,
            }}
          >
            {activeSlider === 'size' && (
              <span aria-hidden="true" style={{ width: '26px', height: '26px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ width: `${dotPreview}px`, height: `${dotPreview}px`, borderRadius: '50%', backgroundColor: '#ffffff' }} />
              </span>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#f2f2f4' }}>
                {activeSlider === 'size' ? `Ukuran  ${sizePct}%` : `Opasitas  ${brushOpacity}%`}
              </span>
              {activeSlider === 'size' && bookmarks.size !== undefined && (
                <span style={{ fontSize: '10px', color: '#8e8e95', fontFamily: DESIGN_TOKENS.typography.fontMono }}>Pin {Math.round((bookmarks.size / 300) * 100)}%</span>
              )}
              {activeSlider === 'opacity' && bookmarks.opacity !== undefined && (
                <span style={{ fontSize: '10px', color: '#8e8e95', fontFamily: DESIGN_TOKENS.typography.fontMono }}>Pin {bookmarks.opacity}%</span>
              )}
            </div>
            <button
              type="button" aria-label={activeSlider === 'size' ? 'Simpan ukuran kuas' : 'Simpan opasitas kuas'}
              onPointerDown={(e) => e.preventDefault()} onClick={handleBookmark}
              style={{ width: '22px', height: '22px', border: 'none', borderRadius: '6px', backgroundColor: 'rgba(255,255,255,0.08)', color: '#e4e4e7', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <Plus size={13} strokeWidth={1.9} />
            </button>
          </div>
        )}
      </aside>

      <button
        type="button" aria-label="Eyedropper Loupe" aria-pressed={isEyedropper} title="Eyedropper Loupe"
        onClick={onActivateEyedropper}
        style={{
          ...CAPSULE_STYLE,
          position: 'absolute', bottom: '16px', [sideKey]: '15px', zIndex: 25,
          width: '38px', height: '38px', borderRadius: '9999px',
          backgroundColor: isEyedropper ? '#2b6ff7' : 'rgba(28, 28, 32, 0.9)',
          color: isEyedropper ? '#ffffff' : '#b8b8be',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0,
        }}
      >
        <Pipette size={16} strokeWidth={1.7} />
      </button>
    </>
  );
};
