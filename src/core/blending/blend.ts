import { BlendMode } from './types';

/**
 * Maps Alight Motion blend mode names to standard HTML5 Canvas 2D GlobalCompositeOperation
 */
export function toCanvasCompositeOperation(mode?: BlendMode | string): GlobalCompositeOperation {
  if (!mode) return 'source-over';

  switch (mode.toLowerCase()) {
    case 'normal':
      return 'source-over';
    case 'multiply':
      return 'multiply';
    case 'screen':
      return 'screen';
    case 'overlay':
      return 'overlay';
    case 'darken':
      return 'darken';
    case 'lighten':
      return 'lighten';
    case 'color-dodge':
    case 'colordodge':
      return 'color-dodge';
    case 'color-burn':
    case 'colorburn':
      return 'color-burn';
    case 'hard-light':
    case 'hardlight':
      return 'hard-light';
    case 'soft-light':
    case 'softlight':
      return 'soft-light';
    case 'difference':
      return 'difference';
    case 'exclusion':
      return 'exclusion';
    default:
      return 'source-over';
  }
}

/**
 * Pixel-level software blend formulas operating on normalized [0, 1] color components.
 * Matches W3C Compositing and Blending Level 1 specification used by graphics engines.
 */
export function blendChannel(cb: number, cs: number, mode: BlendMode | string): number {
  switch (mode.toLowerCase()) {
    case 'multiply':
      return cb * cs;

    case 'screen':
      return cb + cs - cb * cs;

    case 'darken':
      return Math.min(cb, cs);

    case 'lighten':
      return Math.max(cb, cs);

    case 'overlay':
      return cb <= 0.5 ? 2 * cb * cs : 1 - 2 * (1 - cb) * (1 - cs);

    case 'color-dodge':
    case 'colordodge':
      if (cb === 0) return 0;
      if (cs >= 1) return 1;
      return Math.min(1, cb / (1 - cs));

    case 'color-burn':
    case 'colorburn':
      if (cb >= 1) return 1;
      if (cs <= 0) return 0;
      return 1 - Math.min(1, (1 - cb) / cs);

    case 'hard-light':
    case 'hardlight':
      return cs <= 0.5 ? 2 * cb * cs : 1 - 2 * (1 - cb) * (1 - cs);

    case 'soft-light':
    case 'softlight':
      if (cs <= 0.5) {
        return cb - (1 - 2 * cs) * cb * (1 - cb);
      } else {
        const d = cb <= 0.25 ? ((16 * cb - 12) * cb + 4) * cb : Math.sqrt(cb);
        return cb + (2 * cs - 1) * (d - cb);
      }

    case 'difference':
      return Math.abs(cb - cs);

    case 'exclusion':
      return cb + cs - 2 * cb * cs;

    case 'normal':
    default:
      return cs;
  }
}

/**
 * Headless software pixel blending for testing and headless deterministic rendering.
 */
export function blendPixelRgba(
  dest: [number, number, number, number],
  src: [number, number, number, number],
  mode: BlendMode | string,
  opacity: number = 1.0
): [number, number, number, number] {
  const [dr, dg, db, da] = dest;
  const [sr, sg, sb, sa] = src;

  const srcA = (sa / 255) * Math.max(0, Math.min(1, opacity));
  const dstA = da / 255;

  if (srcA <= 0) return [dr, dg, db, da];

  // Normalized RGB
  const cbR = dr / 255;
  const cbG = dg / 255;
  const cbB = db / 255;

  const csR = sr / 255;
  const csG = sg / 255;
  const csB = sb / 255;

  // Compute blended color B(Cb, Cs)
  const bR = blendChannel(cbR, csR, mode);
  const bG = blendChannel(cbG, csG, mode);
  const bB = blendChannel(cbB, csB, mode);

  // Alpha compositing formula:
  // ao = as + ab * (1 - as)
  // co = as * (1 - ab) * Cs + as * ab * B(Cb, Cs) + (1 - as) * ab * Cb
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return [0, 0, 0, 0];

  const outR = Math.round(
    ((srcA * (1 - dstA) * csR + srcA * dstA * bR + (1 - srcA) * dstA * cbR) / outA) * 255
  );
  const outG = Math.round(
    ((srcA * (1 - dstA) * csG + srcA * dstA * bG + (1 - srcA) * dstA * cbG) / outA) * 255
  );
  const outB = Math.round(
    ((srcA * (1 - dstA) * csB + srcA * dstA * bB + (1 - srcA) * dstA * cbB) / outA) * 255
  );

  return [
    Math.max(0, Math.min(255, outR)),
    Math.max(0, Math.min(255, outG)),
    Math.max(0, Math.min(255, outB)),
    Math.round(outA * 255),
  ];
}
