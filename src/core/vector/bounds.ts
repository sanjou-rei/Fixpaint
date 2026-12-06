import { VectorPath, PathBounds } from './types';

function evaluateCubicBezier1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

function evaluateQuadBezier1D(p0: number, p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

/**
 * Computes exact bounding box for a VectorPath including Bézier curve extrema.
 */
export function computePathBounds(path: VectorPath): PathBounds {
  if (!path.commands || path.commands.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  let currentX = 0;
  let currentY = 0;
  let hasPoints = false;

  const updateBounds = (x: number, y: number) => {
    if (Number.isFinite(x) && Number.isFinite(y)) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      hasPoints = true;
    }
  };

  for (const cmd of path.commands) {
    switch (cmd.type) {
      case 'M':
      case 'L': {
        updateBounds(cmd.x, cmd.y);
        currentX = cmd.x;
        currentY = cmd.y;
        break;
      }

      case 'C': {
        // Endpoints
        updateBounds(currentX, currentY);
        updateBounds(cmd.x, cmd.y);

        // Find extrema for X coordinate
        const p0x = currentX;
        const p1x = cmd.cp1x;
        const p2x = cmd.cp2x;
        const p3x = cmd.x;

        const ax = p3x - 3 * p2x + 3 * p1x - p0x;
        const bx = 2 * (p2x - 2 * p1x + p0x);
        const cx = p1x - p0x;

        if (Math.abs(ax) < 1e-12) {
          if (Math.abs(bx) > 1e-12) {
            const t = -cx / bx;
            if (t > 0 && t < 1) {
              updateBounds(evaluateCubicBezier1D(p0x, p1x, p2x, p3x, t), currentY);
            }
          }
        } else {
          const disc = bx * bx - 4 * ax * cx;
          if (disc >= 0) {
            const sqrtDisc = Math.sqrt(disc);
            const t1 = (-bx + sqrtDisc) / (2 * ax);
            const t2 = (-bx - sqrtDisc) / (2 * ax);
            if (t1 > 0 && t1 < 1) {
              updateBounds(evaluateCubicBezier1D(p0x, p1x, p2x, p3x, t1), currentY);
            }
            if (t2 > 0 && t2 < 1) {
              updateBounds(evaluateCubicBezier1D(p0x, p1x, p2x, p3x, t2), currentY);
            }
          }
        }

        // Find extrema for Y coordinate
        const p0y = currentY;
        const p1y = cmd.cp1y;
        const p2y = cmd.cp2y;
        const p3y = cmd.y;

        const ay = p3y - 3 * p2y + 3 * p1y - p0y;
        const by = 2 * (p2y - 2 * p1y + p0y);
        const cy = p1y - p0y;

        if (Math.abs(ay) < 1e-12) {
          if (Math.abs(by) > 1e-12) {
            const t = -cy / by;
            if (t > 0 && t < 1) {
              updateBounds(currentX, evaluateCubicBezier1D(p0y, p1y, p2y, p3y, t));
            }
          }
        } else {
          const disc = by * by - 4 * ay * cy;
          if (disc >= 0) {
            const sqrtDisc = Math.sqrt(disc);
            const t1 = (-by + sqrtDisc) / (2 * ay);
            const t2 = (-by - sqrtDisc) / (2 * ay);
            if (t1 > 0 && t1 < 1) {
              updateBounds(currentX, evaluateCubicBezier1D(p0y, p1y, p2y, p3y, t1));
            }
            if (t2 > 0 && t2 < 1) {
              updateBounds(currentX, evaluateCubicBezier1D(p0y, p1y, p2y, p3y, t2));
            }
          }
        }

        currentX = cmd.x;
        currentY = cmd.y;
        break;
      }

      case 'Q': {
        // Endpoints
        updateBounds(currentX, currentY);
        updateBounds(cmd.x, cmd.y);

        // Extrema for X
        const p0x = currentX;
        const p1x = cmd.cpx;
        const p2x = cmd.x;
        const denomX = p0x - 2 * p1x + p2x;
        if (Math.abs(denomX) > 1e-12) {
          const t = (p0x - p1x) / denomX;
          if (t > 0 && t < 1) {
            updateBounds(evaluateQuadBezier1D(p0x, p1x, p2x, t), currentY);
          }
        }

        // Extrema for Y
        const p0y = currentY;
        const p1y = cmd.cpy;
        const p2y = cmd.y;
        const denomY = p0y - 2 * p1y + p2y;
        if (Math.abs(denomY) > 1e-12) {
          const t = (p0y - p1y) / denomY;
          if (t > 0 && t < 1) {
            updateBounds(currentX, evaluateQuadBezier1D(p0y, p1y, p2y, t));
          }
        }

        currentX = cmd.x;
        currentY = cmd.y;
        break;
      }

      case 'Z':
        break;
    }
  }

  if (!hasPoints) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}
