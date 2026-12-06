import { Vec2 } from './vec2';

/**
 * 3x3 2D Affine Transformation Matrix
 *
 * Representation:
 * [ a, b, c, d, e, f, 0, 0, 1 ]
 *
 * Corresponding to the affine matrix:
 * | a  c  e |
 * | b  d  f |
 * | 0  0  1 |
 *
 * Where:
 * x' = a * x + c * y + e
 * y' = b * x + d * y + f
 *
 * Direct match with HTML5 Canvas 2D setTransform(a, b, c, d, e, f).
 */
export class Mat3 {
  elements: [number, number, number, number, number, number, number, number, number];

  constructor(
    elements: [number, number, number, number, number, number, number, number, number] = [
      1, 0, 0, 1, 0, 0, 0, 0, 1,
    ]
  ) {
    this.elements = [...elements] as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
  }

  get a(): number {
    return this.elements[0];
  }
  get b(): number {
    return this.elements[1];
  }
  get c(): number {
    return this.elements[2];
  }
  get d(): number {
    return this.elements[3];
  }
  get e(): number {
    return this.elements[4];
  }
  get f(): number {
    return this.elements[5];
  }

  static identity(): Mat3 {
    return new Mat3([1, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  static translation(tx: number, ty: number): Mat3 {
    return new Mat3([1, 0, 0, 1, tx, ty, 0, 0, 1]);
  }

  static rotation(radians: number): Mat3 {
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return new Mat3([cos, sin, -sin, cos, 0, 0, 0, 0, 1]);
  }

  static scaling(sx: number, sy: number): Mat3 {
    return new Mat3([sx, 0, 0, sy, 0, 0, 0, 0, 1]);
  }

  /**
   * Multiplies this matrix with another matrix: this * other.
   * Applying result to point p yields this * (other * p).
   */
  multiply(other: Mat3): Mat3 {
    const a1 = this.elements[0];
    const b1 = this.elements[1];
    const c1 = this.elements[2];
    const d1 = this.elements[3];
    const e1 = this.elements[4];
    const f1 = this.elements[5];

    const a2 = other.elements[0];
    const b2 = other.elements[1];
    const c2 = other.elements[2];
    const d2 = other.elements[3];
    const e2 = other.elements[4];
    const f2 = other.elements[5];

    return new Mat3([
      a1 * a2 + c1 * b2,
      b1 * a2 + d1 * b2,
      a1 * c2 + c1 * d2,
      b1 * c2 + d1 * d2,
      a1 * e2 + c1 * f2 + e1,
      b1 * e2 + d1 * f2 + f1,
      0,
      0,
      1,
    ]);
  }

  transformPoint(p: Vec2): Vec2 {
    const a = this.elements[0];
    const b = this.elements[1];
    const c = this.elements[2];
    const d = this.elements[3];
    const e = this.elements[4];
    const f = this.elements[5];

    return {
      x: a * p.x + c * p.y + e,
      y: b * p.x + d * p.y + f,
    };
  }

  /**
   * Composes a complete 2D transformation matrix with pivot offset:
   * M = T(location) * R(rotationRad) * S(scale) * T(-pivot)
   */
  static compose(location: Vec2, rotationRad: number, scale: Vec2, pivot: Vec2): Mat3 {
    const tLoc = Mat3.translation(location.x, location.y);
    const rot = Mat3.rotation(rotationRad);
    const scl = Mat3.scaling(scale.x, scale.y);
    const tPiv = Mat3.translation(-pivot.x, -pivot.y);

    return tLoc.multiply(rot).multiply(scl).multiply(tPiv);
  }

  invert(): Mat3 | null {
    const a = this.elements[0];
    const b = this.elements[1];
    const c = this.elements[2];
    const d = this.elements[3];
    const e = this.elements[4];
    const f = this.elements[5];

    const det = a * d - b * c;
    if (Math.abs(det) < 1e-9) {
      return null;
    }

    const invDet = 1.0 / det;
    return new Mat3([
      d * invDet,
      -b * invDet,
      -c * invDet,
      a * invDet,
      (c * f - d * e) * invDet,
      (b * e - a * f) * invDet,
      0,
      0,
      1,
    ]);
  }

  clone(): Mat3 {
    return new Mat3(this.elements);
  }

  equals(other: Mat3, epsilon = 1e-6): boolean {
    for (let i = 0; i < 9; i++) {
      if (Math.abs(this.elements[i] - other.elements[i]) > epsilon) {
        return false;
      }
    }
    return true;
  }
}
