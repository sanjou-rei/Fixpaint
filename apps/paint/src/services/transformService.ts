/**
 * Pure RGBA pixel buffer transform and Liquify Push warp operations.
 */
export interface FreeTransformOptions {
  tx: number;
  ty: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
}

function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number,
  dst: Uint8ClampedArray,
  dstIdx: number
): void {
  if (fx < 0 || fy < 0 || fx > w - 1 || fy > h - 1) return;

  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;

  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;

  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;

  for (let c = 0; c < 4; c++) {
    dst[dstIdx + c] = Math.round(
      src[i00 + c] * w00 +
      src[i10 + c] * w10 +
      src[i01 + c] * w01 +
      src[i11 + c] * w11
    );
  }
}

export function flipBufferHorizontal(
  src: Uint8ClampedArray,
  w: number,
  h: number
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(src.length);
  for (let y = 0; y < h; y++) {
    const rowBase = y * w;
    for (let x = 0; x < w; x++) {
      const si = (rowBase + x) * 4;
      const di = (rowBase + (w - 1 - x)) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = src[si + 3];
    }
  }
  return dst;
}

export function flipBufferVertical(
  src: Uint8ClampedArray,
  w: number,
  h: number
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(src.length);
  const rowBytes = w * 4;
  for (let y = 0; y < h; y++) {
    const srcStart = y * rowBytes;
    const dstStart = (h - 1 - y) * rowBytes;
    dst.set(src.subarray(srcStart, srcStart + rowBytes), dstStart);
  }
  return dst;
}

export function applyFreeTransform(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  opts: FreeTransformOptions
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(src.length);
  if (w <= 0 || h <= 0) return dst;

  const safeScaleX = Math.abs(opts.scaleX) < 1e-4 ? 1e-4 : opts.scaleX;
  const safeScaleY = Math.abs(opts.scaleY) < 1e-4 ? 1e-4 : opts.scaleY;
  const invScaleX = 1 / safeScaleX;
  const invScaleY = 1 / safeScaleY;
  const rad = (-opts.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = (w - 1) * 0.5;
  const cy = (h - 1) * 0.5;

  for (let y = 0; y < h; y++) {
    const dy = y - cy - opts.ty;
    for (let x = 0; x < w; x++) {
      const dx = x - cx - opts.tx;
      const rx = (dx * cos - dy * sin) * invScaleX + cx;
      const ry = (dx * sin + dy * cos) * invScaleY + cy;
      sampleBilinear(src, w, h, rx, ry, dst, (y * w + x) * 4);
    }
  }
  return dst;
}

export function applyLiquifyPush(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  radius: number,
  strength = 0.75
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(src);
  const safeR = Math.max(1, radius);
  const safeStrength = Math.max(0, Math.min(1, strength));
  const pushX = endX - startX;
  const pushY = endY - startY;
  if (safeStrength === 0 || (Math.abs(pushX) < 1e-4 && Math.abs(pushY) < 1e-4)) {
    return dst;
  }

  const r2 = safeR * safeR;
  const x0 = Math.max(0, Math.floor(Math.min(startX, endX) - safeR));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(startX, endX) + safeR));
  const y0 = Math.max(0, Math.floor(Math.min(startY, endY) - safeR));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(startY, endY) + safeR));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - endX;
      const dy = y - endY;
      const dist2 = dx * dx + dy * dy;
      if (dist2 >= r2) continue;

      const t = 1 - dist2 / r2;
      const falloff = t * t * safeStrength;
      const sx = Math.max(0, Math.min(w - 1, x - pushX * falloff));
      const sy = Math.max(0, Math.min(h - 1, y - pushY * falloff));
      sampleBilinear(src, w, h, sx, sy, dst, (y * w + x) * 4);
    }
  }
  return dst;
}
