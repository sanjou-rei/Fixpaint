import { CurvePoint } from '../../types/gopaint/studio';
import { clamp } from './colorMath';

/**
 * Updates a control point on the Curves graph while keeping endpoints pinned horizontally
 * and preserving monotonic X order between neighboring control nodes.
 */
export function updateCurveNode(
  points: readonly CurvePoint[],
  index: number,
  rawX: number,
  rawY: number
): CurvePoint[] {
  if (index < 0 || index >= points.length) return [...points];

  const isFirst = index === 0;
  const isLast = index === points.length - 1;
  const minX = isFirst ? 0 : points[index - 1].x + 0.04;
  const maxX = isLast ? 1 : points[index + 1].x - 0.04;

  const nextX = isFirst ? 0 : isLast ? 1 : clamp(rawX, minX, maxX);
  const nextY = clamp(rawY, 0, 1);

  return points.map((pt, idx) => (idx === index ? { x: nextX, y: nextY } : pt));
}

/**
 * Generates a smooth cubic Catmull-Rom SVG path string across normalized curve points (0..1)
 * mapped onto a square SVG viewBox of size `size`.
 */
export function buildCurveSvgPath(points: readonly CurvePoint[], size = 160): string {
  if (points.length === 0) return '';
  const coords = points.map((p) => ({
    x: p.x * size,
    y: (1 - p.y) * size,
  }));

  if (coords.length === 1) {
    return `M${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  }

  let d = `M${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clamp(p1.y + (p2.y - p0.y) / 6, 0, size);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clamp(p2.y - (p3.y - p1.y) / 6, 0, size);

    d += ` C${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}
