import React, { useState, useRef, useEffect, useCallback } from 'react';

export interface CurveEditorProps {
  initialP1?: [number, number];
  initialP2?: [number, number];
  onChange?: (p1: [number, number], p2: [number, number]) => void;
}

const PRESETS: Record<string, [[number, number], [number, number]]> = {
  Linear: [[0.0, 0.0], [1.0, 1.0]],
  'Ease In': [[0.42, 0.0], [1.0, 1.0]],
  'Ease Out': [[0.0, 0.0], [0.58, 1.0]],
  'Ease In Out': [[0.42, 0.0], [0.58, 1.0]],
  'Overshoot / Spring': [[0.175, 0.885], [0.32, 1.275]],
};

export const CurveEditor: React.FC<CurveEditorProps> = ({
  initialP1 = [0.42, 0.0],
  initialP2 = [0.58, 1.0],
  onChange,
}) => {
  const [p1, setP1] = useState<[number, number]>(initialP1);
  const [p2, setP2] = useState<[number, number]>(initialP2);
  const [activeHandle, setActiveHandle] = useState<'p1' | 'p2' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const width = 240;
  const height = 180;
  const padding = 30;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;

  const toCanvasCoords = useCallback(
    (x: number, y: number): [number, number] => {
      const cx = padding + x * plotWidth;
      const cy = height - padding - y * plotHeight;
      return [cx, cy];
    },
    [plotWidth, plotHeight]
  );

  const toNormalizedCoords = useCallback(
    (cx: number, cy: number): [number, number] => {
      const x = Math.max(0, Math.min(1, (cx - padding) / plotWidth));
      const y = (height - padding - cy) / plotHeight;
      return [x, y];
    },
    [plotWidth, plotHeight]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    // Background grid
    ctx.strokeStyle = '#22272e';
    ctx.lineWidth = 1;
    ctx.strokeRect(padding, padding, plotWidth, plotHeight);

    // Diagonal reference
    ctx.strokeStyle = '#30363d';
    ctx.beginPath();
    ctx.moveTo(padding, height - padding);
    ctx.lineTo(padding + plotWidth, padding);
    ctx.stroke();

    const [c1x, c1y] = toCanvasCoords(p1[0], p1[1]);
    const [c2x, c2y] = toCanvasCoords(p2[0], p2[1]);
    const [p0x, p0y] = toCanvasCoords(0, 0);
    const [p3x, p3y] = toCanvasCoords(1, 1);

    // Handle guide lines
    ctx.strokeStyle = '#58a6ff88';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(c1x, c1y);
    ctx.stroke();

    ctx.strokeStyle = '#f778ba88';
    ctx.beginPath();
    ctx.moveTo(p3x, p3y);
    ctx.lineTo(c2x, c2y);
    ctx.stroke();

    // Actual Bézier curve
    ctx.strokeStyle = '#58a6ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p3x, p3y);
    ctx.stroke();

    // Handle 1 (P1)
    ctx.fillStyle = '#58a6ff';
    ctx.beginPath();
    ctx.arc(c1x, c1y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Handle 2 (P2)
    ctx.fillStyle = '#f778ba';
    ctx.beginPath();
    ctx.arc(c2x, c2y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [p1, p2, toCanvasCoords]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const [c1x, c1y] = toCanvasCoords(p1[0], p1[1]);
    const [c2x, c2y] = toCanvasCoords(p2[0], p2[1]);

    const dist1 = Math.hypot(mx - c1x, my - c1y);
    const dist2 = Math.hypot(mx - c2x, my - c2y);

    if (dist1 < 15) {
      setActiveHandle('p1');
    } else if (dist2 < 15) {
      setActiveHandle('p2');
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeHandle) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const [nx, ny] = toNormalizedCoords(mx, my);

    if (activeHandle === 'p1') {
      const nextP1: [number, number] = [Math.round(nx * 100) / 100, Math.round(ny * 100) / 100];
      setP1(nextP1);
      onChange?.(nextP1, p2);
    } else {
      const nextP2: [number, number] = [Math.round(nx * 100) / 100, Math.round(ny * 100) / 100];
      setP2(nextP2);
      onChange?.(p1, nextP2);
    }
  };

  const handleMouseUp = () => {
    setActiveHandle(null);
  };

  const applyPreset = (presetName: string) => {
    const preset = PRESETS[presetName];
    if (preset) {
      setP1(preset[0]);
      setP2(preset[1]);
      onChange?.(preset[0], preset[1]);
    }
  };

  return (
    <div style={{ background: '#161b22', padding: 12, borderRadius: 8, color: '#c9d1d9' }}>
      <div style={{ fontSize: 12, fontWeight: 'bold', marginBottom: 8, color: '#8b949e' }}>
        BÉZIER EASING GRAPH
      </div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ cursor: activeHandle ? 'grabbing' : 'default', display: 'block', margin: '0 auto' }}
      />
      <div style={{ marginTop: 8, fontSize: 11, display: 'flex', justifyContent: 'space-between' }}>
        <span>P1: ({p1[0]}, {p1[1]})</span>
        <span>P2: ({p2[0]}, {p2[1]})</span>
      </div>
      <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {Object.keys(PRESETS).map((name) => (
          <button
            key={name}
            onClick={() => applyPreset(name)}
            style={{
              fontSize: 10,
              padding: '2px 6px',
              background: '#21262d',
              border: '1px solid #30363d',
              borderRadius: 4,
              color: '#c9d1d9',
              cursor: 'pointer',
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
};
