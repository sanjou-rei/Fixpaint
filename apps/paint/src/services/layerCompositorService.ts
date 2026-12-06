import type { LayerStack } from './layerStackService';
import type { PaintLayer } from '../types/layerTypes';
import { drawCheckerboard, flipRgbaVertical, mapBlendModeToCanvasOp, mapBlendModeToCss } from './canvasTransformService';

export { flipRgbaVertical, mapBlendModeToCanvasOp, mapBlendModeToCss };

export class LayerCompositor {
  private width: number;
  private height: number;
  private canvases = new Map<string, HTMLCanvasElement>();
  private thumbs = new Map<string, string>();
  private scratch: HTMLCanvasElement | null = null;
  private thumbCanvas: HTMLCanvasElement | null = null;

  constructor(width: number, height: number) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width)), h = Math.max(1, Math.floor(height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.canvases.clear();
    this.thumbs.clear();
  }

  private getOrCreate(layerId: string): HTMLCanvasElement {
    let c = this.canvases.get(layerId);
    if (!c) {
      c = document.createElement('canvas');
      c.width = this.width;
      c.height = this.height;
      this.canvases.set(layerId, c);
    }
    return c;
  }

  private refreshThumb(layerId: string, src: HTMLCanvasElement): void {
    if (!this.thumbCanvas) {
      this.thumbCanvas = document.createElement('canvas');
      this.thumbCanvas.width = 44;
      this.thumbCanvas.height = 30;
    }
    const ctx = this.thumbCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 44, 30);
    ctx.drawImage(src, 0, 0, 44, 30);
    try { this.thumbs.set(layerId, this.thumbCanvas.toDataURL('image/png')); } catch { /* headless fallback */ }
  }

  getThumbnail(layerId: string): string | null { return this.thumbs.get(layerId) ?? null; }

  syncFromWebGLSnapshot(layerId: string, bottomUpRgba: Uint8Array, w: number, h: number): void {
    const c = this.getOrCreate(layerId);
    const ctx = c.getContext('2d');
    if (!ctx || bottomUpRgba.length !== w * h * 4) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const topDown = flipRgbaVertical(bottomUpRgba, w, h, true, false);
    const img = ctx.createImageData(w, h);
    img.data.set(topDown);
    ctx.putImageData(img, 0, 0);
    this.refreshThumb(layerId, c);
  }

  exportToWebGLSnapshot(layerId: string, w: number, h: number): Uint8Array {
    const c = this.canvases.get(layerId);
    if (!c) return new Uint8Array(w * h * 4);
    const ctx = c.getContext('2d');
    if (!ctx) return new Uint8Array(w * h * 4);
    const img = ctx.getImageData(0, 0, w, h);
    return new Uint8Array(flipRgbaVertical(img.data, w, h, false, true));
  }

  duplicateCanvas(srcId: string, dstId: string): void {
    const src = this.canvases.get(srcId);
    const dst = this.getOrCreate(dstId);
    const ctx = dst.getContext('2d');
    if (!ctx || !src) return;
    ctx.clearRect(0, 0, dst.width, dst.height);
    ctx.drawImage(src, 0, 0);
    this.refreshThumb(dstId, dst);
  }

  clearCanvas(layerId: string): void {
    const c = this.canvases.get(layerId);
    if (c) {
      c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
      this.refreshThumb(layerId, c);
    }
  }

  deleteCanvas(layerId: string): void {
    this.canvases.delete(layerId);
    this.thumbs.delete(layerId);
  }

  mergeDown(stack: LayerStack, layerId: string): string | null {
    const layers = stack.getLayers();
    const idx = layers.findIndex((l) => l.id === layerId);
    if (idx <= 0) return null;
    const upper = layers[idx], lower = layers[idx - 1];
    const lowerC = this.getOrCreate(lower.id), upperC = this.getOrCreate(upper.id);
    const ctx = lowerC.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.globalAlpha = upper.visible ? upper.opacity : 0;
      ctx.globalCompositeOperation = upper.clipToBelow ? 'source-atop' : mapBlendModeToCanvasOp(upper.blendMode);
      ctx.drawImage(upperC, 0, 0);
      ctx.restore();
      this.refreshThumb(lower.id, lowerC);
    }
    this.deleteCanvas(upper.id);
    stack.removeLayer(upper.id);
    stack.setActiveLayer(lower.id);
    return lower.id;
  }

  private drawClipGroup(target: CanvasRenderingContext2D, layers: PaintLayer[], startIdx: number): number {
    if (!this.scratch) this.scratch = document.createElement('canvas');
    if (this.scratch.width !== this.width || this.scratch.height !== this.height) {
      this.scratch.width = this.width;
      this.scratch.height = this.height;
    }
    const sCtx = this.scratch.getContext('2d');
    const base = layers[startIdx], baseC = this.canvases.get(base.id);
    if (!sCtx || !baseC) return startIdx;
    sCtx.clearRect(0, 0, this.width, this.height);
    sCtx.globalCompositeOperation = 'source-over';
    sCtx.globalAlpha = 1;
    sCtx.drawImage(baseC, 0, 0);
    let end = startIdx;
    for (let j = startIdx + 1; j < layers.length && layers[j].clipToBelow; j++) {
      end = j;
      const cl = layers[j];
      if (!cl.visible || cl.opacity <= 0) continue;
      const clC = this.canvases.get(cl.id);
      if (!clC) continue;
      sCtx.globalAlpha = cl.opacity;
      sCtx.globalCompositeOperation = 'source-atop';
      sCtx.drawImage(clC, 0, 0);
    }
    target.save();
    target.globalAlpha = base.opacity;
    target.globalCompositeOperation = mapBlendModeToCanvasOp(base.blendMode);
    target.drawImage(this.scratch, 0, 0);
    target.restore();
    return end;
  }

  private drawLayerRange(ctx: CanvasRenderingContext2D, layers: PaintLayer[], activeOverride?: { id: string; canvas: HTMLCanvasElement }): void {
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      if (!layer.visible || layer.opacity <= 0) {
        while (i + 1 < layers.length && layers[i + 1].clipToBelow) i++;
        continue;
      }
      if (i + 1 < layers.length && layers[i + 1].clipToBelow && !activeOverride) {
        i = this.drawClipGroup(ctx, layers, i);
        continue;
      }
      const c = activeOverride && layer.id === activeOverride.id ? activeOverride.canvas : this.canvases.get(layer.id);
      if (!c) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.globalCompositeOperation = mapBlendModeToCanvasOp(layer.blendMode);
      ctx.drawImage(c, 0, 0);
      ctx.restore();
    }
  }

  renderSplit(
    belowCtx: CanvasRenderingContext2D,
    aboveCtx: CanvasRenderingContext2D,
    layersBottomFirst: PaintLayer[],
    activeLayerId: string | null,
    bgHex: string,
    bgVisible: boolean
  ): void {
    belowCtx.clearRect(0, 0, this.width, this.height);
    aboveCtx.clearRect(0, 0, this.width, this.height);
    if (bgVisible) {
      belowCtx.fillStyle = bgHex;
      belowCtx.fillRect(0, 0, this.width, this.height);
    } else {
      drawCheckerboard(belowCtx, this.width, this.height);
    }
    const activeIdx = layersBottomFirst.findIndex((l) => l.id === activeLayerId);
    const below = activeIdx === -1 ? layersBottomFirst : layersBottomFirst.slice(0, activeIdx);
    const above = activeIdx === -1 ? [] : layersBottomFirst.slice(activeIdx + 1);
    this.drawLayerRange(belowCtx, below);
    this.drawLayerRange(aboveCtx, above);
  }

  flattenAll(layersBottomFirst: PaintLayer[], activeLayerId: string | null, activeWebGLCanvas: HTMLCanvasElement, bgHex: string, bgVisible: boolean): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = this.width;
    out.height = this.height;
    const ctx = out.getContext('2d');
    if (!ctx) return out;
    if (bgVisible) { ctx.fillStyle = bgHex; ctx.fillRect(0, 0, this.width, this.height); }
    this.drawLayerRange(ctx, layersBottomFirst, activeLayerId ? { id: activeLayerId, canvas: activeWebGLCanvas } : undefined);
    return out;
  }
}
