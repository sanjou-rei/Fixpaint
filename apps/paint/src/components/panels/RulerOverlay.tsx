import React, { useRef } from 'react';
import { clampNumber } from '../../services/vectorLayerService';
import type { RulerConfig } from '../../types/vectorAndRulerTypes';

export interface RulerOverlayProps {
  width: number;
  height: number;
  config: RulerConfig;
  onChangeConfig: (next: RulerConfig) => void;
}

type DragTarget =
  | { kind: 'axisStart'; pointerId: number }
  | { kind: 'axisEnd'; pointerId: number }
  | { kind: 'vp'; index: number; pointerId: number }
  | null;

const VP_STYLES = [
  { ray: '#2dd4bf', core: '#34d399', gradId: 'vp-halo-emerald' },
  { ray: '#38bdf8', core: '#38bdf8', gradId: 'vp-halo-sky' },
  { ray: '#2dd4bf', core: '#2dd4bf', gradId: 'vp-halo-mint' },
] as const;

const RAY_COUNT = 24;
const RAY_OPACITY = 0.46;

interface HandleProps {
  cx: number;
  cy: number;
  color: string;
  gradId: string;
  label: string;
  onStart: (e: React.PointerEvent<SVGGElement>) => void;
  onMove: (e: React.PointerEvent<SVGGElement>) => void;
  onEnd: (e: React.PointerEvent<SVGGElement>) => void;
}

const DraggableHandle: React.FC<HandleProps> = ({ cx, cy, color, gradId, label, onStart, onMove, onEnd }) => (
  <g
    role="button"
    tabIndex={0}
    aria-label={label}
    style={{ pointerEvents: 'auto', cursor: 'grab' }}
    onPointerDown={onStart}
    onPointerMove={onMove}
    onPointerUp={onEnd}
    onPointerCancel={onEnd}
  >
    <circle cx={cx} cy={cy} r={24} fill="transparent" />
    <circle cx={cx} cy={cy} r={22} fill={`url(#${gradId})`} />
    <circle cx={cx} cy={cy} r={4} fill={color} />
  </g>
);

export const RulerOverlay: React.FC<RulerOverlayProps> = ({ width, height, config, onChangeConfig }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragTarget>(null);

  if (config.mode === 'none') return null;

  const toSvgPoint = (clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg || width <= 0 || height <= 0) return null;
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / width, rect.height / height);
    if (scale <= 0) return null;
    return [
      (clientX - rect.left - (rect.width - width * scale) / 2) / scale,
      (clientY - rect.top - (rect.height - height * scale) / 2) / scale,
    ];
  };

  const startDrag = (target: DragTarget) => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = target;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const pt = toSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (active.kind === 'axisStart') {
      onChangeConfig({ ...config, symmetryAxis: { ...config.symmetryAxis, x1: pt[0], y1: pt[1] } });
    } else if (active.kind === 'axisEnd') {
      onChangeConfig({ ...config, symmetryAxis: { ...config.symmetryAxis, x2: pt[0], y2: pt[1] } });
    } else {
      const nextVps = [...config.vanishingPoints];
      nextVps[active.index] = pt;
      onChangeConfig({ ...config, vanishingPoints: nextVps });
    }
  };

  const endDrag = (e: React.PointerEvent<SVGGElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const cx = width / 2;
  const cy = height / 2;
  const diag = Math.hypot(width, height) * 1.4;

  const renderSymmetry = () => {
    const { x1, y1, x2, y2 } = config.symmetryAxis;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ux = len > 1e-6 ? (x2 - x1) / len : 0;
    const uy = len > 1e-6 ? (y2 - y1) / len : 1;
    return (
      <g>
        <line x1={x1 - ux * diag} y1={y1 - uy * diag} x2={x2 + ux * diag} y2={y2 + uy * diag} stroke="#2dd4bf" strokeWidth={0.75} opacity={RAY_OPACITY} strokeDasharray="6 6" />
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2dd4bf" strokeWidth={0.9} opacity={0.78} />
        <DraggableHandle cx={x1} cy={y1} color="#34d399" gradId="vp-halo-emerald" label="Symmetry axis start handle" onStart={(e) => startDrag({ kind: 'axisStart', pointerId: e.pointerId })(e)} onMove={handlePointerMove} onEnd={endDrag} />
        <DraggableHandle cx={x2} cy={y2} color="#34d399" gradId="vp-halo-emerald" label="Symmetry axis end handle" onStart={(e) => startDrag({ kind: 'axisEnd', pointerId: e.pointerId })(e)} onMove={handlePointerMove} onEnd={endDrag} />
      </g>
    );
  };

  const renderRadial = () => {
    const divisions = clampNumber(Math.round(config.divisions), 2, 16);
    const step = (2 * Math.PI) / divisions;
    return (
      <g>
        {Array.from({ length: divisions }, (_, k) => {
          const theta = k * step;
          return (
            <g key={k}>
              <line x1={cx} y1={cy} x2={cx + Math.cos(theta) * diag} y2={cy + Math.sin(theta) * diag} stroke="#2dd4bf" strokeWidth={0.75} opacity={RAY_OPACITY} strokeDasharray="5 5" />
              {config.mode === 'kaleidoscope' && (
                <line x1={cx} y1={cy} x2={cx + Math.cos(theta + step / 2) * diag} y2={cy + Math.sin(theta + step / 2) * diag} stroke="#38bdf8" strokeWidth={0.75} opacity={RAY_OPACITY} strokeDasharray="3 6" />
              )}
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={22} fill="url(#vp-halo-emerald)" />
        <circle cx={cx} cy={cy} r={4} fill="#34d399" />
      </g>
    );
  };

  const renderPerspective = () => {
    const vpCount = config.mode === 'perspective1' ? 1 : config.mode === 'perspective2' ? 2 : 3;
    const defaults: Array<[number, number]> = [[width * 0.5, height * 0.45], [width * 0.15, height * 0.45], [width * 0.5, height * 0.12]];
    const vps = Array.from({ length: vpCount }, (_, i) => config.vanishingPoints[i] ?? defaults[i]);
    return (
      <g>
        {vpCount >= 2 && (
          <line x1={vps[0][0]} y1={vps[0][1]} x2={vps[1][0]} y2={vps[1][1]} stroke="#2dd4bf" strokeWidth={0.75} opacity={RAY_OPACITY} strokeDasharray="7 5" />
        )}
        {vps.map((vp, idx) => {
          const style = VP_STYLES[idx % VP_STYLES.length];
          return (
            <g key={idx}>
              {Array.from({ length: RAY_COUNT }, (_, r) => {
                const a = (r * 2 * Math.PI) / RAY_COUNT;
                return (
                  <line
                    key={r}
                    x1={vp[0]}
                    y1={vp[1]}
                    x2={vp[0] + Math.cos(a) * diag}
                    y2={vp[1] + Math.sin(a) * diag}
                    stroke={style.ray}
                    strokeWidth={0.75}
                    opacity={RAY_OPACITY}
                  />
                );
              })}
              <DraggableHandle
                cx={vp[0]}
                cy={vp[1]}
                color={style.core}
                gradId={style.gradId}
                label={`Vanishing point ${idx + 1} handle`}
                onStart={(e) => startDrag({ kind: 'vp', index: idx, pointerId: e.pointerId })(e)}
                onMove={handlePointerMove}
                onEnd={endDrag}
              />
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" aria-label="Ruler guide overlay" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
      <defs>
        <radialGradient id="vp-halo-emerald">
          <stop offset="0%" stopColor="rgba(52, 211, 153, 0.52)" />
          <stop offset="55%" stopColor="rgba(52, 211, 153, 0.18)" />
          <stop offset="100%" stopColor="rgba(52, 211, 153, 0)" />
        </radialGradient>
        <radialGradient id="vp-halo-sky">
          <stop offset="0%" stopColor="rgba(56, 189, 248, 0.52)" />
          <stop offset="55%" stopColor="rgba(56, 189, 248, 0.18)" />
          <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
        </radialGradient>
        <radialGradient id="vp-halo-mint">
          <stop offset="0%" stopColor="rgba(45, 212, 191, 0.48)" />
          <stop offset="55%" stopColor="rgba(45, 212, 191, 0.16)" />
          <stop offset="100%" stopColor="rgba(45, 212, 191, 0)" />
        </radialGradient>
      </defs>
      {config.mode === 'symmetry' && renderSymmetry()}
      {(config.mode === 'radial' || config.mode === 'kaleidoscope') && renderRadial()}
      {(config.mode === 'perspective1' || config.mode === 'perspective2' || config.mode === 'perspective3') && renderPerspective()}
    </svg>
  );
};
