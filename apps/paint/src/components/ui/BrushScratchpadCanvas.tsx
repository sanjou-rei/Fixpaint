import React, { useEffect, useRef, useState } from 'react';
import { PenLine, SquarePen } from 'lucide-react';
import { resolveExpertBrushConfig } from '../../services/brushDynamicsService';
import { generateStampBatch } from '../../services/brushEngineService';
import { hexToRgba01 } from '../../services/strokePipelineService';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import type { StylusPoint, WebGLStampBatchItem } from '../../types/inputAndCanvasTypes';
import { Slider } from './Slider';

export interface BrushScratchpadCanvasProps {
  preset: BrushPreset;
  tipMap: ReadonlyMap<string, AbrBrushTip>;
}

const BARE_BTN: React.CSSProperties = {
  width: '34px', height: '34px', padding: 0, border: 'none', backgroundColor: '#2c2c2f',
  borderRadius: '50%', color: '#d4d4d8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

function buildGoPaintPreviewCurve(w: number, h: number): StylusPoint[] {
  const anchors: ReadonlyArray<[number, number, number]> = [
    [0.14, 0.42, 0.25], [0.34, 0.24, 0.65], [0.54, 0.14, 0.88], [0.46, 0.30, 0.78],
    [0.31, 0.49, 0.85], [0.45, 0.54, 0.82], [0.66, 0.46, 0.90], [0.56, 0.68, 0.72],
    [0.64, 0.79, 0.55], [0.76, 0.75, 0.22],
  ];
  const pts: StylusPoint[] = [];
  for (let s = 0; s < anchors.length - 1; s++) {
    const p0 = anchors[Math.max(0, s - 1)], p1 = anchors[s], p2 = anchors[s + 1], p3 = anchors[Math.min(anchors.length - 1, s + 2)];
    for (let i = 0; i < 14; i++) {
      const t = i / 14, t2 = t * t, t3 = t2 * t;
      const catmull = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push({
        x: catmull(p0[0], p1[0], p2[0], p3[0]) * w,
        y: catmull(p0[1], p1[1], p2[1], p3[1]) * h,
        pressure: Math.max(0.05, Math.min(1, catmull(p0[2], p1[2], p2[2], p3[2]))),
        tiltX: 24, tiltY: -16, timestamp: (s * 14 + i) * 8, pointerType: 'pen',
      });
    }
  }
  return pts;
}

function renderBatchTo2d(ctx: CanvasRenderingContext2D, dabs: ReadonlyArray<WebGLStampBatchItem>, tipMap: ReadonlyMap<string, AbrBrushTip>): void {
  for (const dab of dabs) {
    const r = Math.max(1, dab.size * 0.5);
    const [cr, cg, cb] = dab.colorRgba.map((c) => Math.round(c * 255));
    const grain = dab.grainTextureId ? tipMap.get(dab.grainTextureId) : undefined;
    const gMul = grain && (dab.grainDepth ?? 0) > 0.01
      ? 1 - (dab.grainDepth ?? 0) * (1 - (grain.alphaMask[((Math.abs(Math.floor(dab.y)) % grain.height) * grain.width + (Math.abs(Math.floor(dab.x)) % grain.width))] ?? 255) / 255)
      : 1;
    const alpha = Math.max(0.015, Math.min(1, dab.opacity * gMul));
    ctx.save();
    ctx.translate(dab.x, dab.y);
    ctx.rotate(dab.rotation);
    ctx.scale(1, Math.max(0.12, dab.roundness ?? 1));
    const hard = dab.hardness ?? 0.8;
    if (hard < 0.72 || (dab.wetEdges ?? 0) > 0.1) {
      const g = ctx.createRadialGradient(0, 0, r * hard * 0.4, 0, 0, r);
      const midA = (dab.wetEdges ?? 0) > 0.1 ? Math.min(1, alpha * 0.62) : alpha;
      const edgeA = (dab.wetEdges ?? 0) > 0.1 ? Math.min(1, alpha * (0.7 + (dab.wetEdges ?? 0) * 0.5)) : 0;
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${midA})`);
      g.addColorStop(0.84, `rgba(${cr},${cg},${cb},${edgeA || alpha * 0.35})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`;
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export const BrushScratchpadCanvas: React.FC<BrushScratchpadCanvasProps> = ({ preset, tipMap }) => {
  const [padSettingsOpen, setPadSettingsOpen] = useState(false);
  const [padColor, setPadColor] = useState('#ffffff');
  const [padScale, setPadScale] = useState(100);
  const [userStrokes, setUserStrokes] = useState<StylusPoint[][]>([]);
  const activeStrokeRef = useRef<StylusPoint[] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(480, Math.round(rect.width || 880));
    const h = Math.max(360, Math.round(rect.height || 680));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.clearRect(0, 0, w, h);

    const exp = resolveExpertBrushConfig(preset);
    const previewPreset: BrushPreset = {
      ...preset,
      baseSize: Math.max(2, Math.min(72, preset.baseSize * (padScale / 100))),
      stroke: exp.stroke, shape: exp.shape, grain: exp.grain, rendering: exp.rendering,
      wetMixParams: exp.wetMixParams, colorDynamics: exp.colorDynamics, mPencil: exp.mPencil,
      dualBrush: exp.dualBrush, general: exp.general,
    };
    const rgba = hexToRgba01(padColor);
    const strokesToDraw = userStrokes.length > 0 ? userStrokes : [buildGoPaintPreviewCurve(w, h)];
    for (const pts of strokesToDraw) {
      renderBatchTo2d(ctx, generateStampBatch(pts, previewPreset, rgba, tipMap), tipMap);
    }
  }, [preset, padColor, padScale, userStrokes, tipMap]);

  const handlePadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt: StylusPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top, pressure: e.pressure > 0 ? e.pressure : 0.72, tiltX: e.tiltX || 20, tiltY: e.tiltY || -12, timestamp: e.timeStamp, pointerType: 'pen' };
    activeStrokeRef.current = [pt];
    setUserStrokes((prev) => [...prev, [pt]]);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt: StylusPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top, pressure: e.pressure > 0 ? e.pressure : 0.72, tiltX: e.tiltX || 20, tiltY: e.tiltY || -12, timestamp: e.timeStamp, pointerType: 'pen' };
    activeStrokeRef.current = [...activeStrokeRef.current, pt];
    const snapshot = activeStrokeRef.current;
    setUserStrokes((prev) => [...prev.slice(0, -1), snapshot]);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activeStrokeRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <section aria-label="Pratinjau goresan interaktif" style={{ backgroundColor: '#1d1d1f', borderRadius: '16px', position: 'relative', overflow: 'hidden' }}>
      <canvas ref={canvasRef} aria-label="Kanvas uji goresan kuas" onPointerDown={handlePadDown} onPointerMove={handlePadMove} onPointerUp={handlePadUp} onPointerCancel={handlePadUp} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair' }} />
      <div style={{ position: 'absolute', top: '14px', right: '14px', zIndex: 3, display: 'flex', gap: '8px' }}>
        <button type="button" aria-label="Bersihkan pratinjau" title="Reset kanvas uji" onClick={() => setUserStrokes([])} style={BARE_BTN}>
          <SquarePen size={16} strokeWidth={1.75} />
        </button>
        <button type="button" aria-label="Pengaturan warna dan ukuran pratinjau" title="Warna & ukuran uji" onClick={() => setPadSettingsOpen((o) => !o)} style={BARE_BTN}>
          <PenLine size={16} strokeWidth={1.75} />
        </button>
      </div>
      {padSettingsOpen && (
        <div style={{ position: 'absolute', top: '54px', right: '14px', zIndex: 4, width: '210px', padding: '12px', borderRadius: '12px', backgroundColor: '#262629', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Slider label="Skala uji" min={25} max={250} step={5} unit="%" value={padScale} onChange={setPadScale} />
          <div style={{ display: 'flex', gap: '6px', justifyContent: 'space-between' }}>
            {['#ffffff', '#60a5fa', '#f43f5e', '#f59e0b', '#34d399'].map((hex) => (
              <button key={hex} type="button" aria-label={`Warna uji ${hex}`} onClick={() => setPadColor(hex)} style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: hex, border: padColor === hex ? '2px solid #2b6ff7' : '1px solid rgba(255,255,255,0.2)', cursor: 'pointer' }} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
