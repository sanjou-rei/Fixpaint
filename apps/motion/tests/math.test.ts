import { describe, it, expect } from 'vitest';
import {
  vec2,
  vec2Add,
  vec2Sub,
  vec2Scale,
  vec2Multiply,
  vec2Length,
  vec2LengthSq,
  vec2Normalize,
  vec2Dot,
  vec2Cross,
  vec2Lerp,
  vec2Distance,
  vec2Equals,
  vec2Clone,
} from '@studio/core/math/vec2';
import { Mat3 } from '@studio/core/math/mat3';

describe('2D Vector Math (Vec2)', () => {
  it('creates and clones vectors', () => {
    const v = vec2(3, 4);
    expect(v.x).toBe(3);
    expect(v.y).toBe(4);

    const c = vec2Clone(v);
    expect(c).toEqual(v);
    expect(c).not.toBe(v);
  });

  it('performs vector addition and subtraction', () => {
    const a = vec2(10, 20);
    const b = vec2(3, 7);

    const sum = vec2Add(a, b);
    expect(sum).toEqual({ x: 13, y: 27 });

    const diff = vec2Sub(a, b);
    expect(diff).toEqual({ x: 7, y: 13 });
  });

  it('scales and multiplies vectors', () => {
    const v = vec2(4, -5);
    const scaled = vec2Scale(v, 2.5);
    expect(scaled).toEqual({ x: 10, y: -12.5 });

    const mult = vec2Multiply(vec2(2, 3), vec2(4, 5));
    expect(mult).toEqual({ x: 8, y: 15 });
  });

  it('calculates vector length, squared length, and normalization', () => {
    const v = vec2(3, 4);
    expect(vec2LengthSq(v)).toBe(25);
    expect(vec2Length(v)).toBe(5);

    const norm = vec2Normalize(v);
    expect(norm.x).toBeCloseTo(0.6, 6);
    expect(norm.y).toBeCloseTo(0.8, 6);
    expect(vec2Length(norm)).toBeCloseTo(1.0, 6);

    // Zero-length vector safety
    const zero = vec2Normalize(vec2(0, 0));
    expect(zero).toEqual({ x: 0, y: 0 });
  });

  it('computes dot and 2D cross products', () => {
    const a = vec2(1, 0);
    const b = vec2(0, 1);

    expect(vec2Dot(a, b)).toBe(0); // orthogonal
    expect(vec2Dot(a, a)).toBe(1);

    // 2D Cross product: a.x * b.y - a.y * b.x
    expect(vec2Cross(a, b)).toBe(1);
    expect(vec2Cross(b, a)).toBe(-1);
  });

  it('interpolates linearly (lerp) and computes distances', () => {
    const a = vec2(0, 10);
    const b = vec2(100, 50);

    const mid = vec2Lerp(a, b, 0.5);
    expect(mid).toEqual({ x: 50, y: 30 });

    const dist = vec2Distance(vec2(0, 0), vec2(6, 8));
    expect(dist).toBe(10);

    expect(vec2Equals(vec2(1.0000001, 2), vec2(1, 2), 1e-5)).toBe(true);
    expect(vec2Equals(vec2(1.1, 2), vec2(1, 2), 1e-5)).toBe(false);
  });
});

describe('3x3 2D Affine Transformation Matrix (Mat3)', () => {
  it('instantiates identity matrix', () => {
    const id = Mat3.identity();
    expect(id.elements).toEqual([1, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(id.a).toBe(1);
    expect(id.d).toBe(1);
    expect(id.e).toBe(0);
    expect(id.f).toBe(0);

    const p = id.transformPoint(vec2(42, 88));
    expect(p).toEqual({ x: 42, y: 88 });
  });

  it('creates translation matrix and translates points', () => {
    const t = Mat3.translation(50, -30);
    expect(t.a).toBe(1);
    expect(t.d).toBe(1);
    expect(t.e).toBe(50);
    expect(t.f).toBe(-30);

    const p = t.transformPoint(vec2(10, 20));
    expect(p).toEqual({ x: 60, y: -10 });
  });

  it('creates scaling matrix and scales points', () => {
    const s = Mat3.scaling(2, -3);
    const p = s.transformPoint(vec2(5, 7));
    expect(p).toEqual({ x: 10, y: -21 });
  });

  it('creates rotation matrix and rotates points', () => {
    const r = Mat3.rotation(Math.PI / 2); // 90 deg counter-clockwise
    const p = r.transformPoint(vec2(1, 0));
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(1, 6);
  });

  it('multiplies matrices with correct associativity', () => {
    const T = Mat3.translation(10, 20);
    const S = Mat3.scaling(2, 2);
    const R = Mat3.rotation(Math.PI / 4);

    // Associativity: (T * S) * R === T * (S * R)
    const m1 = T.multiply(S).multiply(R);
    const m2 = T.multiply(S.multiply(R));

    expect(m1.equals(m2)).toBe(true);

    // Transforming point with composite matrix:
    const p = vec2(5, 5);
    const pTransformed = m1.transformPoint(p);
    const pManual = T.transformPoint(S.transformPoint(R.transformPoint(p)));

    expect(pTransformed.x).toBeCloseTo(pManual.x, 5);
    expect(pTransformed.y).toBeCloseTo(pManual.y, 5);
  });

  it('composes complete transform around pivot: T(loc) * R(theta) * S(scale) * T(-pivot)', () => {
    const location = vec2(300, 400);
    const scale = vec2(2, 3);
    const rotation = Math.PI / 2;
    const pivot = vec2(50, 50);

    const composed = Mat3.compose(location, rotation, scale, pivot);

    // Critical assertion: The pivot point itself MUST land exactly on `location`
    const transformedPivot = composed.transformPoint(pivot);
    expect(transformedPivot.x).toBeCloseTo(location.x, 5);
    expect(transformedPivot.y).toBeCloseTo(location.y, 5);

    // Test a point offset from pivot: (50 + 10, 50)
    // Relative to pivot: (10, 0)
    // Scaled by (2, 3): (20, 0)
    // Rotated by 90 deg: (0, 20)
    // Added to location (300, 400): (300, 420)
    const offsetPoint = vec2(60, 50);
    const transformedOffset = composed.transformPoint(offsetPoint);
    expect(transformedOffset.x).toBeCloseTo(300, 5);
    expect(transformedOffset.y).toBeCloseTo(420, 5);
  });

  it('inverts affine matrices and handles non-invertible matrices', () => {
    const m = Mat3.compose(vec2(150, 250), 0.75, vec2(1.5, 2.0), vec2(20, 30));
    const inv = m.invert();
    expect(inv).not.toBeNull();

    if (inv) {
      const id = m.multiply(inv);
      expect(id.equals(Mat3.identity(), 1e-4)).toBe(true);

      const p = vec2(77, 99);
      const transformed = m.transformPoint(p);
      const unTransformed = inv.transformPoint(transformed);
      expect(unTransformed.x).toBeCloseTo(p.x, 4);
      expect(unTransformed.y).toBeCloseTo(p.y, 4);
    }

    // Singular matrix (zero determinant)
    const singular = new Mat3([0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(singular.invert()).toBeNull();
  });
});
