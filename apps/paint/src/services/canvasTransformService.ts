import type React from 'react';
import type { BlendMode } from '@studio/core';

const BLEND_CANVAS_MAP: Partial<Record<BlendMode, GlobalCompositeOperation>> = {
  normal: 'source-over', multiply: 'multiply', screen: 'screen', overlay: 'overlay',
  darken: 'darken', lighten: 'lighten', 'color-dodge': 'color-dodge', 'color-burn': 'color-burn',
  'hard-light': 'hard-light', 'soft-light': 'soft-light', difference: 'difference', exclusion: 'exclusion',
};

export function mapBlendModeToCanvasOp(mode: BlendMode): GlobalCompositeOperation {
  if ((mode as string) === 'add') return 'lighter';
  return BLEND_CANVAS_MAP[mode] ?? 'source-over';
}

export function mapBlendModeToCss(mode: BlendMode): React.CSSProperties['mixBlendMode'] {
  return ((mode as string) === 'add' ? 'plus-lighter' : mode) as React.CSSProperties['mixBlendMode'];
}

export function flipRgbaVertical(
  src: Uint8Array | Uint8ClampedArray, w: number, h: number, unpremultiply = false, premultiply = false
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const rowBytes = w * 4;
  for (let y = 0; y < h; y++) {
    const srcOff = (h - 1 - y) * rowBytes, dstOff = y * rowBytes;
    for (let x = 0; x < rowBytes; x += 4) {
      const a = src[srcOff + x + 3];
      let r = src[srcOff + x], g = src[srcOff + x + 1], b = src[srcOff + x + 2];
      if (unpremultiply && a > 0 && a < 255) {
        const s = 255 / a; r = Math.min(255, Math.round(r * s)); g = Math.min(255, Math.round(g * s)); b = Math.min(255, Math.round(b * s));
      } else if (premultiply && a < 255) {
        const s = a / 255; r = Math.round(r * s); g = Math.round(g * s); b = Math.round(b * s);
      }
      out[dstOff + x] = r; out[dstOff + x + 1] = g; out[dstOff + x + 2] = b; out[dstOff + x + 3] = a;
    }
  }
  return out;
}

export function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cell = 16;
  ctx.fillStyle = '#252529';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#323238';
  for (let y = 0; y < h; y += cell) {
    for (let x = ((y / cell) % 2) * cell; x < w; x += cell * 2) ctx.fillRect(x, y, cell, cell);
  }
}

export interface CanvasViewTransform {
  zoom: number;
  panX: number;
  panY: number;
  rotationDeg: number;
  flipH: boolean;
}

export const DEFAULT_CANVAS_TRANSFORM: CanvasViewTransform = {
  zoom: 1,
  panX: 0,
  panY: 0,
  rotationDeg: 0,
  flipH: false,
};

export function clampCanvasTransform(next: Partial<CanvasViewTransform>): CanvasViewTransform {
  const zoom = Math.max(0.25, Math.min(8, Number.isFinite(next.zoom) ? (next.zoom as number) : 1));
  const panX = Math.max(-2400, Math.min(2400, Number.isFinite(next.panX) ? (next.panX as number) : 0));
  const panY = Math.max(-2400, Math.min(2400, Number.isFinite(next.panY) ? (next.panY as number) : 0));
  const rawDeg = Number.isFinite(next.rotationDeg) ? (next.rotationDeg as number) : 0;
  const rotationDeg = ((rawDeg % 360) + 360) % 360;
  return {
    zoom,
    panX,
    panY,
    rotationDeg: rotationDeg > 180 ? rotationDeg - 360 : rotationDeg,
    flipH: Boolean(next.flipH),
  };
}

/**
 * Inverts pan, zoom, rotation, and optional horizontal flip around the unrotated viewport
 * stage center to yield exact backing canvas pixel coordinates [0..renderW, 0..renderH].
 */
export function screenToCanvasPoint(
  clientX: number,
  clientY: number,
  stageCenterX: number,
  stageCenterY: number,
  baseWidth: number,
  baseHeight: number,
  renderW: number,
  renderH: number,
  transform: CanvasViewTransform
): { x: number; y: number } {
  const dx = clientX - stageCenterX - transform.panX;
  const dy = clientY - stageCenterY - transform.panY;
  const invScale = 1 / Math.max(0.25, transform.zoom);
  const sx = dx * invScale;
  const sy = dy * invScale;

  const rad = -(transform.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  let localX = sx * cos - sy * sin;
  const localY = sx * sin + sy * cos;

  if (transform.flipH) localX = -localX;

  const cssW = Math.max(1, baseWidth);
  const cssH = Math.max(1, baseHeight);
  return {
    x: ((localX + cssW * 0.5) / cssW) * renderW,
    y: ((localY + cssH * 0.5) / cssH) * renderH,
  };
}

export function hexToRgba01(hex: string): [number, number, number, number] {
  const c = hex.replace('#', '');
  if (c.length === 6) {
    const r = parseInt(c.slice(0, 2), 16) / 255, g = parseInt(c.slice(2, 4), 16) / 255, b = parseInt(c.slice(4, 6), 16) / 255;
    if ([r, g, b].every(Number.isFinite)) return [r, g, b, 1];
  }
  return [0.22, 0.74, 0.97, 1];
}

export function rgba01ToHex(rgba: [number, number, number, number]): string {
  const hx = (n: number) => Math.max(0, Math.min(255, Math.round(n * 255))).toString(16).padStart(2, '0');
  return `#${hx(rgba[0])}${hx(rgba[1])}${hx(rgba[2])}`;
}
