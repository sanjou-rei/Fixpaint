import React, { useEffect, useRef, useState } from 'react';
import { clampCanvasTransform, DEFAULT_CANVAS_TRANSFORM, screenToCanvasPoint, type CanvasViewTransform } from '../../services/canvasTransformService';
import { mapBlendModeToCss } from '../../services/layerCompositorService';
import type { PointerEventLike } from '../../services/pointerInputService';
import { StrokePipelineController } from '../../services/strokePipelineService';
import { WebGLCanvasEngine } from '../../services/webglCanvasService';
import type { BrushPreset, QuickShapeResult } from '../../types/brushEngineTypes';
import type { StylusTelemetry } from '../../types/inputAndCanvasTypes';
import type { PaintLayer } from '../../types/layerTypes';
import type { ToolId } from '../../types/paintTypes';
import type { RulerConfig } from '../../types/vectorAndRulerTypes';
import { Badge } from '../ui/Badge';
import { CanvasNavHud } from './CanvasNavHud';

export interface PaintViewportProps {
  width: number;
  height: number;
  activeTool: ToolId;
  activePreset: BrushPreset;
  activeColor: string;
  canvasFillHex: string;
  activeLayer?: PaintLayer | null;
  quickShapeEnabled: boolean;
  rulerConfig?: RulerConfig | null;
  pipeline: StrokePipelineController;
  belowCanvasRef?: React.RefObject<HTMLCanvasElement>;
  aboveCanvasRef?: React.RefObject<HTMLCanvasElement>;
  onEngineReady?: (canvas: HTMLCanvasElement, renderW: number, renderH: number) => void;
  onCanvasMutated?: (snapshot: Uint8Array) => void;
  onUndoGesture: () => void;
  onRedoGesture: () => void;
  onToggleFullscreen: () => void;
  onEyedropperSample: (hex: string) => void;
  onTelemetryChange: (telemetry: StylusTelemetry) => void;
  onCanvasFillDrop: (hex: string) => void;
}

export function computeProportionalRenderSize(width: number, height: number, maxDim = 2048): { renderW: number; renderH: number } {
  const safeW = Math.max(256, width);
  const safeH = Math.max(256, height);
  const scaleDown = Math.min(1, maxDim / Math.max(safeW, safeH));
  return {
    renderW: Math.max(256, Math.round(safeW * scaleDown)),
    renderH: Math.max(256, Math.round(safeH * scaleDown)),
  };
}

function mapPointer(e: React.PointerEvent<HTMLCanvasElement>, stageEl: HTMLElement | null, renderW: number, renderH: number, tr: CanvasViewTransform): PointerEventLike {
  const sRect = stageEl?.getBoundingClientRect();
  const baseW = sRect ? Math.min(sRect.width, sRect.height * (renderW / renderH)) : renderW;
  const baseH = baseW * (renderH / renderW);
  const cx = sRect ? sRect.left + sRect.width * 0.5 : renderW * 0.5;
  const cy = sRect ? sRect.top + sRect.height * 0.5 : renderH * 0.5;
  const pt = screenToCanvasPoint(e.clientX, e.clientY, cx, cy, baseW, baseH, renderW, renderH, tr);
  const native = e.nativeEvent;
  const coalesced = typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : null;
  return {
    pointerId: e.pointerId, pointerType: e.pointerType, clientX: pt.x, clientY: pt.y,
    pressure: e.pressure, tiltX: e.tiltX, tiltY: e.tiltY, timeStamp: e.timeStamp,
    getCoalescedEvents: coalesced ? () => coalesced.map((c) => {
      const cpt = screenToCanvasPoint(c.clientX, c.clientY, cx, cy, baseW, baseH, renderW, renderH, tr);
      return { pointerId: c.pointerId, pointerType: c.pointerType, clientX: cpt.x, clientY: cpt.y, pressure: c.pressure, tiltX: c.tiltX, tiltY: c.tiltY, timeStamp: c.timeStamp };
    }) : undefined,
  };
}

export const PaintViewport: React.FC<PaintViewportProps> = ({
  width, height, activeTool, activePreset, activeColor, activeLayer,
  quickShapeEnabled, rulerConfig = null, pipeline, belowCanvasRef, aboveCanvasRef,
  onEngineReady, onCanvasMutated, onUndoGesture, onRedoGesture, onToggleFullscreen, onEyedropperSample, onTelemetryChange, onCanvasFillDrop,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [snappedShape, setSnappedShape] = useState<QuickShapeResult>(null);
  const [transform, setTransform] = useState<CanvasViewTransform>(DEFAULT_CANVAS_TRANSFORM);
  const [spaceDown, setSpaceDown] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const { renderW, renderH } = computeProportionalRenderSize(width, height, 2048);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.code === 'Space' && !['INPUT', 'TEXTAREA'].includes((ev.target as HTMLElement)?.tagName)) {
        setSpaceDown(ev.type === 'keydown');
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); };
  }, []);

  useEffect(() => {
    pipeline.setCallbacks({
      onUndo: onUndoGesture, onRedo: onRedoGesture, onToggleFullscreen, onEyedropperSample, onTelemetryChange, onCanvasMutated,
      onQuickShapeDetected: (shape) => {
        setSnappedShape(shape);
        if (shape) window.setTimeout(() => setSnappedShape(null), 1600);
      },
    });
  }, [pipeline, onUndoGesture, onRedoGesture, onToggleFullscreen, onEyedropperSample, onTelemetryChange, onCanvasMutated]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new WebGLCanvasEngine(canvas, renderW, renderH);
    pipeline.attachEngine(engine);
    setInitError(engine.getInitError());
    onEngineReady?.(canvas, renderW, renderH);
    const timer = window.setInterval(() => pipeline.pollTimers(performance.now()), 80);
    return () => { window.clearInterval(timer); engine.dispose(); };
  }, [renderW, renderH, pipeline, onEngineReady]);

  useEffect(() => {
    pipeline.setRulerConfig(rulerConfig, renderW, renderH);
  }, [pipeline, rulerConfig, renderW, renderH]);

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* headless fallback */ }
    if (spaceDown || e.button === 1) {
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: transform.panX, panY: transform.panY };
      setIsPanning(true);
      return;
    }
    pipeline.handlePointerDown(mapPointer(e, stageRef.current, renderW, renderH, transform), activeTool, activePreset, activeColor);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sRect = stageRef.current?.getBoundingClientRect();
    if (sRect) setHoverPos({ x: e.clientX - sRect.left, y: e.clientY - sRect.top });
    if (panStartRef.current) {
      const p = panStartRef.current;
      setTransform((t) => clampCanvasTransform({ ...t, panX: p.panX + (e.clientX - p.x), panY: p.panY + (e.clientY - p.y) }));
      return;
    }
    pipeline.handlePointerMove(mapPointer(e, stageRef.current, renderW, renderH, transform), activeTool, activePreset, activeColor);
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStartRef.current) { panStartRef.current = null; setIsPanning(false); return; }
    pipeline.handlePointerUp(mapPointer(e, stageRef.current, renderW, renderH, transform), activeTool, activePreset, activeColor, quickShapeEnabled);
  };

  const layerHidden = activeLayer ? !activeLayer.visible : false;
  const cursorSize = Math.max(8, Math.min(120, activePreset.baseSize * transform.zoom));

  return (
    <div
      ref={stageRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const dropped = e.dataTransfer.getData('text/plain');
        if (dropped) { pipeline.fillColorDrop(dropped); onCanvasFillDrop(dropped); }
      }}
      onWheel={(e) => {
        if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
          const factor = e.deltaY < 0 ? 1.09 : 0.92;
          setTransform((t) => clampCanvasTransform({ ...t, zoom: t.zoom * factor }));
        }
      }}
      style={{ position: 'relative', containerType: 'size', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', overflow: 'hidden', touchAction: 'none' }}
    >
      <div
        style={{
          position: 'relative',
          width: `min(100cqw, calc(100cqh * ${renderW} / ${renderH}))`,
          height: `min(100cqh, calc(100cqw * ${renderH} / ${renderW}))`,
          backgroundColor: 'transparent',
          boxShadow: '0 12px 42px rgba(0, 0, 0, 0.14)',
          transform: `translate(${transform.panX}px, ${transform.panY}px) scale(${transform.zoom}) rotate(${transform.rotationDeg}deg) scaleX(${transform.flipH ? -1 : 1})`,
          transformOrigin: 'center center',
          transition: isPanning ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          flexShrink: 0,
        }}
      >
        <canvas
          ref={canvasRef}
          width={renderW}
          height={renderH}
          aria-label="GoPaint WebGL2 Drawing Canvas"
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onPointerLeave={() => setHoverPos(null)}
          style={{
            position: 'relative', zIndex: 1, width: '100%', height: '100%', display: 'block', touchAction: 'none',
            cursor: spaceDown || panStartRef.current ? 'grabbing' : 'crosshair',
            opacity: layerHidden ? 0 : (activeLayer?.opacity ?? 1),
            mixBlendMode: mapBlendModeToCss(activeLayer?.blendMode ?? 'normal'),
          }}
        />
        <canvas ref={belowCanvasRef} width={renderW} height={renderH} style={{ position: 'absolute', inset: 0, zIndex: 0, width: '100%', height: '100%', pointerEvents: 'none', touchAction: 'none' }} />
        <canvas ref={aboveCanvasRef} width={renderW} height={renderH} style={{ position: 'absolute', inset: 0, zIndex: 2, width: '100%', height: '100%', pointerEvents: 'none', touchAction: 'none' }} />
      </div>

      {hoverPos && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute', left: `${hoverPos.x}px`, top: `${hoverPos.y}px`, width: `${cursorSize}px`, height: `${cursorSize}px`,
            transform: 'translate(-50%, -50%)', borderRadius: '50%', border: '1.5px solid rgba(28, 28, 30, 0.55)',
            boxShadow: '0 0 0 1px rgba(255,255,255,0.8)', pointerEvents: 'none', zIndex: 20,
          }}
        />
      )}

      <CanvasNavHud transform={transform} onChangeTransform={(n) => setTransform(clampCanvasTransform(n))} onReset={() => setTransform(DEFAULT_CANVAS_TRANSFORM)} />

      {(initError || snappedShape) && (
        <div style={{ position: 'absolute', left: '14px', bottom: '14px', display: 'flex', gap: '8px', pointerEvents: 'none', zIndex: 20 }}>
          {initError && <Badge variant="warning" mono>{`Canvas Fallback (${initError})`}</Badge>}
          {snappedShape && <Badge variant="accent" mono>QuickShape: {snappedShape.kind.toUpperCase()}</Badge>}
        </div>
      )}
    </div>
  );
};
