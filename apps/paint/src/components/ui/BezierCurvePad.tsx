import React, { useRef, useState } from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface BezierCurvePadProps {
  value: [number, number, number, number];
  onChange: (next: [number, number, number, number]) => void;
}

const WIDTH = 240;
const HEIGHT = 156;
const PAD = 20;
const PLOT_W = WIDTH - PAD * 2;
const PLOT_H = HEIGHT - PAD * 2;

const CURVE_PRESETS: ReadonlyArray<{ label: string; curve: [number, number, number, number] }> = [
  { label: 'Linear', curve: [0.25, 0.25, 0.75, 0.75] },
  { label: 'Soft', curve: [0.15, 0.45, 0.45, 0.95] },
  { label: 'Hard', curve: [0.55, 0.05, 0.85, 0.55] },
  { label: 'S-Curve', curve: [0.42, 0.02, 0.58, 0.98] },
];

function clamp01(v: number): number {
  return Math.round((v < 0 ? 0 : v > 1 ? 1 : v) * 100) / 100;
}

export const BezierCurvePad: React.FC<BezierCurvePadProps> = ({ value, onChange }) => {
  const [x1, y1, x2, y2] = value;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeHandle, setActiveHandle] = useState<'p1' | 'p2' | null>(null);
  const [focusedHandle, setFocusedHandle] = useState<'p1' | 'p2' | null>(null);

  const toSvg = (nx: number, ny: number): [number, number] => [
    PAD + nx * PLOT_W,
    HEIGHT - PAD - ny * PLOT_H,
  ];

  const updateFromClient = (handle: 'p1' | 'p2', clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * WIDTH;
    const svgY = ((clientY - rect.top) / rect.height) * HEIGHT;
    const nx = clamp01((svgX - PAD) / PLOT_W);
    const ny = clamp01((HEIGHT - PAD - svgY) / PLOT_H);
    if (handle === 'p1') {
      onChange([nx, ny, x2, y2]);
    } else {
      onChange([x1, y1, nx, ny]);
    }
  };

  const handleKeyAdjust = (handle: 'p1' | 'p2', e: React.KeyboardEvent<SVGCircleElement>) => {
    const step = e.shiftKey ? 0.1 : 0.04;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = step;
    else if (e.key === 'ArrowDown') dy = -step;
    else return;

    e.preventDefault();
    if (handle === 'p1') {
      onChange([clamp01(x1 + dx), clamp01(y1 + dy), x2, y2]);
    } else {
      onChange([x1, y1, clamp01(x2 + dx), clamp01(y2 + dy)]);
    }
  };

  const [p0x, p0y] = toSvg(0, 0);
  const [c1x, c1y] = toSvg(x1, y1);
  const [c2x, c2y] = toSvg(x2, y2);
  const [p3x, p3y] = toSvg(1, 1);

  const startDrag = (handle: 'p1' | 'p2', e: React.PointerEvent<SVGCircleElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveHandle(handle);
    updateFromClient(handle, e.clientX, e.clientY);
  };

  const moveDrag = (handle: 'p1' | 'p2', e: React.PointerEvent<SVGCircleElement>) => {
    if (activeHandle !== handle) return;
    updateFromClient(handle, e.clientX, e.clientY);
  };

  const endDrag = (handle: 'p1' | 'p2', e: React.PointerEvent<SVGCircleElement>) => {
    if (activeHandle !== handle) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setActiveHandle(null);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '10px',
        borderRadius: DESIGN_TOKENS.radius.md,
        backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
        border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: DESIGN_TOKENS.typography.sm, fontWeight: 600, color: DESIGN_TOKENS.colors.textSecondary }}>
          Pressure Curve
        </span>
        <span style={{ fontSize: DESIGN_TOKENS.typography.xs, fontFamily: DESIGN_TOKENS.typography.fontMono, color: DESIGN_TOKENS.colors.accent }}>
          ({x1.toFixed(2)}, {y1.toFixed(2)}) · ({x2.toFixed(2)}, {y2.toFixed(2)})
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Cubic Bezier pressure curve editor"
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: DESIGN_TOKENS.radius.sm,
          backgroundColor: DESIGN_TOKENS.colors.canvasWell,
          border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        {[0.25, 0.5, 0.75].map((t) => {
          const gx = PAD + t * PLOT_W;
          const gy = PAD + t * PLOT_H;
          return (
            <g key={t}>
              <line x1={gx} y1={PAD} x2={gx} y2={HEIGHT - PAD} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <line x1={PAD} y1={gy} x2={WIDTH - PAD} y2={gy} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            </g>
          );
        })}
        <rect x={PAD} y={PAD} width={PLOT_W} height={PLOT_H} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1={p0x} y1={p0y} x2={p3x} y2={p3y} stroke="rgba(255,255,255,0.16)" strokeDasharray="4 4" strokeWidth="1.25" />

        <line x1={p0x} y1={p0y} x2={c1x} y2={c1y} stroke={DESIGN_TOKENS.colors.accent} strokeOpacity="0.6" strokeWidth="1.5" />
        <line x1={p3x} y1={p3y} x2={c2x} y2={c2y} stroke={DESIGN_TOKENS.colors.amber} strokeOpacity="0.6" strokeWidth="1.5" />

        <path
          d={`M ${p0x} ${p0y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p3x} ${p3y}`}
          fill="none"
          stroke={DESIGN_TOKENS.colors.accent}
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <circle
          cx={c1x}
          cy={c1y}
          r={14}
          fill="transparent"
          tabIndex={0}
          role="slider"
          aria-label="Pressure curve handle 1"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(y1 * 100)}
          onFocus={() => setFocusedHandle('p1')}
          onBlur={() => setFocusedHandle((h) => (h === 'p1' ? null : h))}
          onKeyDown={(e) => handleKeyAdjust('p1', e)}
          onPointerDown={(e) => startDrag('p1', e)}
          onPointerMove={(e) => moveDrag('p1', e)}
          onPointerUp={(e) => endDrag('p1', e)}
          style={{ cursor: activeHandle === 'p1' ? 'grabbing' : 'grab', outline: 'none' }}
        />
        <circle
          cx={c1x}
          cy={c1y}
          r={6}
          fill={DESIGN_TOKENS.colors.accent}
          stroke={focusedHandle === 'p1' ? DESIGN_TOKENS.colors.textPrimary : '#ffffff'}
          strokeWidth={focusedHandle === 'p1' ? 3 : 2}
          pointerEvents="none"
        />

        <circle
          cx={c2x}
          cy={c2y}
          r={14}
          fill="transparent"
          tabIndex={0}
          role="slider"
          aria-label="Pressure curve handle 2"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(y2 * 100)}
          onFocus={() => setFocusedHandle('p2')}
          onBlur={() => setFocusedHandle((h) => (h === 'p2' ? null : h))}
          onKeyDown={(e) => handleKeyAdjust('p2', e)}
          onPointerDown={(e) => startDrag('p2', e)}
          onPointerMove={(e) => moveDrag('p2', e)}
          onPointerUp={(e) => endDrag('p2', e)}
          style={{ cursor: activeHandle === 'p2' ? 'grabbing' : 'grab', outline: 'none' }}
        />
        <circle
          cx={c2x}
          cy={c2y}
          r={6}
          fill={DESIGN_TOKENS.colors.amber}
          stroke={focusedHandle === 'p2' ? DESIGN_TOKENS.colors.textPrimary : '#ffffff'}
          strokeWidth={focusedHandle === 'p2' ? 3 : 2}
          pointerEvents="none"
        />
      </svg>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {CURVE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            aria-label={`Apply ${preset.label} pressure curve`}
            onClick={() => onChange([...preset.curve])}
            style={{
              minHeight: '32px',
              padding: '0 10px',
              borderRadius: DESIGN_TOKENS.radius.sm,
              backgroundColor: DESIGN_TOKENS.colors.surfaceInteractive,
              border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
              color: DESIGN_TOKENS.colors.textSecondary,
              fontFamily: DESIGN_TOKENS.typography.fontSans,
              fontSize: DESIGN_TOKENS.typography.xs,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'transform 150ms cubic-bezier(0.23,1,0.32,1)',
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};
