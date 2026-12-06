import { describe, it, expect } from 'vitest';
import {
  vec2,
  vec2Add,
  vec2Sub,
  vec2Length,
  vec2Normalize,
  vec2Cross,
} from '@studio/core/math/vec2';
import { Mat3 } from '@studio/core/math/mat3';
import { CubicBezierSolver } from '@studio/core/math/bezier';
import {
  interpolateProperty,
  evaluateTransform,
} from '@studio/core/animation/interpolator';
import { AnimatedProperty, TransformDefinition } from '@studio/core/model/types';

describe('Adversarial Bézier Solver Stress Tests', () => {
  it('handles near-vertical slopes and extreme control points without NaN or infinite loops', () => {
    // Near-vertical at start: x1 = 0.0, x2 = 0.05
    const steepStart = new CubicBezierSolver(0.0, 1.0, 0.05, 0.0);
    expect(steepStart.x1).toBe(0.0);
    expect(steepStart.x2).toBe(0.05);

    // Near-vertical at end: x1 = 0.95, x2 = 1.0
    const steepEnd = new CubicBezierSolver(0.95, 1.0, 1.0, 0.0);
    expect(steepEnd.x1).toBe(0.95);
    expect(steepEnd.x2).toBe(1.0);

    // Maximum S-curve inflection where derivative nears zero: x1 = 0.95, x2 = 0.05
    const maxInflection = new CubicBezierSolver(0.95, 0.0, 0.05, 1.0);
    expect(maxInflection.x1).toBe(0.95);
    expect(maxInflection.x2).toBe(0.05);

    // Test a fine-grained grid of t values across all 3 adversarial curves
    const solvers = [steepStart, steepEnd, maxInflection];
    const testPoints = [
      0.000001, 0.00001, 0.0001, 0.001, 0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99,
      0.999, 0.9999, 0.999999,
    ];

    for (const solver of solvers) {
      for (const t of testPoints) {
        const val = solver.solve(t);
        expect(Number.isFinite(val)).toBe(true);
        expect(Number.isNaN(val)).toBe(false);
      }
    }
  });

  it('clamps extreme out-of-range control points reliably', () => {
    // Negative and massive x coordinates
    const extremeX = new CubicBezierSolver(-999.0, 2.0, 999.0, -1.0);
    expect(extremeX.x1).toBe(0.0); // clamped to min 0.0
    expect(extremeX.x2).toBe(1.0); // clamped to max 1.0

    // Reverse orientation exceeding clamps
    const invertedX = new CubicBezierSolver(1.5, 0.5, -0.5, 0.5);
    expect(invertedX.x1).toBe(0.95); // clamped to max 0.95
    expect(invertedX.x2).toBe(0.05); // clamped to min 0.05

    // Verify solver executes cleanly
    const res = invertedX.solve(0.5);
    expect(Number.isFinite(res)).toBe(true);
    expect(Number.isNaN(res)).toBe(false);
  });

  it('handles massive vertical overshoot and undershoot dynamics (y > 1.0 and y < 0.0)', () => {
    // Wild overshoot: y1 = 5.0, y2 = -5.0
    const wildOvershoot = new CubicBezierSolver(0.2, 5.0, 0.8, -5.0);
    expect(wildOvershoot.solve(0.0)).toBe(0.0);
    expect(wildOvershoot.solve(1.0)).toBe(1.0);

    const valEarly = wildOvershoot.solve(0.25);
    const valLate = wildOvershoot.solve(0.75);

    expect(Number.isFinite(valEarly)).toBe(true);
    expect(Number.isFinite(valLate)).toBe(true);
    // Early should overshoot significantly (> 1.0)
    expect(valEarly).toBeGreaterThan(1.0);
    // Late should undershoot significantly (< 0.0)
    expect(valLate).toBeLessThan(0.0);

    // Super massive overshoot: y1 = 50.0, y2 = 50.0
    const massive = new CubicBezierSolver(0.5, 50.0, 0.5, 50.0);
    const midVal = massive.solve(0.5);
    expect(Number.isFinite(midVal)).toBe(true);
    expect(midVal).toBeGreaterThan(30.0);
    // Boundary integrity must strictly hold
    expect(massive.solve(0.0)).toBe(0.0);
    expect(massive.solve(1.0)).toBe(1.0);
  });

  it('handles normalized time boundary conditions and out-of-bounds t inputs', () => {
    const solver = new CubicBezierSolver(0.25, 0.1, 0.25, 1.0);

    // Exact boundaries
    expect(solver.solve(0.0)).toBe(0.0);
    expect(solver.solve(1.0)).toBe(1.0);

    // Negative out-of-bounds
    expect(solver.solve(-0.0)).toBe(0.0);
    expect(solver.solve(-0.0001)).toBe(0.0);
    expect(solver.solve(-100.0)).toBe(0.0);
    expect(solver.solve(-Infinity)).toBe(0.0);

    // Positive out-of-bounds
    expect(solver.solve(1.0001)).toBe(1.0);
    expect(solver.solve(100.0)).toBe(1.0);
    expect(solver.solve(Infinity)).toBe(1.0);

    // Infinitesimal steps
    const nearZero = solver.solve(1e-12);
    expect(nearZero).toBeGreaterThanOrEqual(0.0);
    expect(nearZero).toBeLessThan(0.01);

    const nearOne = solver.solve(1.0 - 1e-12);
    expect(nearOne).toBeLessThanOrEqual(1.0);
    expect(nearOne).toBeGreaterThan(0.99);
  });

  it('verifies exact linear identity shortcut invariance', () => {
    // When x1 === y1 and x2 === y2, curve is identical to y = t
    const linearPairs = [
      [0.1, 0.1, 0.9, 0.9],
      [0.25, 0.25, 0.75, 0.75],
      [0.0, 0.0, 1.0, 1.0],
      [0.5, 0.5, 0.5, 0.5],
    ];

    for (const [x1, y1, x2, y2] of linearPairs) {
      const solver = new CubicBezierSolver(x1, y1, x2, y2);
      for (let t = 0.0; t <= 1.0; t += 0.1) {
        expect(solver.solve(t)).toBeCloseTo(t, 10);
      }
    }
  });

  it('stress tests Bézier solver throughput and stability over 100,000 iterations', () => {
    const start = performance.now();
    const solver = new CubicBezierSolver(0.95, 5.0, 0.05, -5.0);

    let accumulator = 0;
    const iterations = 100_000;
    for (let i = 0; i < iterations; i++) {
      const t = (i % 1000) / 1000;
      accumulator += solver.solve(t);
    }

    const elapsed = performance.now() - start;
    expect(Number.isFinite(accumulator)).toBe(true);
    // 100k solves must complete within 500ms on modern CPU
    expect(elapsed).toBeLessThan(500);
  });
});

describe('Adversarial Matrix Algebra (Mat3) Stress Tests', () => {
  it('safely handles singular / non-invertible matrices without throwing or NaN', () => {
    // Scale factor 0 in X
    const zeroScaleX = Mat3.scaling(0, 2);
    expect(zeroScaleX.invert()).toBeNull();

    // Scale factor 0 in Y
    const zeroScaleY = Mat3.scaling(3, 0);
    expect(zeroScaleY.invert()).toBeNull();

    // Scale factor 0 in both axes
    const zeroScaleBoth = Mat3.scaling(0, 0);
    expect(zeroScaleBoth.invert()).toBeNull();

    // Zero scale with translation and rotation
    const composedZero = Mat3.compose(vec2(100, 200), Math.PI / 3, vec2(0, 0), vec2(50, 50));
    expect(composedZero.invert()).toBeNull();

    // Linear dependence: row2 is 2x row1 (det = 2*6 - 4*3 = 0)
    const linearlyDependent = new Mat3([2, 4, 3, 6, 10, 20, 0, 0, 1]);
    expect(linearlyDependent.invert()).toBeNull();

    // Near-singular matrix with determinant below epsilon (1e-10 < 1e-9)
    const nearSingular = new Mat3([1e-5, 0, 0, 1e-5, 0, 0, 0, 0, 1]); // det = 1e-10
    expect(nearSingular.invert()).toBeNull();

    // Point transformation through singular matrix must remain finite and valid
    const collapsedPt = composedZero.transformPoint(vec2(999, -888));
    expect(collapsedPt.x).toBeCloseTo(100, 5);
    expect(collapsedPt.y).toBeCloseTo(200, 5);
  });

  it('resists floating point blowup under extreme coordinates and massive rotations', () => {
    const extremeLoc = vec2(10_000_000, -10_000_000);
    const extremePivot = vec2(5_000_000, -5_000_000);
    const extremeScale = vec2(1000, 1000);
    const massiveRotation = 1000 * Math.PI; // 500 full revolutions

    const mat = Mat3.compose(extremeLoc, massiveRotation, extremeScale, extremePivot);

    // Check all elements are finite
    for (const el of mat.elements) {
      expect(Number.isFinite(el)).toBe(true);
      expect(Number.isNaN(el)).toBe(false);
    }

    // Pivot must still project precisely to location
    const projectedPivot = mat.transformPoint(extremePivot);
    expect(projectedPivot.x).toBeCloseTo(extremeLoc.x, 2);
    expect(projectedPivot.y).toBeCloseTo(extremeLoc.y, 2);

    // Transforming an offset point
    const testPoint = vec2(5_000_001, -5_000_000); // 1 unit right of pivot
    const projected = mat.transformPoint(testPoint);
    expect(Number.isFinite(projected.x)).toBe(true);
    expect(Number.isFinite(projected.y)).toBe(true);

    // Since rotation is 1000*PI (even multiple of PI), cos(1000*PI) = 1, sin(1000*PI) = 0
    // Offset is 1 * scale(1000) = 1000 right of location
    expect(projected.x).toBeCloseTo(extremeLoc.x + 1000, 2);
    expect(projected.y).toBeCloseTo(extremeLoc.y, 2);
  });

  it('strictly enforces transform composition order: T(loc) * R(theta) * S(scale) * T(-pivot)', () => {
    const loc = vec2(400, 300);
    const rot = Math.PI / 4; // 45 deg
    const scale = vec2(2.0, 0.5); // Non-uniform scale
    const pivot = vec2(50, 100);

    const composed = Mat3.compose(loc, rot, scale, pivot);

    // Algebraic manual step-by-step ground truth
    const testPt = vec2(120, 160);

    // Step 1: Translate by -pivot
    const p1 = vec2Sub(testPt, pivot); // (70, 60)

    // Step 2: Scale
    const p2 = vec2(p1.x * scale.x, p1.y * scale.y); // (140, 30)

    // Step 3: Rotate by rot
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const p3 = vec2(cosR * p2.x - sinR * p2.y, sinR * p2.x + cosR * p2.y);

    // Step 4: Translate by loc
    const pExpected = vec2Add(p3, loc);

    const pActual = composed.transformPoint(testPt);
    expect(pActual.x).toBeCloseTo(pExpected.x, 6);
    expect(pActual.y).toBeCloseTo(pExpected.y, 6);

    // Counter-example test: Swapped order (e.g. S * R instead of R * S) must FAIL
    const badComposed = Mat3.translation(loc.x, loc.y)
      .multiply(Mat3.scaling(scale.x, scale.y)) // Scaled before rotation
      .multiply(Mat3.rotation(rot))
      .multiply(Mat3.translation(-pivot.x, -pivot.y));

    const pBad = badComposed.transformPoint(testPt);
    // Because scale is non-uniform (2.0 vs 0.5), R*S != S*R
    expect(Math.abs(pBad.x - pActual.x)).toBeGreaterThan(1.0);
  });

  it('verifies matrix inversion identity: M * M^-1 === Identity', () => {
    const matrices = [
      Mat3.compose(vec2(100, -200), 1.2, vec2(3, 4), vec2(25, -50)),
      Mat3.compose(vec2(-999, 888), -2.5, vec2(0.2, 5.0), vec2(0, 0)),
      Mat3.compose(vec2(0, 0), Math.PI / 6, vec2(1, 1), vec2(100, 100)),
    ];

    for (const m of matrices) {
      const inv = m.invert();
      expect(inv).not.toBeNull();
      if (inv) {
        const prod1 = m.multiply(inv);
        const prod2 = inv.multiply(m);

        expect(prod1.equals(Mat3.identity(), 1e-4)).toBe(true);
        expect(prod2.equals(Mat3.identity(), 1e-4)).toBe(true);
      }
    }
  });

  it('safely handles Vec2 extreme vectors and sub-epsilon normalization', () => {
    // Normalization of zero vector
    expect(vec2Normalize(vec2(0, 0))).toEqual({ x: 0, y: 0 });

    // Normalization of sub-epsilon vector (< 1e-9)
    expect(vec2Normalize(vec2(1e-12, 1e-12))).toEqual({ x: 0, y: 0 });

    // Normalization of valid tiny vector
    const tiny = vec2Normalize(vec2(1e-4, 1e-4));
    expect(vec2Length(tiny)).toBeCloseTo(1.0, 6);

    // 2D Cross product anti-symmetry: a x b === -(b x a)
    const v1 = vec2(12.34, -56.78);
    const v2 = vec2(-90.12, 34.56);
    expect(vec2Cross(v1, v2)).toBeCloseTo(-vec2Cross(v2, v1), 8);
  });
});

describe('Cross-Engine Stress Tests (Keyframe Interpolator with Extreme Easing)', () => {
  it('interpolates properties with extreme cubic bezier bounce easing without failure', () => {
    const prop: AnimatedProperty<number> = {
      value: 0,
      keyframes: [
        {
          frame: 0,
          value: 100,
        },
        {
          frame: 60,
          value: 500,
          // Extreme bounce overshoot: y1 = 4.0, y2 = -2.0
          easing: {
            type: 'cubicBezier',
            params: [0.1, 4.0, 0.9, -2.0],
          },
        },
      ],
    };

    // Frame 0 must be 100
    expect(interpolateProperty(prop, 0)).toBe(100);
    // Frame 60 must be 500
    expect(interpolateProperty(prop, 60)).toBe(500);

    // Mid-interval values must overshoot 500
    let maxVal = -Infinity;
    for (let f = 0; f <= 60; f++) {
      const v = interpolateProperty(prop, f);
      expect(Number.isFinite(v)).toBe(true);
      expect(Number.isNaN(v)).toBe(false);
      if (v > maxVal) maxVal = v;
    }

    expect(maxVal).toBeGreaterThan(600); // Proves overshoot was preserved
  });

  it('evaluates transform with singular scale (0, 0) gracefully without crashing', () => {
    const singularTransform: TransformDefinition = {
      position: { value: { x: 250, y: 350 } },
      scale: { value: { x: 0, y: 0 } }, // Singular scale
      rotation: { value: 0.5 },
      pivot: { value: { x: 50, y: 50 } },
      opacity: { value: 1.0 },
    };

    const resolved = evaluateTransform(singularTransform, 10);
    expect(resolved.matrix).toBeDefined();

    // Any point transformed must collapse to position (250, 350)
    const transformed = resolved.matrix.transformPoint(vec2(1000, 2000));
    expect(transformed.x).toBeCloseTo(250, 5);
    expect(transformed.y).toBeCloseTo(350, 5);

    // Inverting singular matrix returns null
    expect(resolved.matrix.invert()).toBeNull();
  });

  it('stress tests randomized curve fuzzing generator (50,000 evaluations)', () => {
    // Fuzz 1,000 randomized Bézier curves with extreme parameters
    for (let c = 0; c < 1000; c++) {
      const x1 = (Math.random() - 0.5) * 4; // [-2, 2]
      const y1 = (Math.random() - 0.5) * 20; // [-10, 10]
      const x2 = (Math.random() - 0.5) * 4; // [-2, 2]
      const y2 = (Math.random() - 0.5) * 20; // [-10, 10]

      const solver = new CubicBezierSolver(x1, y1, x2, y2);

      // Verify clamped internal control points
      expect(solver.x1).toBeGreaterThanOrEqual(0.0);
      expect(solver.x1).toBeLessThanOrEqual(0.95);
      expect(solver.x2).toBeGreaterThanOrEqual(0.05);
      expect(solver.x2).toBeLessThanOrEqual(1.0);

      // Evaluate 50 random t values per curve
      for (let j = 0; j < 50; j++) {
        const t = Math.random();
        const val = solver.solve(t);
        expect(Number.isFinite(val)).toBe(true);
        expect(Number.isNaN(val)).toBe(false);
      }
    }
  });

  it('supports negative scale factors (reflection / mirror transforms) with valid inverse', () => {
    // Horizontal mirror (scaleX = -1, scaleY = 1)
    const mirrorX = Mat3.compose(vec2(100, 100), 0, vec2(-1, 1), vec2(0, 0));
    const pOrig = vec2(25, 40);
    const pMirrored = mirrorX.transformPoint(pOrig);

    // X should be mirrored across origin: 100 + (-25) = 75
    expect(pMirrored.x).toBeCloseTo(75, 5);
    expect(pMirrored.y).toBeCloseTo(140, 5);

    // Inversion of reflection matrix
    const invMirror = mirrorX.invert();
    expect(invMirror).not.toBeNull();
    if (invMirror) {
      const unMirrored = invMirror.transformPoint(pMirrored);
      expect(unMirrored.x).toBeCloseTo(pOrig.x, 5);
      expect(unMirrored.y).toBeCloseTo(pOrig.y, 5);

      const id = mirrorX.multiply(invMirror);
      expect(id.equals(Mat3.identity(), 1e-4)).toBe(true);
    }

    // Both axes mirrored with rotation
    const dualMirror = Mat3.compose(vec2(-50, -50), Math.PI / 3, vec2(-2, -3), vec2(10, 10));
    const invDual = dualMirror.invert();
    expect(invDual).not.toBeNull();
    if (invDual) {
      const id2 = dualMirror.multiply(invDual);
      expect(id2.equals(Mat3.identity(), 1e-4)).toBe(true);
    }
  });
});
