import { Mat3 } from '@studio/core';
import { BUILTIN_BRUSH_TIPS, BUILTIN_GRAIN_TEXTURES } from '../data/brushTipAssets';
import type { AbrBrushTip, BrushPreset, QuickShapeResult } from '../types/brushEngineTypes';
import type { GestureAction, StylusPoint, StylusTelemetry } from '../types/inputAndCanvasTypes';
import type { ToolId } from '../types/paintTypes';
import type { RulerConfig } from '../types/vectorAndRulerTypes';
import { parseAbrFile } from './abrParserService';
import { generateStampBatch, resolveBrushPreset } from './brushEngineService';
import { compositeBakedRgbaToSnapshot } from './mesh3dRasterizerService';
import { PointerInputTracker, type PointerEventLike } from './pointerInputService';
import { detectQuickShape, QUICKSHAPE_HOLD_MS, resampleQuickShape } from './quickShapeService';
import { applyRulerToStrokePoints } from './rulerSnapService';
import { StrokeStabilizer } from './strokeStabilizerService';
import { TouchGestureTracker } from './touchGestureService';
import { WebGLCanvasEngine } from './webglCanvasService';
import { hexToRgba01, rgba01ToHex } from './canvasTransformService';

export { hexToRgba01, rgba01ToHex };

export interface PipelineCallbacks {
  onUndo?: () => void;
  onRedo?: () => void;
  onToggleFullscreen?: () => void;
  onEyedropperSample?: (hex: string) => void;
  onQuickShapeDetected?: (shape: QuickShapeResult) => void;
  onTelemetryChange?: (telemetry: StylusTelemetry) => void;
  onCanvasMutated?: (snapshot: Uint8Array) => void;
}

export class StrokePipelineController {
  private pointer = new PointerInputTracker();
  private gestures = new TouchGestureTracker();
  private stabilizer: StrokeStabilizer;
  private engine: WebGLCanvasEngine | null = null;
  private tips = new Map<string, AbrBrushTip>();
  private undoStack: Uint8Array[] = [];
  private redoStack: Uint8Array[] = [];
  private activeStrokeRaw: StylusPoint[] = [];
  private lastDrawnPoint: StylusPoint | null = null;
  private rulerConfig: RulerConfig | null = null;
  private canvasDims: [number, number] = [2048, 1840];
  private preStrokeSnapshot: Uint8Array | null = null;
  private lastMoveTimestamp = 0;
  private alphaLock = false;
  private callbacks: PipelineCallbacks;

  constructor(initialPresetId = 'round-pen', callbacks: PipelineCallbacks = {}) {
    const preset = resolveBrushPreset(initialPresetId);
    this.stabilizer = new StrokeStabilizer(preset.stabilizer);
    this.pointer.setPressureCurve(preset.pressureCurve);
    this.callbacks = callbacks;
    for (const tip of [...BUILTIN_BRUSH_TIPS, ...BUILTIN_GRAIN_TEXTURES]) {
      this.tips.set(tip.id, tip);
    }
  }

  attachEngine(engine: WebGLCanvasEngine): void {
    this.engine = engine;
    for (const tip of this.tips.values()) {
      engine.uploadBrushTip(tip);
    }
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
  }

  setCallbacks(callbacks: PipelineCallbacks): void { this.callbacks = callbacks; }

  setRulerConfig(config: RulerConfig | null, width: number, height: number): void {
    this.rulerConfig = config;
    this.canvasDims = [Math.max(1, width), Math.max(1, height)];
  }

  getViewportMatrix(): Mat3 { return this.gestures.getViewportMatrix(); }

  importAbrBuffer(buffer: ArrayBuffer | Uint8Array): AbrBrushTip[] {
    const parsed = parseAbrFile(buffer);
    for (const tip of parsed) { this.tips.set(tip.id, tip); this.engine?.uploadBrushTip(tip); }
    return parsed;
  }

  getTipMap(): ReadonlyMap<string, AbrBrushTip> { return this.tips; }

  setAlphaLock(locked: boolean): void { this.alphaLock = locked; }
  captureCurrentSnapshot(): Uint8Array | null { return this.engine?.isReady() ? this.engine.captureSnapshot() : null; }
  loadLayerSnapshot(snapshot: Uint8Array): void {
    if (!this.engine?.isReady()) return;
    this.undoStack = []; this.redoStack = [];
    this.engine.restoreSnapshot(snapshot);
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
  }
  private commitSnap(next?: Uint8Array | null): void {
    const snap = next ?? this.captureCurrentSnapshot();
    if (snap) this.callbacks.onCanvasMutated?.(snap);
  }
  stampBakedOverlay(rgba: Uint8ClampedArray, srcW: number, srcH: number): void {
    const snap = this.engine?.captureSnapshot();
    if (!this.engine || !snap) return;
    this.pushUndo(snap);
    this.engine.restoreSnapshot(compositeBakedRgbaToSnapshot(snap, this.canvasDims[0], this.canvasDims[1], rgba, srcW, srcH));
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
    this.commitSnap();
  }
  fillColorDrop(hex: string): void {
    if (!this.engine?.isReady()) return;
    const snap = this.engine.captureSnapshot();
    if (snap) this.pushUndo(snap);
    this.engine.fillCanvas(hexToRgba01(hex));
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
    this.commitSnap();
  }
  undo(): boolean {
    if (!this.engine?.isReady() || this.undoStack.length === 0) return false;
    const current = this.engine.captureSnapshot();
    const prev = this.undoStack.pop()!;
    if (current) this.redoStack.push(current);
    this.engine.restoreSnapshot(prev);
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
    this.commitSnap();
    return true;
  }
  redo(): boolean {
    if (!this.engine?.isReady() || this.redoStack.length === 0) return false;
    const current = this.engine.captureSnapshot();
    const next = this.redoStack.pop()!;
    if (current) this.undoStack.push(current);
    this.engine.restoreSnapshot(next);
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
    this.commitSnap();
    return true;
  }

  handlePointerDown(event: PointerEventLike, tool: ToolId, preset: BrushPreset, colorHex: string): void {
    const res = this.pointer.handlePointerDown(event);
    this.callbacks.onTelemetryChange?.(this.pointer.getTelemetry(event.timeStamp));
    const palmSuppressed = this.pointer.isTouchSuppressed(event.timeStamp);
    this.dispatchGestures(this.gestures.handlePointerDown(event, palmSuppressed));

    if (!res.accepted || res.points.length === 0) return;
    if (tool === 'eyedropper' && this.engine?.isReady()) {
      const p = res.points[0];
      this.callbacks.onEyedropperSample?.(rgba01ToHex(this.engine.readPixelRgba(p.x, p.y)));
      return;
    }

    this.pointer.setPressureCurve(preset.pressureCurve);
    this.stabilizer.updateConfig(preset.stabilizer);
    this.stabilizer.reset();
    this.activeStrokeRaw = [...res.points];
    this.lastDrawnPoint = null;
    this.lastMoveTimestamp = event.timeStamp;
    this.preStrokeSnapshot = this.engine?.isReady() ? this.engine.captureSnapshot() : null;

    const smoothed = res.points.flatMap((pt) => this.stabilizer.pushPoint(pt));
    if (smoothed.length > 0) {
      this.drawDabs(smoothed, tool, preset, colorHex);
      this.lastDrawnPoint = smoothed[smoothed.length - 1];
    }
  }

  handlePointerMove(event: PointerEventLike, tool: ToolId, preset: BrushPreset, colorHex: string): void {
    const res = this.pointer.handlePointerMove(event);
    this.callbacks.onTelemetryChange?.(this.pointer.getTelemetry(event.timeStamp));
    const palmSuppressed = this.pointer.isTouchSuppressed(event.timeStamp);
    this.dispatchGestures(this.gestures.handlePointerMove(event, palmSuppressed));

    if (!res.accepted || res.isHover || res.points.length === 0) return;
    if (tool === 'eyedropper' && this.engine?.isReady()) {
      const last = res.points[res.points.length - 1];
      this.callbacks.onEyedropperSample?.(rgba01ToHex(this.engine.readPixelRgba(last.x, last.y)));
      return;
    }

    this.activeStrokeRaw.push(...res.points);
    this.lastMoveTimestamp = event.timeStamp;
    const smoothed = res.points.flatMap((pt) => this.stabilizer.pushPoint(pt));
    if (smoothed.length > 0) {
      const seg = this.lastDrawnPoint ? [this.lastDrawnPoint, ...smoothed] : smoothed;
      this.drawDabs(seg, tool, preset, colorHex);
      this.lastDrawnPoint = smoothed[smoothed.length - 1];
    }
  }

  handlePointerUp(event: PointerEventLike, tool: ToolId, preset: BrushPreset, colorHex: string, quickShapeEnabled: boolean): void {
    const res = this.pointer.handlePointerUp(event);
    this.callbacks.onTelemetryChange?.(this.pointer.getTelemetry(event.timeStamp));
    const palmSuppressed = this.pointer.isTouchSuppressed(event.timeStamp);
    this.dispatchGestures(this.gestures.handlePointerUp(event, palmSuppressed));

    if (!res.accepted || this.activeStrokeRaw.length === 0) return;
    const holdMs = Math.max(0, event.timeStamp - this.lastMoveTimestamp);
    const snapped = quickShapeEnabled || tool === 'quickShape'
      ? detectQuickShape(this.activeStrokeRaw, holdMs, false)
      : null;

    if (snapped && this.engine?.isReady() && this.preStrokeSnapshot) {
      this.engine.restoreSnapshot(this.preStrokeSnapshot);
      const resampled = resampleQuickShape(snapped, 48, 0.8);
      this.drawDabs(resampled, tool, preset, colorHex);
      this.callbacks.onQuickShapeDetected?.(snapped);
    } else {
      const tail = this.stabilizer.flush();
      if (tail.length > 0 && preset.stabilizer.method === 'after' && this.preStrokeSnapshot && this.engine?.isReady()) {
        this.engine.restoreSnapshot(this.preStrokeSnapshot);
        this.drawDabs(tail, tool, preset, colorHex);
      }
    }

    if (this.preStrokeSnapshot) this.pushUndo(this.preStrokeSnapshot);
    this.preStrokeSnapshot = null;
    this.lastDrawnPoint = null;
    this.activeStrokeRaw = [];
    this.commitSnap();
  }

  pollTimers(nowMs: number): void {
    const palmSuppressed = this.pointer.isTouchSuppressed(nowMs);
    this.dispatchGestures(this.gestures.pollTimers(nowMs, palmSuppressed));
    if (this.activeStrokeRaw.length > 4 && nowMs - this.lastMoveTimestamp >= QUICKSHAPE_HOLD_MS) {
      const candidate = detectQuickShape(this.activeStrokeRaw, nowMs - this.lastMoveTimestamp, false);
      if (candidate) this.callbacks.onQuickShapeDetected?.(candidate);
    }
  }

  private drawDabs(points: ReadonlyArray<StylusPoint>, tool: ToolId, preset: BrushPreset, colorHex: string): void {
    if (!this.engine?.isReady() || points.length === 0) return;
    const branches = applyRulerToStrokePoints(points, this.activeStrokeRaw[0] ?? null, this.rulerConfig, this.canvasDims[0], this.canvasDims[1]);
    const opts = { eraser: tool === 'eraser' || tool === 'vectorEraser', smudge: tool === 'smudge' || preset.wetMix > 0.25, alphaLock: this.alphaLock };
    const rgba = hexToRgba01(colorHex);
    for (const branch of branches) {
      this.engine.drawStampBatch(generateStampBatch(branch, preset, rgba, this.tips), opts);
    }
    this.engine.renderToScreen(this.gestures.getViewportMatrix());
  }

  private pushUndo(snapshot: Uint8Array): void {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > 25) this.undoStack.shift();
    this.redoStack = [];
  }
  private dispatchGestures(actions: GestureAction[]): void {
    for (const act of actions) {
      if (act.type === 'undo') { this.undo(); this.callbacks.onUndo?.(); }
      else if (act.type === 'redo') { this.redo(); this.callbacks.onRedo?.(); }
      else if (act.type === 'toggleFullscreen') this.callbacks.onToggleFullscreen?.();
      else if (act.type === 'transform') this.engine?.renderToScreen(this.gestures.getViewportMatrix());
      else if (act.type === 'eyedropper' && this.engine?.isReady()) this.callbacks.onEyedropperSample?.(rgba01ToHex(this.engine.readPixelRgba(act.x, act.y)));
    }
  }
}
