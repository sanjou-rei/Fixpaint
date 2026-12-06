import type { VectorControlPoint, VectorEraserMode, VectorStroke } from '../types/vectorAndRulerTypes';
import { clampNumber, pointToSegmentHit, strokeHitsPoint, VectorLayer } from './vectorLayerService';

export interface SegmentIntersection {
  x: number;
  y: number;
  tA: number;
  tB: number;
}

const EPS = 1e-6;

/** Computes 2D segment-segment intersection (x, y, tA, tB) or null if disjoint/parallel. */
export function intersectSegments2D(
  ax1: number, ay1: number, ax2: number, ay2: number,
  bx1: number, by1: number, bx2: number, by2: number,
): SegmentIntersection | null {
  const dxA = ax2 - ax1;
  const dyA = ay2 - ay1;
  const dxB = bx2 - bx1;
  const dyB = by2 - by1;
  const denom = dxA * dyB - dyA * dxB;
  if (Math.abs(denom) < 1e-9) return null;

  const rx = bx1 - ax1;
  const ry = by1 - ay1;
  const tA = (rx * dyB - ry * dxB) / denom;
  const tB = (rx * dyA - ry * dxA) / denom;
  if (tA < -EPS || tA > 1 + EPS || tB < -EPS || tB > 1 + EPS) return null;

  const ctA = clampNumber(tA, 0, 1);
  return { x: ax1 + ctA * dxA, y: ay1 + ctA * dyA, tA: ctA, tB: clampNumber(tB, 0, 1) };
}

function buildArcLengths(points: VectorControlPoint[]): number[] {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  return cum;
}

function interpolateAtArc(points: VectorControlPoint[], cumLen: number[], s: number): VectorControlPoint {
  if (s <= 0) return { ...points[0] };
  if (s >= cumLen[cumLen.length - 1]) return { ...points[points.length - 1] };

  for (let i = 0; i < points.length - 1; i++) {
    const s0 = cumLen[i];
    const s1 = cumLen[i + 1];
    if (s <= s1 + 1e-9 && s1 > s0 + 1e-9) {
      const t = clampNumber((s - s0) / (s1 - s0), 0, 1);
      const a = points[i];
      const b = points[i + 1];
      return {
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        width: a.width + t * (b.width - a.width),
        pressure: a.pressure + t * (b.pressure - a.pressure),
      };
    }
  }
  return { ...points[points.length - 1] };
}

function slicePolylineByArc(
  stroke: VectorStroke, cumLen: number[], startS: number, endS: number,
): VectorStroke | null {
  if (endS - startS <= 1e-3) return null;
  const sliced: VectorControlPoint[] = [interpolateAtArc(stroke.points, cumLen, startS)];
  for (let i = 0; i < stroke.points.length; i++) {
    if (cumLen[i] > startS + 1e-4 && cumLen[i] < endS - 1e-4) {
      sliced.push({ ...stroke.points[i] });
    }
  }
  sliced.push(interpolateAtArc(stroke.points, cumLen, endS));
  return sliced.length >= 2 ? { ...stroke, points: sliced } : null;
}

function buildKeptStrokesFromIntervals(
  stroke: VectorStroke, cumLen: number[], removed: Array<[number, number]>,
): VectorStroke[] {
  const totalLength = cumLen[cumLen.length - 1];
  if (removed.length === 0) return [{ ...stroke }];

  const sorted = [...removed].sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    if (sorted[i][0] <= last[1] + 1e-4) {
      last[1] = Math.max(last[1], sorted[i][1]);
    } else {
      merged.push(sorted[i]);
    }
  }

  const kept: VectorStroke[] = [];
  let cursor = 0;
  for (const [rStart, rEnd] of merged) {
    const piece = slicePolylineByArc(stroke, cumLen, cursor, rStart);
    if (piece) kept.push(piece);
    cursor = Math.max(cursor, rEnd);
  }
  const tail = slicePolylineByArc(stroke, cumLen, cursor, totalLength);
  if (tail) kept.push(tail);
  return kept;
}

function eraseSegmentMode(
  stroke: VectorStroke, x: number, y: number, radius: number,
): VectorStroke[] | null {
  const pts = stroke.points;
  const keptFlags = pts.map((pt) => Math.hypot(pt.x - x, pt.y - y) > radius + Math.max(0.25, pt.width / 2));
  if (keptFlags.some((kept) => !kept)) {
    const runs: VectorStroke[] = [];
    let current: VectorControlPoint[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (keptFlags[i]) {
        current.push({ ...pts[i] });
      } else {
        if (current.length >= 2) runs.push({ ...stroke, points: current });
        current = [];
      }
    }
    if (current.length >= 2) runs.push({ ...stroke, points: current });
    return runs;
  }

  if (!strokeHitsPoint(stroke, x, y, radius)) return null;
  const cumLen = buildArcLengths(pts);
  const removed: Array<[number, number]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const info = pointToSegmentHit(x, y, pts[i], pts[i + 1], i);
    const segLen = cumLen[i + 1] - cumLen[i];
    if (info.distance <= radius + info.halfWidth && segLen > 1e-6) {
      const rEff = radius + info.halfWidth;
      const halfChord = Math.sqrt(Math.max(0, rEff * rEff - info.distance * info.distance));
      const sMid = cumLen[i] + info.t * segLen;
      removed.push([Math.max(cumLen[i], sMid - halfChord), Math.min(cumLen[i + 1], sMid + halfChord)]);
    }
  }
  return buildKeptStrokesFromIntervals(stroke, cumLen, removed);
}

function eraseIntersectionMode(
  stroke: VectorStroke, allStrokes: VectorStroke[], x: number, y: number, radius: number,
): VectorStroke[] | null {
  const pts = stroke.points;
  if (pts.length < 2) return strokeHitsPoint(stroke, x, y, radius) ? [] : null;
  const cumLen = buildArcLengths(pts);
  const totalLength = cumLen[cumLen.length - 1];
  if (totalLength <= 1e-6) return strokeHitsPoint(stroke, x, y, radius) ? [] : null;

  const hitArcs: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const info = pointToSegmentHit(x, y, pts[i], pts[i + 1], i);
    if (info.distance <= radius + info.halfWidth) {
      const tSafe = info.t <= 1e-5 ? 0.001 : info.t >= 1 - 1e-5 ? 0.999 : info.t;
      hitArcs.push(cumLen[i] + tSafe * (cumLen[i + 1] - cumLen[i]));
    }
  }
  if (hitArcs.length === 0) return null;

  const boundaries: number[] = [0, totalLength];
  for (const other of allStrokes) {
    if (other.id === stroke.id || other.points.length < 2) continue;
    for (let i = 0; i < pts.length - 1; i++) {
      const segLen = cumLen[i + 1] - cumLen[i];
      if (segLen <= 1e-9) continue;
      for (let j = 0; j < other.points.length - 1; j++) {
        const hit = intersectSegments2D(
          pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y,
          other.points[j].x, other.points[j].y, other.points[j + 1].x, other.points[j + 1].y,
        );
        if (hit) boundaries.push(cumLen[i] + hit.tA * segLen);
      }
    }
  }

  boundaries.sort((a, b) => a - b);
  const uniq = boundaries.filter((b, idx) => idx === 0 || b - boundaries[idx - 1] > 1e-5);
  const removed: Array<[number, number]> = [];
  for (const sHit of hitArcs) {
    let sPrev = 0;
    let sNext = totalLength;
    for (const b of uniq) {
      if (b < sHit - 1e-6) sPrev = b;
      else if (b > sHit + 1e-6) { sNext = b; break; }
    }
    if (sNext - sPrev > 1e-5) removed.push([sPrev, sNext]);
  }
  return buildKeptStrokesFromIntervals(stroke, cumLen, removed);
}

/** Erases vector strokes at (x, y) within radius using CSP wholeStroke, segment, or intersection mode. */
export function eraseAt(
  layer: VectorLayer, x: number, y: number, radius: number, mode: VectorEraserMode,
): { modifiedIds: string[]; removedIds: string[] } {
  const snapshot = layer.getStrokes();
  const modifiedIds: string[] = [];
  const removedIds: string[] = [];

  for (const stroke of snapshot) {
    if (mode === 'wholeStroke') {
      if (strokeHitsPoint(stroke, x, y, radius)) {
        layer.removeStroke(stroke.id);
        removedIds.push(stroke.id);
      }
      continue;
    }

    const replacements = mode === 'segment'
      ? eraseSegmentMode(stroke, x, y, radius)
      : eraseIntersectionMode(stroke, snapshot, x, y, radius);
    if (replacements === null) continue;
    if (replacements.length === 0) {
      layer.removeStroke(stroke.id);
      removedIds.push(stroke.id);
    } else {
      modifiedIds.push(...layer.splitStroke(stroke.id, replacements).map((s) => s.id));
    }
  }
  return { modifiedIds, removedIds };
}

/** Scales control point widths (clamped 0.5..200) within radius and returns adjusted point count. */
export function correctLineWidth(
  layer: VectorLayer, x: number, y: number, radius: number, scaleFactor: number,
): number {
  let adjusted = 0;
  for (const stroke of layer.getStrokes()) {
    for (const pt of stroke.points) {
      if (Math.hypot(pt.x - x, pt.y - y) <= radius) {
        pt.width = clampNumber(pt.width * scaleFactor, 0.5, 200);
        adjusted++;
      }
    }
  }
  return adjusted;
}
