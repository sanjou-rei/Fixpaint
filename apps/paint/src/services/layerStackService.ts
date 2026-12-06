import { blendPixelRgba, maskPixels } from '@studio/core';
import type { PaintLayer } from '../types/layerTypes';

/**
 * Writes an RGBA pixel into a raster buffer while honoring layer Alpha Lock.
 * When alphaLock is true, transparent pixels stay untouched and opaque pixels keep their alpha.
 */
export function writePixelWithAlphaLock(
  buffer: Uint8ClampedArray,
  byteOffset: number,
  rgba: [number, number, number, number],
  alphaLock: boolean
): void {
  if (byteOffset < 0 || byteOffset + 3 >= buffer.length) return;
  const existingAlpha = buffer[byteOffset + 3];
  if (alphaLock && existingAlpha === 0) return;
  buffer[byteOffset] = rgba[0];
  buffer[byteOffset + 1] = rgba[1];
  buffer[byteOffset + 2] = rgba[2];
  buffer[byteOffset + 3] = alphaLock ? existingAlpha : rgba[3];
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Manages the paint document layer stack (bottom-to-top internally)
 * along with per-raster-layer RGBA buffers and deterministic CPU compositing.
 */
export class LayerStack {
  readonly width: number;
  readonly height: number;
  private layers: PaintLayer[] = [];
  private buffers = new Map<string, Uint8ClampedArray>();
  private listeners = new Set<() => void>();
  private activeLayerId: string | null = null;
  private seq = 0;

  constructor(width: number, height: number) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
  }

  addLayer(partial: Partial<PaintLayer> = {}): PaintLayer {
    const id = partial.id ?? `layer-${++this.seq}`;
    const kind = partial.kind ?? 'raster';
    const layer: PaintLayer = {
      id,
      name: partial.name ?? `Layer ${this.layers.length + 1}`,
      kind,
      parentId: partial.parentId ?? null,
      visible: partial.visible ?? true,
      opacity: partial.opacity !== undefined ? clamp01(partial.opacity) : 1,
      blendMode: partial.blendMode ?? 'normal',
      alphaLock: partial.alphaLock ?? false,
      clipToBelow: partial.clipToBelow ?? false,
      isReference: partial.isReference ?? false,
    };
    this.layers.push(layer);
    if (kind === 'raster') {
      this.buffers.set(id, new Uint8ClampedArray(this.width * this.height * 4));
    }
    this.activeLayerId = id;
    this.emit();
    return { ...layer };
  }

  removeLayer(id: string): boolean {
    const index = this.layers.findIndex((l) => l.id === id);
    if (index === -1) return false;
    this.layers.splice(index, 1);
    this.buffers.delete(id);
    if (this.activeLayerId === id) {
      this.activeLayerId =
        this.layers.length === 0 ? null : this.layers[Math.min(index, this.layers.length - 1)].id;
    }
    this.emit();
    return true;
  }

  moveLayer(id: string, newIndex: number): boolean {
    const oldIndex = this.layers.findIndex((l) => l.id === id);
    if (oldIndex === -1 || this.layers.length === 0) return false;
    const target = Math.max(0, Math.min(this.layers.length - 1, Math.floor(newIndex)));
    if (target === oldIndex) return true;
    const [item] = this.layers.splice(oldIndex, 1);
    this.layers.splice(target, 0, item);
    this.emit();
    return true;
  }

  renameLayer(id: string, name: string): boolean {
    const layer = this.layers.find((l) => l.id === id);
    if (!layer) return false;
    layer.name = name;
    this.emit();
    return true;
  }

  duplicateLayer(id: string): PaintLayer | null {
    const index = this.layers.findIndex((l) => l.id === id);
    if (index === -1) return null;
    const source = this.layers[index];
    const copyId = `layer-${++this.seq}`;
    const cloned: PaintLayer = { ...source, id: copyId, name: `${source.name} Copy` };
    this.layers.splice(index + 1, 0, cloned);
    if (source.kind === 'raster') {
      const srcBuf = this.buffers.get(source.id);
      this.buffers.set(
        copyId,
        srcBuf ? new Uint8ClampedArray(srcBuf) : new Uint8ClampedArray(this.width * this.height * 4)
      );
    }
    this.activeLayerId = copyId;
    this.emit();
    return { ...cloned };
  }

  updateLayer(id: string, patch: Partial<PaintLayer>): boolean {
    const layer = this.layers.find((l) => l.id === id);
    if (!layer) return false;
    const nextOpacity = patch.opacity !== undefined ? clamp01(patch.opacity) : layer.opacity;
    Object.assign(layer, patch, { id: layer.id, opacity: nextOpacity });
    if (layer.kind === 'raster' && !this.buffers.has(layer.id)) {
      this.buffers.set(layer.id, new Uint8ClampedArray(this.width * this.height * 4));
    }
    this.emit();
    return true;
  }

  setActiveLayer(id: string): boolean {
    if (!this.layers.some((l) => l.id === id)) return false;
    if (this.activeLayerId === id) return true;
    this.activeLayerId = id;
    this.emit();
    return true;
  }

  getActiveLayerId(): string | null {
    return this.activeLayerId;
  }

  getLayers(): PaintLayer[] {
    return this.layers.map((l) => ({ ...l }));
  }

  getLayersTopFirst(): PaintLayer[] {
    return this.layers.map((l) => ({ ...l })).reverse();
  }

  getBuffer(id: string): Uint8ClampedArray | undefined {
    return this.buffers.get(id);
  }

  setBuffer(id: string, pixels: Uint8ClampedArray): void {
    const expected = this.width * this.height * 4;
    if (pixels.length !== expected) {
      throw new Error(`Expected RGBA buffer of length ${expected}, got ${pixels.length}`);
    }
    if (!this.layers.some((l) => l.id === id)) return;
    this.buffers.set(id, new Uint8ClampedArray(pixels));
    this.emit();
  }

  writePixel(id: string, x: number, y: number, rgba: [number, number, number, number]): boolean {
    const layer = this.layers.find((l) => l.id === id);
    const buffer = this.buffers.get(id);
    if (!layer || !buffer) return false;
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px < 0 || px >= this.width || py < 0 || py >= this.height) return false;
    writePixelWithAlphaLock(buffer, (py * this.width + px) * 4, rgba, layer.alphaLock);
    return true;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  compositeRgba(): Uint8ClampedArray {
    const pixelBytes = this.width * this.height * 4;
    const out = new Uint8ClampedArray(pixelBytes);
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      if (!layer.visible || layer.kind !== 'raster' || layer.opacity <= 0) continue;
      const raw = this.buffers.get(layer.id);
      if (!raw) continue;
      let src = raw;
      if (layer.clipToBelow) {
        const base = this.findClipBaseLayer(i);
        if (!base || !base.visible) continue;
        const baseBuffer = this.buffers.get(base.id);
        if (!baseBuffer) continue;
        const copy = new Uint8ClampedArray(raw);
        maskPixels(copy, baseBuffer, 'alpha');
        src = copy;
      }
      for (let p = 0; p < pixelBytes; p += 4) {
        const sa = src[p + 3];
        if (sa === 0) continue;
        const [r, g, b, a] = blendPixelRgba(
          [out[p], out[p + 1], out[p + 2], out[p + 3]],
          [src[p], src[p + 1], src[p + 2], sa],
          layer.blendMode,
          layer.opacity
        );
        out[p] = r;
        out[p + 1] = g;
        out[p + 2] = b;
        out[p + 3] = a;
      }
    }
    return out;
  }

  getReferenceAlpha(): Uint8ClampedArray {
    const pixelCount = this.width * this.height;
    const refAlpha = new Uint8ClampedArray(pixelCount);
    for (const layer of this.layers) {
      if (!layer.visible || !layer.isReference || layer.kind !== 'raster') continue;
      const buf = this.buffers.get(layer.id);
      if (!buf) continue;
      for (let i = 0; i < pixelCount; i++) {
        const a = buf[i * 4 + 3];
        if (a > refAlpha[i]) refAlpha[i] = a;
      }
    }
    return refAlpha;
  }

  private findClipBaseLayer(index: number): PaintLayer | null {
    for (let j = index - 1; j >= 0; j--) {
      if (!this.layers[j].clipToBelow) return this.layers[j];
    }
    return null;
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
