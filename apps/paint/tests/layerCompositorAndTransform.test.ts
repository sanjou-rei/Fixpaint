import { describe, expect, it } from 'vitest';
import { DEFAULT_CANVAS_TRANSFORM, screenToCanvasPoint } from '../src/services/canvasTransformService';
import { flipRgbaVertical, mapBlendModeToCanvasOp, mapBlendModeToCss } from '../src/services/layerCompositorService';

describe('Canvas View Transform & Multi-Layer Compositor Utilities', () => {
  it('inverts pan, zoom, rotation, and horizontal flip back to exact backing canvas coordinates', () => {
    const identity = screenToCanvasPoint(683, 384, 683, 384, 1200, 800, 2048, 1346, DEFAULT_CANVAS_TRANSFORM);
    expect(identity.x).toBeCloseTo(1024, 1);
    expect(identity.y).toBeCloseTo(673, 1);

    const flippedRight = screenToCanvasPoint(683 + 600, 384, 683, 384, 1200, 800, 2048, 1346, {
      ...DEFAULT_CANVAS_TRANSFORM,
      flipH: true,
    });
    expect(flippedRight.x).toBeCloseTo(0, 1);

    const rotated90 = screenToCanvasPoint(683, 384 + 200, 683, 384, 1000, 1000, 1000, 1000, {
      zoom: 2,
      panX: 0,
      panY: 0,
      rotationDeg: 90,
      flipH: false,
    });
    expect(rotated90.x).toBeCloseTo(600, 1);
    expect(rotated90.y).toBeCloseTo(500, 1);
  });

  it('maps Studio BlendModes to Canvas2D and CSS mix-blend-mode operators accurately', () => {
    expect(mapBlendModeToCanvasOp('normal')).toBe('source-over');
    expect(mapBlendModeToCanvasOp('multiply')).toBe('multiply');
    expect(mapBlendModeToCanvasOp('hard-light')).toBe('hard-light');
    expect(mapBlendModeToCss('screen')).toBe('screen');
    expect(mapBlendModeToCss('soft-light')).toBe('soft-light');
  });

  it('flips WebGL bottom-up premultiplied RGBA to Canvas2D top-down straight RGBA and back cleanly', () => {
    const bottomUp = new Uint8Array([
      0, 0, 0, 0,
      100, 50, 0, 128,
    ]);
    const topDown = flipRgbaVertical(bottomUp, 1, 2, true, false);
    expect(topDown[0]).toBeGreaterThanOrEqual(198);
    expect(topDown[3]).toBe(128);
    expect(topDown[7]).toBe(0);

    const roundTrip = flipRgbaVertical(topDown, 1, 2, false, true);
    expect(roundTrip[3]).toBe(0);
    expect(roundTrip[7]).toBe(128);
    expect(roundTrip[4]).toBeGreaterThanOrEqual(99);
    expect(roundTrip[4]).toBeLessThanOrEqual(101);
  });
});
