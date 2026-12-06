/**
 * Cubic Bezier Solver
 *
 * Implements a high-precision Newton-Raphson root finder with bisection fallback
 * and X-clamping for deterministic motion curve evaluation.
 *
 * Y-values are unrestricted to allow full overshoot and spring dynamics (y > 1 or y < 0).
 */
export class CubicBezierSolver {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;

  private readonly cx: number;
  private readonly bx: number;
  private readonly ax: number;

  private readonly cy: number;
  private readonly by: number;
  private readonly ay: number;

  private readonly sampleValues: Float64Array;

  constructor(x1: number, y1: number, x2: number, y2: number) {
    // X-clamping: x1 <= 0.95, x2 >= 0.05, within [0, 1] range to avoid singularities
    this.x1 = Math.max(0.0, Math.min(0.95, x1));
    this.x2 = Math.max(0.05, Math.min(1.0, x2));

    // Y values remain completely unrestricted for overshoot/spring dynamics
    this.y1 = y1;
    this.y2 = y2;

    // Polynomial coefficients: B(u) = ((a*u + b)*u + c)*u
    this.cx = 3.0 * this.x1;
    this.bx = 3.0 * (this.x2 - this.x1) - this.cx;
    this.ax = 1.0 - this.cx - this.bx;

    this.cy = 3.0 * this.y1;
    this.by = 3.0 * (this.y2 - this.y1) - this.cy;
    this.ay = 1.0 - this.cy - this.by;

    // Precompute sample table for fast root estimation (129 samples across [0, 1])
    this.sampleValues = new Float64Array(129);
    if (this.x1 !== this.y1 || this.x2 !== this.y2) {
      for (let i = 0; i < 129; ++i) {
        const u = i * (1.0 / 128.0);
        this.sampleValues[i] = ((this.ax * u + this.bx) * u + this.cx) * u;
      }
    }
  }

  private solveCurveX(t: number): number {
    const STEP = 1.0 / 128.0;

    let low = 0;
    let high = 128;
    let idx = 0;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (this.sampleValues[mid] <= t) {
        idx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    if (idx >= 128) idx = 127;

    const s0 = this.sampleValues[idx];
    const s1 = this.sampleValues[idx + 1];
    const delta = s1 - s0;
    let u = idx * STEP + (delta === 0 ? 0 : (t - s0) / delta) * STEP;

    const ax = this.ax;
    const bx = this.bx;
    const cx = this.cx;

    const d0 = (3.0 * ax * u + 2.0 * bx) * u + cx;
    if (d0 >= 0.001) {
      for (let i = 0; i < 3; i++) {
        const err = ((ax * u + bx) * u + cx) * u - t;
        if (err > -1e-7 && err < 1e-7) return u;
        const slope = (3.0 * ax * u + 2.0 * bx) * u + cx;
        if (slope > -1e-6 && slope < 1e-6) break;
        const nextU = u - err / slope;
        if (nextU < 0.0 || nextU > 1.0) break;
        u = nextU;
      }
      if (Math.abs(((ax * u + bx) * u + cx) * u - t) < 1e-7) {
        return u;
      }
    }

    if (d0 > -1e-9 && d0 < 1e-9) {
      return u;
    }

    // Binary subdivision fallback within [idx * STEP, (idx + 1) * STEP]
    let aA = idx * STEP;
    let aB = (idx + 1) * STEP;
    u = (aA + aB) * 0.5;

    for (let i = 0; i < 16; i++) {
      const err = ((ax * u + bx) * u + cx) * u - t;
      if (err > -1e-7 && err < 1e-7) return u;
      if (err > 0.0) aB = u; else aA = u;
      u = (aA + aB) * 0.5;
    }

    return u;
  }

  /**
   * Solves the cubic Bezier curve at normalized time t in [0, 1].
   * Returns the corresponding interpolated value.
   */
  solve(t: number): number {
    if (t <= 0.0) {
      return 0.0;
    }
    if (t >= 1.0) {
      return 1.0;
    }
    if (this.x1 === this.y1 && this.x2 === this.y2) {
      return t;
    }

    const u = this.solveCurveX(t);
    return ((this.ay * u + this.by) * u + this.cy) * u;
  }
}

/**
 * Functional helper for evaluating a cubic Bezier easing curve via CubicBezierSolver.
 */
export function evaluateCubicBezier(
  t: number,
  x1?: number,
  y1?: number,
  x2?: number,
  y2?: number
): number;
export function evaluateCubicBezier(
  params: [number, number, number, number],
  t: number
): number;
export function evaluateCubicBezier(
  tOrParams: number | [number, number, number, number],
  x1OrT = 0.25,
  y1 = 0.1,
  x2 = 0.25,
  y2 = 1.0
): number {
  if (Array.isArray(tOrParams)) {
    const [cx1, cy1, cx2, cy2] = tOrParams;
    return new CubicBezierSolver(cx1, cy1, cx2, cy2).solve(x1OrT);
  }
  return new CubicBezierSolver(x1OrT, y1, x2, y2).solve(tOrParams);
}
