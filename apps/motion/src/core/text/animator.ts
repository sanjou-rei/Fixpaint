import { Mat3 } from '@studio/core/math/mat3';
import { ResolvedGlyph, TextRangeAnimator } from './types';

/**
 * Calculates selector weight for a character index based on range bounds and animator shape.
 */
export function calculateRangeWeight(
  charIndex: number,
  totalChars: number,
  animator: TextRangeAnimator
): number {
  if (totalChars <= 0) return 0;

  // Normalized character center position in [0, 1]
  const u = (charIndex + 0.5) / totalChars;

  // Normalize bounds (support both 0..1 and 0..100)
  const start = animator.start > 1 ? animator.start / 100 : animator.start;
  const end = animator.end > 1 ? animator.end / 100 : animator.end;
  const rawOffset = animator.offset ?? 0;
  const offset = Math.abs(rawOffset) > 1 ? rawOffset / 100 : rawOffset;

  const S = start + offset;
  const E = end + offset;
  const span = E - S;

  if (Math.abs(span) < 1e-6) {
    return u >= S ? 1.0 : 0.0;
  }

  const p = (u - S) / span;

  const smoothness =
    animator.smoothness !== undefined
      ? Math.max(0, Math.min(1, animator.smoothness > 1 ? animator.smoothness / 100 : animator.smoothness))
      : 0;

  const shape = animator.shape || 'square';
  switch (shape) {
    case 'square': {
      if (p < 0.0 || p > 1.0) return 0.0;
      if (smoothness > 0) {
        const h = smoothness * 0.5;
        if (h > 0) {
          if (p < h) {
            const t = p / h;
            return t * t * (3.0 - 2.0 * t);
          }
          if (p > 1.0 - h) {
            const t = (1.0 - p) / h;
            return t * t * (3.0 - 2.0 * t);
          }
        }
      }
      return 1.0;
    }

    case 'rampUp': {
      const raw = Math.max(0.0, Math.min(1.0, p));
      if (smoothness > 0) {
        const smooth = raw * raw * (3.0 - 2.0 * raw);
        return (1.0 - smoothness) * raw + smoothness * smooth;
      }
      return raw;
    }

    case 'rampDown': {
      const raw = 1.0 - Math.max(0.0, Math.min(1.0, p));
      if (smoothness > 0) {
        const smooth = raw * raw * (3.0 - 2.0 * raw);
        return (1.0 - smoothness) * raw + smoothness * smooth;
      }
      return raw;
    }

    case 'triangle': {
      if (p < 0.0 || p > 1.0) return 0.0;
      const raw = p <= 0.5 ? 2.0 * p : 2.0 * (1.0 - p);
      if (smoothness > 0) {
        const smooth = 0.5 - 0.5 * Math.cos(Math.PI * raw);
        return (1.0 - smoothness) * raw + smoothness * smooth;
      }
      return raw;
    }

    case 'smooth':
      if (p <= 0.0) return 0.0;
      if (p >= 1.0) return 1.0;
      return 0.5 - 0.5 * Math.cos(Math.PI * p);

    default:
      return p >= 0.0 && p <= 1.0 ? 1.0 : 0.0;
  }
}

/**
 * Evaluates kinetic range animators for all layout glyphs at the specified frame.
 * Applies transform and opacity modulations per character.
 */
export function evaluateTextAnimators(
  glyphs: ResolvedGlyph[],
  animators: TextRangeAnimator[] | undefined,
  _frame = 0
): ResolvedGlyph[] {
  if (!animators || animators.length === 0 || glyphs.length === 0) {
    return glyphs.map((g) => ({
      ...g,
      matrix: Mat3.compose(
        { x: g.baseX + g.offsetX, y: g.baseY + g.offsetY },
        g.rotation,
        { x: g.scaleX, y: g.scaleY },
        { x: 0, y: 0 }
      ),
      basePosition: { x: g.baseX + g.offsetX, y: g.baseY + g.offsetY },
    }));
  }

  const totalChars = glyphs.length;

  return glyphs.map((g, i) => {
    let offsetX = 0;
    let offsetY = 0;
    let scaleX = 1.0;
    let scaleY = 1.0;
    let rotation = 0.0;
    let opacity = 1.0;
    let color = g.color;

    for (const animator of animators) {
      const weight = calculateRangeWeight(i, totalChars, animator);
      if (weight <= 0) continue;

      const t = animator.transform;
      if (!t) continue;
      if (t.position) {
        offsetX += weight * (t.position.x || 0);
        offsetY += weight * (t.position.y || 0);
      }
      if (t.scale) {
        const sx = t.scale.x !== undefined ? t.scale.x : 1.0;
        const sy = t.scale.y !== undefined ? t.scale.y : 1.0;
        scaleX *= 1.0 + weight * (sx - 1.0);
        scaleY *= 1.0 + weight * (sy - 1.0);
      }
      if (t.rotation !== undefined) {
        rotation += weight * t.rotation;
      }
      if (t.opacity !== undefined) {
        opacity *= 1.0 - weight * (1.0 - t.opacity);
      }
      if (t.color && weight > 0.5) {
        color = t.color;
      }
    }

    const finalX = g.baseX + offsetX;
    const finalY = g.baseY + offsetY;
    const matrix = Mat3.compose(
      { x: finalX, y: finalY },
      rotation,
      { x: scaleX, y: scaleY },
      { x: 0, y: 0 }
    );

    return {
      ...g,
      offsetX,
      offsetY,
      scaleX,
      scaleY,
      rotation,
      opacity: Math.max(0.0, Math.min(1.0, opacity)),
      color,
      matrix,
      basePosition: { x: finalX, y: finalY },
    };
  });
}
