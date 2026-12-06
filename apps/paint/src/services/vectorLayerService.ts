import type { VectorControlPoint, VectorStroke } from '../types/vectorAndRulerTypes';

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface SegmentHitInfo {
  distance: number;
  halfWidth: number;
  segIdx: number;
  t: number;
}

/**
 * Computes closest point on segment AB to P and effective half-width at that parameter.
 */
export function pointToSegmentHit(
  px: number,
  py: number,
  a: VectorControlPoint,
  b: VectorControlPoint,
  segIdx: number,
): SegmentHitInfo {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 1e-12 ? clampNumber(((px - a.x) * dx + (py - a.y) * dy) / lenSq, 0, 1) : 0;
  const cx = a.x + t * dx;
  const cy = a.y + t * dy;
  const width = a.width + t * (b.width - a.width);
  return {
    distance: Math.hypot(px - cx, py - cy),
    halfWidth: Math.max(0.25, width / 2),
    segIdx,
    t,
  };
}

/**
 * Checks whether (x, y) hits any point or segment of a VectorStroke within radius.
 */
export function strokeHitsPoint(
  stroke: VectorStroke,
  x: number,
  y: number,
  radius: number,
): SegmentHitInfo | null {
  const pts = stroke.points;
  if (pts.length === 0) return null;
  if (pts.length === 1) {
    const p = pts[0];
    const distance = Math.hypot(x - p.x, y - p.y);
    const halfWidth = Math.max(0.25, p.width / 2);
    return distance <= radius + halfWidth ? { distance, halfWidth, segIdx: 0, t: 0 } : null;
  }

  let best: SegmentHitInfo | null = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const info = pointToSegmentHit(x, y, pts[i], pts[i + 1], i);
    if (info.distance <= radius + info.halfWidth) {
      if (!best || info.distance < best.distance) {
        best = info;
      }
    }
  }
  return best;
}

/**
 * True non-destructive vector stroke container supporting brush/color swaps, hit-testing, and splitting.
 */
export class VectorLayer {
  private strokes: VectorStroke[] = [];
  private seq = 0;

  addStroke(
    points: Array<{ x: number; y: number; pressure: number }>,
    brushPresetId: string,
    colorHex: string,
    baseWidth: number,
  ): VectorStroke {
    const mapped: VectorControlPoint[] = points.map((pt) => {
      const rawPressure = Number.isFinite(pt.pressure) ? pt.pressure : 1;
      const clampedPressure = clampNumber(rawPressure, 0.05, 1.5);
      const width = Math.max(0.5, baseWidth * clampedPressure);
      return {
        x: pt.x,
        y: pt.y,
        width,
        pressure: clampedPressure,
      };
    });

    const stroke: VectorStroke = {
      id: `vec_${++this.seq}`,
      brushPresetId,
      colorHex,
      points: mapped,
    };
    this.strokes.push(stroke);
    return stroke;
  }

  getStrokes(): VectorStroke[] {
    return [...this.strokes];
  }

  getStroke(id: string): VectorStroke | null {
    return this.strokes.find((stroke) => stroke.id === id) ?? null;
  }

  setStrokes(strokes: VectorStroke[]): void {
    this.strokes = [...strokes];
  }

  swapBrush(id: string, brushPresetId: string): boolean {
    const stroke = this.getStroke(id);
    if (!stroke) return false;
    stroke.brushPresetId = brushPresetId;
    return true;
  }

  setColor(id: string, colorHex: string): boolean {
    const stroke = this.getStroke(id);
    if (!stroke) return false;
    stroke.colorHex = colorHex;
    return true;
  }

  removeStroke(id: string): boolean {
    const idx = this.strokes.findIndex((stroke) => stroke.id === id);
    if (idx < 0) return false;
    this.strokes.splice(idx, 1);
    return true;
  }

  replaceStroke(id: string, replacements: VectorStroke[]): boolean {
    const idx = this.strokes.findIndex((stroke) => stroke.id === id);
    if (idx < 0) return false;
    this.strokes.splice(idx, 1, ...replacements);
    return true;
  }

  hitTest(x: number, y: number, radius: number): VectorStroke | null {
    for (let i = this.strokes.length - 1; i >= 0; i--) {
      const stroke = this.strokes[i];
      if (strokeHitsPoint(stroke, x, y, radius)) {
        return stroke;
      }
    }
    return null;
  }

  splitStroke(id: string, splitPoints: VectorStroke[]): VectorStroke[] {
    const valid = splitPoints.filter((seg) => seg.points.length >= 2);
    const derived = valid.map((seg, idx) => ({
      ...seg,
      id: `${id}__seg_${idx}_${++this.seq}`,
      points: seg.points.map((pt) => ({ ...pt })),
    }));
    this.replaceStroke(id, derived);
    return derived;
  }
}
