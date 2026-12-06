import type { QuickShapeResult } from '../types/brushEngineTypes';
import type { StylusPoint } from '../types/inputAndCanvasTypes';

export const QUICKSHAPE_HOLD_MS = 450;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);

function pointLineDistance(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const lenSq = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (lenSq <= 1e-8) return dist(p, a);
  return Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / Math.sqrt(lenSq);
}

function rdpSimplify(pts: ReadonlyArray<StylusPoint>, epsilon: number): StylusPoint[] {
  if (pts.length <= 2) return pts.map((p) => ({ ...p }));
  let maxDist = 0;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointLineDistance(pts[i], first, last);
    if (d > maxDist) { maxDist = d; maxIdx = i; }
  }
  if (maxDist > epsilon) {
    return [...rdpSimplify(pts.slice(0, maxIdx + 1), epsilon).slice(0, -1), ...rdpSimplify(pts.slice(maxIdx), epsilon)];
  }
  return [{ ...first }, { ...last }];
}

function snapAngle15Deg(a: { x: number; y: number }, b: { x: number; y: number }): [number, number] {
  const step = Math.PI / 12;
  const snapped = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / step) * step;
  const len = dist(a, b);
  return [a.x + Math.cos(snapped) * len, a.y + Math.sin(snapped) * len];
}

function tryDetectClosedShape(pts: ReadonlyArray<StylusPoint>, diag: number, constrained: boolean): QuickShapeResult {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  let rx = Math.max(1, (maxX - minX) * 0.5);
  let ry = Math.max(1, (maxY - minY) * 0.5);

  let ellipseErr = 0;
  for (const p of pts) ellipseErr += Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1);
  ellipseErr /= pts.length;

  const simplified = [...rdpSimplify(pts.slice(0, -1), Math.max(4, diag * 0.06))];
  if (simplified.length > 3 && dist(simplified[0], simplified[simplified.length - 1]) <= Math.max(diag * 0.2, 16)) {
    simplified.pop();
  }
  let polyErr = 1;
  if (simplified.length >= 3 && simplified.length <= 8) {
    let sum = 0;
    for (const p of pts) {
      let minSeg = Infinity;
      for (let i = 0; i < simplified.length; i++) {
        minSeg = Math.min(minSeg, pointLineDistance(p, simplified[i], simplified[(i + 1) % simplified.length]));
      }
      sum += minSeg;
    }
    polyErr = sum / (pts.length * Math.max(1, diag));
  }

  if (ellipseErr <= 0.16 && ellipseErr <= polyErr * 1.4) {
    if (constrained) { const r = (rx + ry) * 0.5; rx = r; ry = r; }
    return { kind: 'ellipse', cx, cy, rx, ry, rotation: 0 };
  }
  if (simplified.length >= 3 && simplified.length <= 6 && polyErr <= 0.075) {
    if (simplified.length === 4 && constrained) {
      const half = Math.max(maxX - minX, maxY - minY) * 0.5;
      return { kind: 'polygon', vertices: [[cx - half, cy - half], [cx + half, cy - half], [cx + half, cy + half], [cx - half, cy + half]] };
    }
    return { kind: 'polygon', vertices: simplified.map((p) => [p.x, p.y]) };
  }
  return null;
}

export function detectQuickShape(points: ReadonlyArray<StylusPoint>, holdDurationMs: number, constrained = false): QuickShapeResult {
  if (!Number.isFinite(holdDurationMs) || holdDurationMs < QUICKSHAPE_HOLD_MS || points.length < 2) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += dist(points[i - 1], p);
  }
  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (pathLen < 6 || diag < 4) return null;

  const start = points[0];
  const end = points[points.length - 1];
  if (points.length >= 8 && dist(start, end) <= Math.max(diag * 0.24, pathLen * 0.14)) {
    const closed = tryDetectClosedShape(points, diag, constrained);
    if (closed) return closed;
  }

  const chord = dist(start, end);
  if (chord >= 6) {
    let maxPerp = 0, signFlips = 0, lastSign = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      const cross = (end.x - start.x) * (p.y - start.y) - (end.y - start.y) * (p.x - start.x);
      maxPerp = Math.max(maxPerp, Math.abs(cross) / chord);
      const s = cross > 1e-3 ? 1 : cross < -1e-3 ? -1 : 0;
      if (s !== 0) { if (lastSign !== 0 && s !== lastSign) signFlips++; lastSign = s; }
    }
    if (maxPerp <= chord * 0.085 && pathLen <= chord * 1.18) {
      return { kind: 'line', start: [start.x, start.y], end: constrained ? snapAngle15Deg(start, end) : [end.x, end.y] };
    }
    if (signFlips <= 2 && pathLen <= chord * 2.2) {
      const mid = points[Math.floor(points.length * 0.5)];
      return { kind: 'arc', start: [start.x, start.y], control: [2 * mid.x - 0.5 * (start.x + end.x), 2 * mid.y - 0.5 * (start.y + end.y)], end: [end.x, end.y] };
    }
  }
  return null;
}

export function resampleQuickShape(shape: Exclude<QuickShapeResult, null>, sampleCount = 32, basePressure = 0.75): StylusPoint[] {
  const n = Math.max(2, Math.floor(sampleCount));
  const p = Math.max(0.05, Math.min(1, basePressure));
  const pt = (x: number, y: number, idx: number): StylusPoint => ({ x, y, pressure: p, tiltX: 0, tiltY: 0, timestamp: idx * 8 });
  const out: StylusPoint[] = [];

  if (shape.kind === 'line') {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      out.push(pt(shape.start[0] + (shape.end[0] - shape.start[0]) * t, shape.start[1] + (shape.end[1] - shape.start[1]) * t, i));
    }
    return out;
  }
  if (shape.kind === 'arc') {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), u = 1 - t;
      out.push(pt(u * u * shape.start[0] + 2 * u * t * shape.control[0] + t * t * shape.end[0], u * u * shape.start[1] + 2 * u * t * shape.control[1] + t * t * shape.end[1], i));
    }
    return out;
  }
  if (shape.kind === 'ellipse') {
    const cosR = Math.cos(shape.rotation), sinR = Math.sin(shape.rotation);
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * Math.PI * 2;
      const lx = Math.cos(a) * shape.rx, ly = Math.sin(a) * shape.ry;
      out.push(pt(shape.cx + lx * cosR - ly * sinR, shape.cy + lx * sinR + ly * cosR, i));
    }
    return out;
  }
  const verts = shape.vertices;
  if (verts.length < 2) return [];
  const perEdge = Math.max(2, Math.floor(n / verts.length));
  for (let e = 0; e < verts.length; e++) {
    const a = verts[e], b = verts[(e + 1) % verts.length];
    for (let j = 0; j < perEdge; j++) {
      const t = j / perEdge;
      out.push(pt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, out.length));
    }
  }
  out.push(pt(verts[0][0], verts[0][1], out.length));
  return out;
}
