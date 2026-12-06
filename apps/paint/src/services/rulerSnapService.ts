import type { RulerConfig } from '../types/vectorAndRulerTypes';
import { clampNumber } from './vectorLayerService';

export interface Point2D {
  x: number;
  y: number;
}

function reflectAcrossAxis(
  point: Point2D,
  axis: { x1: number; y1: number; x2: number; y2: number },
): Point2D {
  const dx = axis.x2 - axis.x1;
  const dy = axis.y2 - axis.y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return { x: 2 * axis.x1 - point.x, y: point.y };
  }
  const t = ((point.x - axis.x1) * dx + (point.y - axis.y1) * dy) / lenSq;
  const fx = axis.x1 + t * dx;
  const fy = axis.y1 + t * dy;
  return { x: 2 * fx - point.x, y: 2 * fy - point.y };
}

function rotateRelative(rx: number, ry: number, angleRad: number, cx: number, cy: number): Point2D {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return {
    x: cx + rx * cos - ry * sin,
    y: cy + rx * sin + ry * cos,
  };
}

/**
 * Expands a single pointer point into symmetric, radial, or kaleidoscope points around center.
 */
export function expandSymmetryPoints(
  point: Point2D,
  config: RulerConfig,
  center: [number, number],
): Point2D[] {
  if (config.mode === 'symmetry') {
    return [point, reflectAcrossAxis(point, config.symmetryAxis)];
  }

  if (config.mode === 'radial' || config.mode === 'kaleidoscope') {
    const divisions = clampNumber(Math.round(config.divisions), 2, 16);
    const [cx, cy] = center;
    const rx = point.x - cx;
    const ry = point.y - cy;
    const step = (2 * Math.PI) / divisions;
    const results: Point2D[] = [];

    if (config.mode === 'radial') {
      for (let k = 0; k < divisions; k++) {
        results.push(rotateRelative(rx, ry, k * step, cx, cy));
      }
      return results;
    }

    // Kaleidoscope: dihedral mirror + N rotations around center
    const axDx = config.symmetryAxis.x2 - config.symmetryAxis.x1;
    const axDy = config.symmetryAxis.y2 - config.symmetryAxis.y1;
    const axLen = Math.hypot(axDx, axDy);
    const ux = axLen > 1e-9 ? axDx / axLen : 1;
    const uy = axLen > 1e-9 ? axDy / axLen : 0;
    const dotAxis = rx * ux + ry * uy;
    const mrx = 2 * dotAxis * ux - rx;
    const mry = 2 * dotAxis * uy - ry;

    for (let k = 0; k < divisions; k++) {
      const theta = k * step;
      results.push(rotateRelative(rx, ry, theta, cx, cy));
      results.push(rotateRelative(mrx, mry, theta, cx, cy));
    }
    return results;
  }

  return [point];
}

/**
 * Snaps a drag vector (start -> current) onto the closest perspective vanishing-point or axis ray.
 */
export function snapToPerspective(
  start: Point2D,
  current: Point2D,
  config: RulerConfig,
): Point2D {
  if (
    config.mode !== 'perspective1' &&
    config.mode !== 'perspective2' &&
    config.mode !== 'perspective3'
  ) {
    return current;
  }

  const vx = current.x - start.x;
  const vy = current.y - start.y;
  const vLen = Math.hypot(vx, vy);
  if (vLen < 1e-9) return current;

  const vpCount = config.mode === 'perspective1' ? 1 : config.mode === 'perspective2' ? 2 : 3;
  const candidates: Array<[number, number]> = [];

  for (const vp of config.vanishingPoints.slice(0, vpCount)) {
    const dx = vp[0] - start.x;
    const dy = vp[1] - start.y;
    const len = Math.hypot(dx, dy);
    if (len > 1e-9) {
      candidates.push([dx / len, dy / len]);
    }
  }

  if (config.mode === 'perspective1') {
    candidates.push([1, 0], [0, 1]);
  } else if (config.mode === 'perspective2') {
    candidates.push([0, 1]);
  }

  if (candidates.length === 0) return current;

  const ux = vx / vLen;
  const uy = vy / vLen;
  let bestAxis = candidates[0];
  let bestDot = -1;

  for (const axis of candidates) {
    const score = Math.abs(ux * axis[0] + uy * axis[1]);
    if (score > bestDot) {
      bestDot = score;
      bestAxis = axis;
    }
  }

  const t = vx * bestAxis[0] + vy * bestAxis[1];
  return {
    x: start.x + t * bestAxis[0],
    y: start.y + t * bestAxis[1],
  };
}

/**
 * Applies active ruler snapping (perspective or symmetry/radial/kaleidoscope)
 * to a stroke segment, returning one or more stroke point branches to stamp.
 */
export function applyRulerToStrokePoints<T extends { x: number; y: number }>(
  points: ReadonlyArray<T>,
  origin: { x: number; y: number } | null,
  config: RulerConfig | null,
  canvasWidth: number,
  canvasHeight: number
): T[][] {
  if (!config || config.mode === 'none' || points.length === 0) return [Array.from(points)];
  if (config.mode === 'perspective1' || config.mode === 'perspective2' || config.mode === 'perspective3') {
    const start = origin ?? points[0];
    return [points.map((pt) => ({ ...pt, ...snapToPerspective(start, pt, config) }))];
  }
  const center: [number, number] = [canvasWidth / 2, canvasHeight / 2];
  const expanded = points.map((pt) => expandSymmetryPoints(pt, config, center));
  const branchCount = expanded[0]?.length ?? 1;
  const branches: T[][] = [];
  for (let b = 0; b < branchCount; b++) {
    branches.push(points.map((pt, i) => ({ ...pt, x: expanded[i][b].x, y: expanded[i][b].y })));
  }
  return branches;
}
