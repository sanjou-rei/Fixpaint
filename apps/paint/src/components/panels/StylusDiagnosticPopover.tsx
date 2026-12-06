import React from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { StylusTelemetry } from '../../types/inputAndCanvasTypes';
import { Badge } from '../ui/Badge';
import { Popover } from '../ui/Popover';

export interface StylusDiagnosticPopoverProps {
  open: boolean;
  telemetry: StylusTelemetry;
  pressureCurve: [number, number, number, number];
  onClose: () => void;
}

export const StylusDiagnosticPopover: React.FC<StylusDiagnosticPopoverProps> = ({
  open,
  telemetry,
  pressureCurve,
  onClose,
}) => {
  const pt = telemetry.latestPoint;
  const pressurePct = pt ? Math.round(pt.pressure * 100) : 0;
  const [x1, y1, x2, y2] = pressureCurve;
  const svgPath = `M 8 88 C ${8 + x1 * 184} ${88 - y1 * 76}, ${8 + x2 * 184} ${88 - y2 * 76}, 192 12`;

  const statusVariant =
    telemetry.status === 'pen-active'
      ? 'success'
      : telemetry.status === 'touch-rejected'
        ? 'warning'
        : 'neutral';

  return (
    <Popover
      open={open}
      title="M-Pencil & NearLink Diagnostic (S04)"
      subtitle="Live PointerEvent coalescing, tilt & palm-rejection telemetry"
      anchor="top-right"
      widthPx={320}
      onClose={onClose}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: DESIGN_TOKENS.typography.sm, color: DESIGN_TOKENS.colors.textSecondary }}>
          Stylus Status
        </span>
        <Badge variant={statusVariant} mono>
          {telemetry.status.toUpperCase()}
        </Badge>
      </div>

      <div
        style={{
          padding: '10px 12px',
          borderRadius: DESIGN_TOKENS.radius.md,
          backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
          border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: DESIGN_TOKENS.typography.xs }}>
          <span style={{ color: DESIGN_TOKENS.colors.textSecondary }}>Pressure (0–100%)</span>
          <span style={{ fontFamily: DESIGN_TOKENS.typography.fontMono, color: DESIGN_TOKENS.colors.accent, fontWeight: 700 }}>
            {pressurePct}%
          </span>
        </div>
        <div
          style={{
            height: '8px',
            borderRadius: DESIGN_TOKENS.radius.pill,
            backgroundColor: DESIGN_TOKENS.colors.surfaceInteractive,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pressurePct}%`,
              height: '100%',
              backgroundColor: DESIGN_TOKENS.colors.accent,
              transition: 'width 60ms linear',
            }}
          />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            fontSize: DESIGN_TOKENS.typography.xs,
            fontFamily: DESIGN_TOKENS.typography.fontMono,
          }}
        >
          <div>
            Tilt X/Y: {pt ? `${Math.round(pt.tiltX)}° / ${Math.round(pt.tiltY)}°` : '0° / 0°'}
          </div>
          <div>Coalesced: {telemetry.coalescedCount} pts</div>
          <div>Sample Rate: {Math.round(telemetry.sampleRateHz)} Hz</div>
          <div>Palm Blocked: {telemetry.palmRejectedCount}</div>
        </div>
      </div>

      <div
        style={{
          padding: '10px',
          borderRadius: DESIGN_TOKENS.radius.md,
          backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
          border: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}`,
        }}
      >
        <div
          style={{
            fontSize: DESIGN_TOKENS.typography.xs,
            color: DESIGN_TOKENS.colors.textSecondary,
            marginBottom: '6px',
          }}
        >
          Active Bezier Pressure Curve ({x1}, {y1}, {x2}, {y2})
        </div>
        <svg width="100%" viewBox="0 0 200 100" style={{ display: 'block', background: DESIGN_TOKENS.colors.canvasWell, borderRadius: '8px' }}>
          <line x1="8" y1="88" x2="192" y2="12" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
          <path d={svgPath} fill="none" stroke={DESIGN_TOKENS.colors.accent} strokeWidth="2.5" />
        </svg>
      </div>
    </Popover>
  );
};
