import { MatteType } from './types';

/**
 * Converts RGB luminance values in an RGBA buffer into alpha channel values.
 * Uses standard Rec. 601 luma coefficients: Y = 0.299 * R + 0.587 * G + 0.114 * B.
 */
export function convertLumaToAlpha(
  data: Uint8ClampedArray,
  inverted: boolean = false
): void {
  const len = data.length;
  for (let i = 0; i < len; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3] / 255;

    // Luminance in [0, 1]
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const finalAlpha = inverted ? (1.0 - luma) * a : luma * a;

    data[i + 3] = Math.round(Math.max(0, Math.min(255, finalAlpha * 255)));
  }
}

/**
 * Computes software pixel masking between target pixels and mask pixels.
 * Used for headless testing and pure deterministic verification.
 */
export function maskPixels(
  targetData: Uint8ClampedArray,
  maskData: Uint8ClampedArray,
  matteType: MatteType
): void {
  if (matteType === 'none') return;

  const len = Math.min(targetData.length, maskData.length);

  for (let i = 0; i < len; i += 4) {
    const maskR = maskData[i];
    const maskG = maskData[i + 1];
    const maskB = maskData[i + 2];
    const maskA = maskData[i + 3] / 255;

    let maskFactor = 1.0;

    switch (matteType) {
      case 'alpha':
        maskFactor = maskA;
        break;

      case 'alpha-inverted':
        maskFactor = 1.0 - maskA;
        break;

      case 'luma': {
        const luma = (0.299 * maskR + 0.587 * maskG + 0.114 * maskB) / 255;
        maskFactor = luma * maskA;
        break;
      }

      case 'luma-inverted': {
        const luma = (0.299 * maskR + 0.587 * maskG + 0.114 * maskB) / 255;
        maskFactor = (1.0 - luma) * maskA;
        break;
      }
    }

    targetData[i + 3] = Math.round(targetData[i + 3] * Math.max(0, Math.min(1, maskFactor)));
  }
}

/**
 * Applies a composite matte mask to a copy (or in-place target) RGBA pixel buffer
 * and returns the masked buffer.
 */
export function applyCompositeMask(
  targetData: Uint8ClampedArray,
  maskData: Uint8ClampedArray,
  matteType: MatteType
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(targetData);
  maskPixels(output, maskData, matteType);
  return output;
}
