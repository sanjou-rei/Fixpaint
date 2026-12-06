import React, { useRef, useState } from 'react';
import { ImagePlus, Pipette, X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface SubViewPanelProps {
  open: boolean;
  onClose: () => void;
  onPickColor: (hex: string) => void;
}

const VIEWPORT_PX = 232;

function toHexByte(value: number): string {
  return value.toString(16).padStart(2, '0');
}

function sampleCanvasHex(canvas: HTMLCanvasElement, clientX: number, clientY: number): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(((clientX - rect.left) / rect.width) * canvas.width)));
  const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(((clientY - rect.top) / rect.height) * canvas.height)));
  const pixel = ctx.getImageData(x, y, 1, 1).data;
  if (pixel[3] === 0) return null;
  return `#${toHexByte(pixel[0])}${toHexByte(pixel[1])}${toHexByte(pixel[2])}`;
}

const BARE_HEADER_BTN: React.CSSProperties = {
  width: '24px',
  height: '24px',
  padding: 0,
  border: 'none',
  backgroundColor: 'transparent',
  color: '#d4d4d8',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

export const SubViewPanel: React.FC<SubViewPanelProps> = ({ open, onClose, onPickColor }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startClientX: number; startClientY: number; originX: number; originY: number } | null>(null);

  const [position, setPosition] = useState({ x: 80, y: 76 });
  const [hasImage, setHasImage] = useState(false);
  const [sampledHex, setSampledHex] = useState<string | null>(null);

  if (!open) return null;

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { pointerId: e.pointerId, startClientX: e.clientX, startClientY: e.clientY, originX: position.x, originY: position.y };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const maxX = typeof window !== 'undefined' ? Math.max(0, window.innerWidth - 264) : 1200;
    const maxY = typeof window !== 'undefined' ? Math.max(0, window.innerHeight - 160) : 900;
    setPosition({
      x: Math.max(8, Math.min(maxX, drag.originX + e.clientX - drag.startClientX)),
      y: Math.max(8, Math.min(maxY, drag.originY + e.clientY - drag.startClientY)),
    });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = VIEWPORT_PX;
        canvas.height = VIEWPORT_PX;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.clearRect(0, 0, VIEWPORT_PX, VIEWPORT_PX);
          const scale = Math.min(VIEWPORT_PX / Math.max(1, img.width), VIEWPORT_PX / Math.max(1, img.height));
          const drawW = Math.round(img.width * scale);
          const drawH = Math.round(img.height * scale);
          ctx.drawImage(img, Math.floor((VIEWPORT_PX - drawW) / 2), Math.floor((VIEWPORT_PX - drawH) / 2), drawW, drawH);
          setHasImage(true);
        }
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  const handleCanvasSample = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) return;
    const hex = sampleCanvasHex(canvas, e.clientX, e.clientY);
    if (!hex) return;
    setSampledHex(hex);
    onPickColor(hex);
  };

  return (
    <aside
      role="dialog"
      aria-label="Sub-View Reference Panel"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 45,
        width: '256px',
        boxSizing: 'border-box',
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        padding: '8px 12px 12px',
        borderRadius: '12px',
        backgroundColor: '#2b2b2e',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
        fontFamily: DESIGN_TOKENS.typography.fontSans,
        color: '#f2f2f4',
      }}
    >
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        style={{ display: 'flex', flexDirection: 'column', gap: '6px', cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
      >
        <div aria-hidden="true" style={{ width: '32px', height: '3px', borderRadius: '9999px', backgroundColor: 'rgba(255, 255, 255, 0.24)', margin: '0 auto' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#d4d4d8' }}>Gambar referensi</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Muat gambar referensi" title="Muat / Ganti gambar referensi" onClick={() => fileInputRef.current?.click()} style={BARE_HEADER_BTN}>
              <ImagePlus size={14} strokeWidth={1.75} />
            </button>
            <button type="button" aria-label="Close Sub-View" title="Tutup" onClick={onClose} style={BARE_HEADER_BTN}>
              <X size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      <input ref={fileInputRef} type="file" accept="image/*" aria-label="Load Sub-View reference image" onChange={handleFileChange} style={{ display: 'none' }} />

      <div
        style={{
          position: 'relative',
          width: `${VIEWPORT_PX}px`,
          height: `${VIEWPORT_PX}px`,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          backgroundColor: '#2b2b2e',
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={canvasRef}
          width={VIEWPORT_PX}
          height={VIEWPORT_PX}
          aria-label="Sub-View color sampler canvas"
          onClick={handleCanvasSample}
          style={{ display: hasImage ? 'block' : 'none', width: `${VIEWPORT_PX}px`, height: `${VIEWPORT_PX}px`, cursor: 'crosshair' }}
        />
        {!hasImage && (
          <span style={{ padding: '18px', textAlign: 'center', fontSize: '11px', lineHeight: 1.45, color: '#8e8e93' }}>
            Ketuk ikon foto untuk muat referensi
          </span>
        )}
        {sampledHex && (
          <div
            aria-label={`Sampled color ${sampledHex}`}
            style={{
              position: 'absolute',
              left: '8px',
              bottom: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 7px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(20, 20, 22, 0.84)',
              fontSize: '10px',
              fontFamily: DESIGN_TOKENS.typography.fontMono,
              fontWeight: 600,
              color: '#ffffff',
            }}
          >
            <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: sampledHex }} />
            <Pipette size={10} color="#60a5fa" />
            <span>{sampledHex}</span>
          </div>
        )}
      </div>
    </aside>
  );
};
