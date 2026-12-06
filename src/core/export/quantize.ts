/**
 * Pure TypeScript color quantization for GIF89a using Median-Cut algorithm
 * and 15-bit RGB lookup cache for high-speed color mapping.
 */

export interface QuantizeResult {
  palette: Uint8Array; // 768 bytes (256 RGB triplets)
  indexedPixels: Uint8Array;
  hasTransparency: boolean;
  transparentIndex: number | null;
}

interface ColorBox {
  colors: number[][]; // [r, g, b]
}

function getWidestAxis(colors: number[][]): { axis: number; range: number } {
  let minR = 255, maxR = 0;
  let minG = 255, maxG = 0;
  let minB = 255, maxB = 0;

  for (let i = 0; i < colors.length; i++) {
    const [r, g, b] = colors[i];
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (b < minB) minB = b;
    if (b > maxB) maxB = b;
  }

  const rangeR = maxR - minR;
  const rangeG = maxG - minG;
  const rangeB = maxB - minB;

  if (rangeR >= rangeG && rangeR >= rangeB) {
    return { axis: 0, range: rangeR };
  } else if (rangeG >= rangeR && rangeG >= rangeB) {
    return { axis: 1, range: rangeG };
  } else {
    return { axis: 2, range: rangeB };
  }
}

export function quantizeRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  quality = 10
): QuantizeResult {
  const pixelCount = width * height;
  const safeRgba = rgba.length >= pixelCount * 4 ? rgba : new Uint8ClampedArray(pixelCount * 4);
  const indexedPixels = new Uint8Array(pixelCount);
  let hasTransparency = false;

  // Check for any transparent pixels (alpha < 128)
  for (let i = 0; i < pixelCount; i++) {
    if (safeRgba[i * 4 + 3] < 128) {
      hasTransparency = true;
      break;
    }
  }

  const transparentIndex = hasTransparency ? 0 : null;
  const maxColors = hasTransparency ? 255 : 256;
  const sampleStep = Math.max(1, Math.min(20, Math.floor(quality)));

  // Collect sampled opaque colors
  const sampledColors: number[][] = [];
  for (let i = 0; i < pixelCount; i += sampleStep) {
    const offset = i * 4;
    const a = safeRgba[offset + 3];
    if (a >= 128) {
      sampledColors.push([safeRgba[offset], safeRgba[offset + 1], safeRgba[offset + 2]]);
    }
  }

  const palette = new Uint8Array(768);
  const paletteEntries: number[][] = [];

  if (sampledColors.length === 0) {
    // Completely transparent image
    return {
      palette,
      indexedPixels,
      hasTransparency: true,
      transparentIndex: 0,
    };
  }

  // Median-Cut
  const boxes: ColorBox[] = [{ colors: sampledColors }];

  while (boxes.length < maxColors) {
    let bestBoxIdx = -1;
    let maxRange = -1;
    let splitAxis = 0;

    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].colors.length > 1) {
        const { axis, range } = getWidestAxis(boxes[i].colors);
        if (range > maxRange) {
          maxRange = range;
          bestBoxIdx = i;
          splitAxis = axis;
        }
      }
    }

    if (bestBoxIdx === -1 || maxRange === 0) {
      break; // No more boxes can be split
    }

    const boxToSplit = boxes[bestBoxIdx];
    boxToSplit.colors.sort((c1, c2) => c1[splitAxis] - c2[splitAxis]);
    const mid = Math.floor(boxToSplit.colors.length / 2);

    const child1: ColorBox = { colors: boxToSplit.colors.slice(0, mid) };
    const child2: ColorBox = { colors: boxToSplit.colors.slice(mid) };

    boxes.splice(bestBoxIdx, 1, child1, child2);
  }

  // Calculate centroids
  for (const box of boxes) {
    let sumR = 0, sumG = 0, sumB = 0;
    const len = box.colors.length;
    for (let i = 0; i < len; i++) {
      sumR += box.colors[i][0];
      sumG += box.colors[i][1];
      sumB += box.colors[i][2];
    }
    paletteEntries.push([
      Math.round(sumR / len),
      Math.round(sumG / len),
      Math.round(sumB / len),
    ]);
  }

  // Populate palette array
  const paletteOffset = hasTransparency ? 1 : 0;
  for (let i = 0; i < paletteEntries.length; i++) {
    const idx = (paletteOffset + i) * 3;
    palette[idx] = paletteEntries[i][0];
    palette[idx + 1] = paletteEntries[i][1];
    palette[idx + 2] = paletteEntries[i][2];
  }

  // 15-bit color lookup cache: 5 bits per channel (32 x 32 x 32 = 32768 entries)
  const lookupCache = new Int16Array(32768).fill(-1);

  function mapRgbToPalette(r: number, g: number, b: number): number {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const cached = lookupCache[key];
    if (cached !== -1) {
      return cached;
    }

    let minDistance = Infinity;
    let closestIndex = paletteOffset;

    for (let i = 0; i < paletteEntries.length; i++) {
      const pr = paletteEntries[i][0];
      const pg = paletteEntries[i][1];
      const pb = paletteEntries[i][2];
      const dr = r - pr;
      const dg = g - pg;
      const db = b - pb;
      const dist = dr * dr + dg * dg + db * db;

      if (dist < minDistance) {
        minDistance = dist;
        closestIndex = paletteOffset + i;
        if (dist === 0) break;
      }
    }

    lookupCache[key] = closestIndex;
    return closestIndex;
  }

  // Map all pixels to palette indices
  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const a = safeRgba[offset + 3];

    if (hasTransparency && a < 128) {
      indexedPixels[i] = 0;
    } else {
      const r = safeRgba[offset];
      const g = safeRgba[offset + 1];
      const b = safeRgba[offset + 2];
      indexedPixels[i] = mapRgbToPalette(r, g, b);
    }
  }

  return {
    palette,
    indexedPixels,
    hasTransparency,
    transparentIndex,
  };
}
