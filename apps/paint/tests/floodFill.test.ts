import { describe, expect, it } from 'vitest';
import { smartFill } from '../src/services/floodFillService';

function createSquareRingWithGap(
  width: number,
  height: number,
  min: number,
  max: number,
  gapYs: number[]
): Uint8Array {
  const ref = new Uint8Array(width * height);
  const gapSet = new Set(gapYs);
  for (let x = min; x <= max; x++) {
    ref[min * width + x] = 255;
    ref[max * width + x] = 255;
  }
  for (let y = min; y <= max; y++) {
    ref[y * width + min] = 255;
    if (!gapSet.has(y)) {
      ref[y * width + max] = 255;
    }
  }
  return ref;
}

function getPixel(buf: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const off = (y * width + x) * 4;
  return [buf[off], buf[off + 1], buf[off + 2], buf[off + 3]];
}

describe('smartFill', () => {
  it('leaks through a 3px gap when gapClosingPx is 0, but seals cleanly when gapClosingPx is 2', () => {
    const w = 32;
    const h = 32;
    const refAlpha = createSquareRingWithGap(w, h, 6, 25, [14, 15, 16]);

    // gapClosingPx: 0 -> leaks out to corner (1, 1)
    const leaked = new Uint8ClampedArray(w * h * 4);
    const leakedCount = smartFill(
      leaked,
      w,
      h,
      15,
      15,
      [255, 64, 64, 255],
      { gapClosingPx: 0, areaScalingPx: 0, tolerance: 32, useReferenceLayers: true },
      refAlpha
    );
    expect(leakedCount).toBeGreaterThan(300);
    expect(getPixel(leaked, w, 1, 1)).toEqual([255, 64, 64, 255]);
    expect(getPixel(leaked, w, 15, 15)).toEqual([255, 64, 64, 255]);

    // gapClosingPx: 2 -> closes 3px gap, fills interior cleanly, corner stays empty
    const sealed = new Uint8ClampedArray(w * h * 4);
    const sealedCount = smartFill(
      sealed,
      w,
      h,
      15,
      15,
      [32, 200, 120, 255],
      { gapClosingPx: 2, areaScalingPx: 0, tolerance: 32, useReferenceLayers: true },
      refAlpha
    );
    expect(sealedCount).toBeGreaterThan(250);
    expect(getPixel(sealed, w, 15, 15)).toEqual([32, 200, 120, 255]);
    // Interior corner hugging the wall recovers cleanly
    expect(getPixel(sealed, w, 7, 7)).toEqual([32, 200, 120, 255]);
    // Wall itself and outside corner stay untouched
    expect(getPixel(sealed, w, 6, 6)).toEqual([0, 0, 0, 0]);
    expect(getPixel(sealed, w, 1, 1)).toEqual([0, 0, 0, 0]);
  });

  it('fills within color tolerance without reference layers', () => {
    const w = 16;
    const h = 16;
    const target = new Uint8ClampedArray(w * h * 4);
    // Background white [245, 245, 245, 255]
    for (let i = 0; i < w * h; i++) {
      target[i * 4] = 245;
      target[i * 4 + 1] = 245;
      target[i * 4 + 2] = 245;
      target[i * 4 + 3] = 255;
    }
    // Closed dark outline from 4..11
    for (let i = 4; i <= 11; i++) {
      for (const [x, y] of [
        [i, 4],
        [i, 11],
        [4, i],
        [11, i],
      ]) {
        const off = (y * w + x) * 4;
        target[off] = 20;
        target[off + 1] = 20;
        target[off + 2] = 20;
      }
    }
    // Slight interior variation within tolerance
    const varOff = (7 * w + 7) * 4;
    target[varOff] = 235;
    target[varOff + 1] = 238;
    target[varOff + 2] = 240;

    const filled = smartFill(target, w, h, 8, 8, [56, 189, 248, 255], {
      gapClosingPx: 0,
      areaScalingPx: 0,
      tolerance: 20,
      useReferenceLayers: false,
    });

    expect(filled).toBe(36); // 6x6 interior (5..10 x 5..10)
    expect(getPixel(target, w, 7, 7)).toEqual([56, 189, 248, 255]);
    expect(getPixel(target, w, 4, 4)).toEqual([20, 20, 20, 255]);
    expect(getPixel(target, w, 1, 1)).toEqual([245, 245, 245, 255]);
  });

  it('expands fill under lineart when areaScalingPx > 0', () => {
    const w = 20;
    const h = 20;
    const refAlpha = createSquareRingWithGap(w, h, 5, 14, []);

    const noScale = new Uint8ClampedArray(w * h * 4);
    const count0 = smartFill(
      noScale,
      w,
      h,
      9,
      9,
      [255, 0, 0, 255],
      { gapClosingPx: 0, areaScalingPx: 0, tolerance: 10, useReferenceLayers: true },
      refAlpha
    );

    const withScale = new Uint8ClampedArray(w * h * 4);
    const count1 = smartFill(
      withScale,
      w,
      h,
      9,
      9,
      [255, 0, 0, 255],
      { gapClosingPx: 0, areaScalingPx: 1, tolerance: 10, useReferenceLayers: true },
      refAlpha
    );

    expect(getPixel(noScale, w, 5, 9)).toEqual([0, 0, 0, 0]);
    expect(getPixel(withScale, w, 5, 9)).toEqual([255, 0, 0, 255]);
    expect(count1).toBeGreaterThan(count0);
  });

  it('returns 0 when seed pixel is on the reference line or out of bounds', () => {
    const w = 16;
    const h = 16;
    const refAlpha = createSquareRingWithGap(w, h, 4, 11, []);
    const target = new Uint8ClampedArray(w * h * 4);

    const onLine = smartFill(
      target,
      w,
      h,
      4,
      4,
      [255, 0, 0, 255],
      { gapClosingPx: 0, areaScalingPx: 0, tolerance: 10, useReferenceLayers: true },
      refAlpha
    );
    expect(onLine).toBe(0);
    expect(getPixel(target, w, 4, 4)).toEqual([0, 0, 0, 0]);

    const outOfBounds = smartFill(
      target,
      w,
      h,
      -1,
      5,
      [255, 0, 0, 255],
      { gapClosingPx: 0, areaScalingPx: 0, tolerance: 10, useReferenceLayers: true },
      refAlpha
    );
    expect(outOfBounds).toBe(0);
  });
});
