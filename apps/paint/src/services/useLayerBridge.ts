import { useCallback, useEffect, useRef, useState } from 'react';
import { LayerCompositor } from './layerCompositorService';
import type { LayerStack } from './layerStackService';
import type { StrokePipelineController } from './strokePipelineService';

export interface UseLayerBridgeArgs {
  layerStack: LayerStack;
  pipeline: StrokePipelineController;
  canvasFillHex: string;
  backgroundVisible: boolean;
}

export function useLayerBridge({ layerStack, pipeline, canvasFillHex, backgroundVisible }: UseLayerBridgeArgs) {
  const compositorRef = useRef<LayerCompositor>(new LayerCompositor(2048, 1346));
  const belowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const aboveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dimsRef = useRef<{ w: number; h: number }>({ w: 2048, h: 1346 });
  const activeIdRef = useRef<string | null>(layerStack.getActiveLayerId());
  const [, setThumbTick] = useState(0);

  const renderSplit = useCallback(() => {
    const bCtx = belowCanvasRef.current?.getContext('2d');
    const aCtx = aboveCanvasRef.current?.getContext('2d');
    if (!bCtx || !aCtx) return;
    compositorRef.current.renderSplit(
      bCtx,
      aCtx,
      layerStack.getLayers(),
      layerStack.getActiveLayerId(),
      canvasFillHex,
      backgroundVisible
    );
  }, [layerStack, canvasFillHex, backgroundVisible]);

  const handleEngineReady = useCallback((glCanvas: HTMLCanvasElement, renderW: number, renderH: number) => {
    glCanvasRef.current = glCanvas;
    dimsRef.current = { w: renderW, h: renderH };
    compositorRef.current.resize(renderW, renderH);
    const curId = layerStack.getActiveLayerId();
    activeIdRef.current = curId;
    if (curId) {
      pipeline.loadLayerSnapshot(compositorRef.current.exportToWebGLSnapshot(curId, renderW, renderH));
    }
    renderSplit();
  }, [layerStack, pipeline, renderSplit]);

  const handleCanvasMutated = useCallback((snapshot: Uint8Array) => {
    const curId = layerStack.getActiveLayerId();
    if (!curId) return;
    const { w, h } = dimsRef.current;
    compositorRef.current.syncFromWebGLSnapshot(curId, snapshot, w, h);
    setThumbTick((t) => t + 1);
  }, [layerStack]);

  useEffect(() => {
    const syncStack = () => {
      const nextId = layerStack.getActiveLayerId();
      const prevId = activeIdRef.current;
      const { w, h } = dimsRef.current;
      if (prevId && nextId && prevId !== nextId) {
        const snap = pipeline.captureCurrentSnapshot();
        if (snap) compositorRef.current.syncFromWebGLSnapshot(prevId, snap, w, h);
        pipeline.loadLayerSnapshot(compositorRef.current.exportToWebGLSnapshot(nextId, w, h));
        activeIdRef.current = nextId;
        setThumbTick((t) => t + 1);
      } else if (nextId) {
        activeIdRef.current = nextId;
      }
      const active = layerStack.getLayers().find((l) => l.id === nextId);
      pipeline.setAlphaLock(Boolean(active?.alphaLock));
      renderSplit();
    };
    syncStack();
    return layerStack.subscribe(syncStack);
  }, [layerStack, pipeline, renderSplit]);

  const duplicateWithPixels = useCallback((id: string) => {
    const { w, h } = dimsRef.current;
    const curSnap = id === activeIdRef.current ? pipeline.captureCurrentSnapshot() : null;
    if (curSnap) compositorRef.current.syncFromWebGLSnapshot(id, curSnap, w, h);
    const copy = layerStack.duplicateLayer(id);
    if (copy) {
      compositorRef.current.duplicateCanvas(id, copy.id);
      pipeline.loadLayerSnapshot(compositorRef.current.exportToWebGLSnapshot(copy.id, w, h));
      activeIdRef.current = copy.id;
      renderSplit();
      setThumbTick((t) => t + 1);
    }
  }, [layerStack, pipeline, renderSplit]);

  const clearLayerPixels = useCallback((id: string) => {
    const { w, h } = dimsRef.current;
    compositorRef.current.clearCanvas(id);
    if (id === activeIdRef.current) {
      pipeline.loadLayerSnapshot(new Uint8Array(w * h * 4));
    }
    renderSplit();
    setThumbTick((t) => t + 1);
  }, [pipeline, renderSplit]);

  const mergeLayerDown = useCallback((id: string) => {
    const { w, h } = dimsRef.current;
    const curSnap = id === activeIdRef.current ? pipeline.captureCurrentSnapshot() : null;
    if (curSnap) compositorRef.current.syncFromWebGLSnapshot(id, curSnap, w, h);
    const mergedId = compositorRef.current.mergeDown(layerStack, id);
    if (mergedId) {
      pipeline.loadLayerSnapshot(compositorRef.current.exportToWebGLSnapshot(mergedId, w, h));
      activeIdRef.current = mergedId;
      renderSplit();
      setThumbTick((t) => t + 1);
    }
  }, [layerStack, pipeline, renderSplit]);

  const flattenToCanvas = useCallback((): HTMLCanvasElement | null => {
    const glCanvas = glCanvasRef.current;
    if (!glCanvas) return null;
    return compositorRef.current.flattenAll(
      layerStack.getLayers(),
      layerStack.getActiveLayerId(),
      glCanvas,
      canvasFillHex,
      backgroundVisible
    );
  }, [layerStack, canvasFillHex, backgroundVisible]);

  return {
    belowCanvasRef,
    aboveCanvasRef,
    compositor: compositorRef.current,
    handleEngineReady,
    handleCanvasMutated,
    duplicateWithPixels,
    clearLayerPixels,
    mergeLayerDown,
    flattenToCanvas,
  };
}
