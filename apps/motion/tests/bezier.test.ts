import { describe, it, expect } from 'vitest';
import { CubicBezierSolver } from '@studio/core/math/bezier';

describe('Cubic Bezier Solver (Newton-Raphson & Easing)', () => {
  it('correctly handles boundary conditions', () => {
    const solver = new CubicBezierSolver(0.42, 0.0, 0.58, 1.0);
    expect(solver.solve(0.0)).toBe(0.0);
    expect(solver.solve(1.0)).toBe(1.0);
    expect(solver.solve(-0.1)).toBe(0.0);
    expect(solver.solve(1.1)).toBe(1.0);
  });

  it('evaluates linear curve identically', () => {
    const linearSolver = new CubicBezierSolver(0.2, 0.2, 0.8, 0.8);
    expect(linearSolver.solve(0.25)).toBeCloseTo(0.25, 6);
    expect(linearSolver.solve(0.5)).toBeCloseTo(0.5, 6);
    expect(linearSolver.solve(0.75)).toBeCloseTo(0.75, 6);
  });

  it('enforces X-clamping (x1 <= 0.95, x2 >= 0.05)', () => {
    // Pass out-of-bound control point X coordinates
    const solver = new CubicBezierSolver(0.99, 0.2, 0.01, 0.8);
    expect(solver.x1).toBe(0.95);
    expect(solver.x2).toBe(0.05);

    // Negative X
    const solverNeg = new CubicBezierSolver(-0.5, 0.2, 1.5, 0.8);
    expect(solverNeg.x1).toBe(0.0);
    expect(solverNeg.x2).toBe(1.0);
  });

  it('correctly models easeIn and easeOut curves', () => {
    // easeIn: slow acceleration at start
    const easeIn = new CubicBezierSolver(0.42, 0.0, 1.0, 1.0);
    expect(easeIn.solve(0.2)).toBeLessThan(0.2);
    expect(easeIn.solve(0.5)).toBeLessThan(0.5);

    // easeOut: fast acceleration, deceleration at end
    const easeOut = new CubicBezierSolver(0.0, 0.0, 0.58, 1.0);
    expect(easeOut.solve(0.2)).toBeGreaterThan(0.2);
    expect(easeOut.solve(0.5)).toBeGreaterThan(0.5);

    // easeInOut: symmetric inflection around midpoint
    const easeInOut = new CubicBezierSolver(0.42, 0.0, 0.58, 1.0);
    expect(easeInOut.solve(0.5)).toBeCloseTo(0.5, 2);
  });

  it('handles unrestricted vertical overshoot (y > 1.0) for bounce dynamics', () => {
    // Alight Motion bounce curve with y1 = 1.56
    const bounce = new CubicBezierSolver(0.34, 1.56, 0.64, 1.0);

    // Mid-curve should significantly overshoot 1.0
    const midValue = bounce.solve(0.6);
    expect(midValue).toBeGreaterThan(1.0);
    expect(midValue).toBeLessThanOrEqual(1.4);

    // Must still settle to exactly 1.0 at boundary
    expect(bounce.solve(1.0)).toBe(1.0);
  });

  it('handles unrestricted vertical undershoot (y < 0.0) for anticipation/elastic dynamics', () => {
    // Anticipation curve pulling backward before launching forward
    const anticipation = new CubicBezierSolver(0.68, -0.55, 0.27, 1.55);

    // Initial phase should produce negative values
    const earlyValue = anticipation.solve(0.2);
    expect(earlyValue).toBeLessThan(0.0);

    // Later phase should overshoot
    const lateValue = anticipation.solve(0.8);
    expect(lateValue).toBeGreaterThan(1.0);
  });

  it('converges via bisection fallback for steep or near-zero derivative curves', () => {
    // Steep near-vertical slope in the middle
    const steep = new CubicBezierSolver(0.95, 0.0, 0.05, 1.0);
    const val = steep.solve(0.5);
    expect(typeof val).toBe('number');
    expect(Number.isFinite(val)).toBe(true);
    expect(val).toBeGreaterThan(0.0);
    expect(val).toBeLessThan(1.0);
  });
});
