/**
 * Normalized stylus or pointer sample emitted by pointerInputService
 * and consumed by stabilizer, QuickShape, brush engine, and telemetry.
 */
export interface StylusPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  timestamp: number;
  pointerType?: 'pen' | 'touch' | 'mouse';
}

/**
 * High-level GoPaint multi-touch gesture actions emitted by touchGestureService.
 */
export type GestureAction =
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'toggleFullscreen' }
  | { type: 'eyedropper'; x: number; y: number }
  | { type: 'transform'; matrix: number[] };

/**
 * Single brush dab or smudge stamp submitted to WebGLCanvasEngine.drawStampBatch().
 */
export interface WebGLStampBatchItem {
  x: number;
  y: number;
  size: number;
  opacity: number;
  rotation: number;
  colorRgba: [number, number, number, number];
  tipTextureId?: string;
  smudgeMix?: number;
  /** Elliptical dab aspect ratio in [0.1, 1] (1 = circle). */
  roundness?: number;
  /** Procedural radial edge hardness in [0, 1]. */
  hardness?: number;
  /** Optional grain texture ID from BUILTIN_GRAIN_TEXTURES. */
  grainTextureId?: string;
  /** Grain pattern UV scale (> 0). */
  grainScale?: number;
  /** Grain modulation depth in [0, 1]. */
  grainDepth?: number;
  /** True = stamp-local grain (Bergerak), false = continuous canvas grain (Utuh). */
  grainMoving?: boolean;
  /** Optional secondary Dual-Brush tip texture ID. */
  dualTextureId?: string;
  /** Dual-brush blend mode: 0=multiply, 1=subtract, 2=screen, 3=lighten. */
  dualMode?: 0 | 1 | 2 | 3;
  /** Dual-brush UV scale relative to primary stamp. */
  dualScale?: number;
  /** Watercolor perimeter pooling intensity in [0, 1]. */
  wetEdges?: number;
  /** Edge darkening intensity in [0, 1]. */
  burntEdges?: number;
}

/**
 * Live M-Pencil / NearLink diagnostic snapshot rendered by StylusDiagnosticPopover.
 */
export interface StylusTelemetry {
  latestPoint: StylusPoint | null;
  coalescedCount: number;
  sampleRateHz: number;
  palmRejectedCount: number;
  status: 'waiting' | 'pen-active' | 'touch-rejected';
}
