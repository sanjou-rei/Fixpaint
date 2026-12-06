import type { FloodFillOptions } from '../types/layerTypes';

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Separable square morphological dilation of a binary mask by radius `r`.
 * Produces the exact same result as a (2r+1)x(2r+1) square structuring element.
 */
function dilateSquare(
  src: Uint8Array,
  width: number,
  height: number,
  radius: number
): Uint8Array {
  if (radius <= 0) return src;

  const horiz = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const minX = Math.max(0, x - radius);
      const maxX = Math.min(width - 1, x + radius);
      for (let nx = minX; nx <= maxX; nx++) {
        if (src[row + nx] === 1) {
          horiz[row + x] = 1;
          break;
        }
      }
    }
  }

  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const minY = Math.max(0, y - radius);
    const maxY = Math.min(height - 1, y + radius);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      for (let ny = minY; ny <= maxY; ny++) {
        if (horiz[ny * width + x] === 1) {
          out[row + x] = 1;
          break;
        }
      }
    }
  }
  return out;
}

function buildBoundaryMask(
  target: Uint8ClampedArray,
  width: number,
  height: number,
  seedX: number,
  seedY: number,
  tolerance: number,
  useReferenceLayers: boolean,
  referenceAlpha?: Uint8ClampedArray
): Uint8Array {
  const total = width * height;
  const boundary = new Uint8Array(total);

  if (useReferenceLayers && referenceAlpha) {
    for (let i = 0; i < total; i++) {
      if (referenceAlpha[i] > 0) boundary[i] = 1;
    }
    return boundary;
  }

  const seedOff = (seedY * width + seedX) * 4;
  const sr = target[seedOff];
  const sg = target[seedOff + 1];
  const sb = target[seedOff + 2];
  const sa = target[seedOff + 3];

  for (let i = 0; i < total; i++) {
    const off = i * 4;
    const dist = Math.max(
      Math.abs(target[off] - sr),
      Math.abs(target[off + 1] - sg),
      Math.abs(target[off + 2] - sb),
      Math.abs(target[off + 3] - sa)
    );
    if (dist > tolerance) {
      boundary[i] = 1;
    }
  }
  return boundary;
}

function scanlineFill(
  closedBoundary: Uint8Array,
  width: number,
  height: number,
  seedX: number,
  seedY: number
): Uint8Array {
  const filled = new Uint8Array(width * height);
  if (closedBoundary[seedY * width + seedX] === 1) return filled;

  const stackX: number[] = [seedX];
  const stackY: number[] = [seedY];

  while (stackX.length > 0) {
    const x = stackX.pop()!;
    const y = stackY.pop()!;
    const row = y * width;
    if (filled[row + x] === 1 || closedBoundary[row + x] === 1) continue;

    let lx = x;
    while (lx > 0 && closedBoundary[row + lx - 1] === 0 && filled[row + lx - 1] === 0) {
      lx--;
    }
    let rx = x;
    while (rx < width - 1 && closedBoundary[row + rx + 1] === 0 && filled[row + rx + 1] === 0) {
      rx++;
    }

    for (let cx = lx; cx <= rx; cx++) {
      filled[row + cx] = 1;
    }

    for (const ny of [y - 1, y + 1]) {
      if (ny < 0 || ny >= height) continue;
      const nRow = ny * width;
      let inSpan = false;
      for (let cx = lx; cx <= rx; cx++) {
        const walkable = closedBoundary[nRow + cx] === 0 && filled[nRow + cx] === 0;
        if (walkable && !inSpan) {
          stackX.push(cx);
          stackY.push(ny);
          inSpan = true;
        } else if (!walkable) {
          inSpan = false;
        }
      }
    }
  }

  return filled;
}

/**
 * CSP-style Smart Flood Fill with morphological gap closing, boundary-hugging recovery,
 * optional Reference Layer alpha masking, and under-lineart area scaling.
 */
export function smartFill(
  target: Uint8ClampedArray,
  width: number,
  height: number,
  seedX: number,
  seedY: number,
  fillRgba: [number, number, number, number],
  opts: FloodFillOptions,
  referenceAlpha?: Uint8ClampedArray
): number {
  const sx = Math.floor(seedX);
  const sy = Math.floor(seedY);
  if (width <= 0 || height <= 0 || sx < 0 || sx >= width || sy < 0 || sy >= height) {
    return 0;
  }

  const gapClosingPx = clampInt(opts.gapClosingPx, 0, 5);
  const areaScalingPx = clampInt(opts.areaScalingPx, 0, 3);
  const tolerance = clampInt(opts.tolerance, 0, 255);

  const originalBoundary = buildBoundaryMask(
    target,
    width,
    height,
    sx,
    sy,
    tolerance,
    opts.useReferenceLayers,
    referenceAlpha
  );
  if (originalBoundary[sy * width + sx] === 1) {
    return 0;
  }

  const closedBoundary = dilateSquare(originalBoundary, width, height, gapClosingPx);
  let filledMask = scanlineFill(closedBoundary, width, height, sx, sy);

  if (gapClosingPx > 0) {
    const recovered = dilateSquare(filledMask, width, height, gapClosingPx);
    const total = width * height;
    for (let i = 0; i < total; i++) {
      if (originalBoundary[i] === 1) recovered[i] = 0;
    }
    filledMask = recovered;
  }

  if (areaScalingPx > 0) {
    filledMask = dilateSquare(filledMask, width, height, areaScalingPx);
  }

  const total = width * height;
  const [fr, fg, fb, fa] = fillRgba;
  let filledCount = 0;
  for (let i = 0; i < total; i++) {
    if (filledMask[i] === 1) {
      const off = i * 4;
      target[off] = fr;
      target[off + 1] = fg;
      target[off + 2] = fb;
      target[off + 3] = fa;
      filledCount++;
    }
  }
  return filledCount;
}
