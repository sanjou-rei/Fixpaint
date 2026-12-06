import { Vec3 } from '@studio/core/camera/types';
import { Mat3 } from '@studio/core/math/mat3';
import { Vec2 } from '@studio/core/math/vec2';

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function vec3Add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vec3Sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vec3Scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function vec3Dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vec3Cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vec3LengthSq(v: Vec3): number {
  return v.x * v.x + v.y * v.y + v.z * v.z;
}

export function vec3Length(v: Vec3): number {
  return Math.sqrt(vec3LengthSq(v));
}

export function vec3Normalize(v: Vec3): Vec3 {
  const len = vec3Length(v);
  if (len < 1e-9) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function vec3Lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function vec3Equals(a: Vec3, b: Vec3, eps = 1e-6): boolean {
  return (
    Math.abs(a.x - b.x) <= eps &&
    Math.abs(a.y - b.y) <= eps &&
    Math.abs(a.z - b.z) <= eps
  );
}

/**
 * 4x4 Column-Major Transformation Matrix
 */
export class Mat4 {
  elements: number[];

  constructor(elements?: number[]) {
    this.elements = elements ? [...elements] : [
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ];
  }

  clone(): Mat4 {
    return new Mat4(this.elements);
  }

  static identity(): Mat4 {
    return new Mat4();
  }

  static translation(tx: number, ty: number, tz: number): Mat4 {
    return new Mat4([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      tx, ty, tz, 1,
    ]);
  }

  static scaling(sx: number, sy: number, sz: number): Mat4 {
    return new Mat4([
      sx, 0, 0, 0,
      0, sy, 0, 0,
      0, 0, sz, 0,
      0, 0, 0, 1,
    ]);
  }

  static rotationZ(radians: number): Mat4 {
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    return new Mat4([
      c, s, 0, 0,
      -s, c, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ]);
  }

  multiply(b: Mat4): Mat4 {
    const a = this.elements;
    const be = b.elements;
    const r = new Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        r[col * 4 + row] =
          a[row] * be[col * 4] +
          a[row + 4] * be[col * 4 + 1] +
          a[row + 8] * be[col * 4 + 2] +
          a[row + 12] * be[col * 4 + 3];
      }
    }
    return new Mat4(r);
  }

  transformPoint(p: Vec3): Vec3 {
    const m = this.elements;
    const x = p.x, y = p.y, z = p.z;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const invW = Math.abs(w) > 1e-9 ? 1.0 / w : 1.0;
    return {
      x: (m[0] * x + m[4] * y + m[8] * z + m[12]) * invW,
      y: (m[1] * x + m[5] * y + m[9] * z + m[13]) * invW,
      z: (m[2] * x + m[6] * y + m[10] * z + m[14]) * invW,
    };
  }

  static lookAt(eye: Vec3, target: Vec3, up: Vec3 = { x: 0, y: 1, z: 0 }): Mat4 {
    let f = vec3Normalize(vec3Sub(target, eye));
    if (vec3LengthSq(f) < 1e-9) f = { x: 0, y: 0, z: 1 };
    let r = vec3Normalize(vec3Cross(up, f));
    if (vec3LengthSq(r) < 1e-9) r = { x: 1, y: 0, z: 0 };
    const d = vec3Cross(f, r);

    return new Mat4([
      r.x, d.x, f.x, 0,
      r.y, d.y, f.y, 0,
      r.z, d.z, f.z, 0,
      -vec3Dot(r, eye), -vec3Dot(d, eye), -vec3Dot(f, eye), 1,
    ]);
  }

  static perspective(fovDegrees: number, aspect: number, near: number, far: number): Mat4 {
    const fovRad = (fovDegrees * Math.PI) / 180;
    const tanHalf = Math.tan(fovRad / 2);
    const sy = 1 / tanHalf;
    const sx = sy / aspect;
    const rangeInv = 1 / (far - near);
    const A = (far + near) * rangeInv;
    const B = -2 * far * near * rangeInv;

    return new Mat4([
      sx, 0, 0, 0,
      0, sy, 0, 0,
      0, 0, A, 1,
      0, 0, B, 0,
    ]);
  }

  invert(): Mat4 | null {
    const m = this.elements;
    const inv = new Array(16);
    inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
    inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
    inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
    inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
    inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
    inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
    inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
    inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
    inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
    inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
    inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
    inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
    inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
    inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
    inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
    inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];

    let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
    if (Math.abs(det) < 1e-9) return null;
    det = 1.0 / det;
    for (let i = 0; i < 16; i++) inv[i] *= det;
    return new Mat4(inv);
  }

  static toScreenMat3(p0: Vec2, px: Vec2, py: Vec2): Mat3 {
    const a = px.x - p0.x;
    const b = px.y - p0.y;
    const c = py.x - p0.x;
    const d = py.y - p0.y;
    const e = p0.x;
    const f = p0.y;
    return new Mat3([a, b, c, d, e, f, 0, 0, 1]);
  }
}
