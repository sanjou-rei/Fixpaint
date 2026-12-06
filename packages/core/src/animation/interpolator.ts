import { Vec2 } from '../math/vec2';
import { Mat3 } from '../math/mat3';
import { CubicBezierSolver } from '../math/bezier';
import {
  AnimatedProperty,
  EasingCurve,
  TransformDefinition,
  ResolvedTransform,
} from '../model/types';

const solverCache = new Map<string, CubicBezierSolver>();

function getSolver(params: [number, number, number, number]): CubicBezierSolver {
  const key = `${params[0]},${params[1]},${params[2]},${params[3]}`;
  let solver = solverCache.get(key);
  if (!solver) {
    solver = new CubicBezierSolver(params[0], params[1], params[2], params[3]);
    solverCache.set(key, solver);
  }
  return solver;
}

/**
 * Evaluates the easing factor e for normalized progress p in [0, 1].
 */
export function evaluateEasing(easing: EasingCurve | undefined, p: number): number {
  if (p <= 0.0) return 0.0;
  if (p >= 1.0) return 1.0;
  if (!easing || easing.type === 'linear') {
    return p;
  }
  if (easing.type === 'step') {
    return p >= 1.0 ? 1.0 : 0.0;
  }
  if (easing.type === 'cubicBezier') {
    const params = easing.params ?? [0.25, 0.1, 0.25, 1.0];
    const solver = getSolver(params);
    return solver.solve(p);
  }
  return p;
}

/**
 * Generic interpolator for numbers, Vec2, and arbitrary animatable values.
 */
export function interpolateValue<T>(v1: T, v2: T, progress: number): T {
  if (typeof v1 === 'number' && typeof v2 === 'number') {
    return (v1 + (v2 - v1) * progress) as unknown as T;
  }

  // Vec3 interpolation (Must precede Vec2 check to avoid dropping z coordinate)
  if (
    typeof v1 === 'object' &&
    v1 !== null &&
    'x' in v1 &&
    'y' in v1 &&
    'z' in v1 &&
    typeof v2 === 'object' &&
    v2 !== null &&
    'x' in v2 &&
    'y' in v2 &&
    'z' in v2
  ) {
    const p1 = v1 as unknown as { x: number; y: number; z: number };
    const p2 = v2 as unknown as { x: number; y: number; z: number };
    return {
      x: p1.x + (p2.x - p1.x) * progress,
      y: p1.y + (p2.y - p1.y) * progress,
      z: p1.z + (p2.z - p1.z) * progress,
    } as unknown as T;
  }

  // Vec2 interpolation
  if (
    typeof v1 === 'object' &&
    v1 !== null &&
    'x' in v1 &&
    'y' in v1 &&
    typeof v2 === 'object' &&
    v2 !== null &&
    'x' in v2 &&
    'y' in v2
  ) {
    const p1 = v1 as unknown as Vec2;
    const p2 = v2 as unknown as Vec2;
    return {
      x: p1.x + (p2.x - p1.x) * progress,
      y: p1.y + (p2.y - p1.y) * progress,
    } as unknown as T;
  }

  // String / color or discrete values
  if (typeof v1 === 'string' && typeof v2 === 'string') {
    return interpolateColor(v1, v2, progress) as unknown as T;
  }

  return progress >= 1.0 ? v2 : v1;
}

/**
 * Evaluates an AnimatedProperty at an exact frame index using Alight Motion's
 * target-keyframe easing model and boundary holding.
 */
export function interpolateProperty<T>(prop: AnimatedProperty<T>, frame: number): T {
  const keyframes = prop.keyframes;
  if (!keyframes || keyframes.length === 0) {
    return prop.value as T;
  }

  if (keyframes.length === 1) {
    return keyframes[0].value;
  }

  // Boundary holding: before first keyframe
  if (frame <= keyframes[0].frame) {
    return keyframes[0].value;
  }

  // Boundary holding: after last keyframe
  const lastKeyframe = keyframes[keyframes.length - 1];
  if (frame >= lastKeyframe.frame) {
    return lastKeyframe.value;
  }

  // Locate interval [k_i, k_{i+1}]
  for (let i = 0; i < keyframes.length - 1; i++) {
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];

    if (frame >= k0.frame && frame <= k1.frame) {
      const frameDelta = k1.frame - k0.frame;
      if (frameDelta === 0) {
        return k1.value;
      }

      const normalizedProgress = (frame - k0.frame) / frameDelta;

      // Alight Motion convention: easing on destination keyframe k1 controls the interval
      const easedProgress = evaluateEasing(k1.easing, normalizedProgress);

      return interpolateValue(k0.value, k1.value, easedProgress);
    }
  }

  return lastKeyframe.value;
}

/**
 * Evaluates full layer 2D transformation at a specific frame
 */
export function evaluateTransform(transform: TransformDefinition, frame: number): ResolvedTransform {
  const position = interpolateProperty(transform.position, frame);
  const scale = interpolateProperty(transform.scale, frame);
  const rotation = interpolateProperty(transform.rotation, frame);
  const pivot = interpolateProperty(transform.pivot, frame);
  const rawOpacity = interpolateProperty(transform.opacity, frame);

  // Clamp opacity to [0, 1]
  const opacity = Math.max(0.0, Math.min(1.0, rawOpacity));

  // Compute 2D affine transformation matrix: M = T(position) * R(rotation) * S(scale) * T(-pivot)
  const matrix = Mat3.compose(position, rotation, scale, pivot);

  return {
    position,
    scale,
    rotation,
    pivot,
    opacity,
    matrix,
  };
}

/**
 * Hex & RGBA color interpolation helper
 */
interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(str: string): RGBA | null {
  str = str.trim();
  if (str.startsWith('#')) {
    let hex = str.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length === 6) {
      const num = parseInt(hex, 16);
      return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
        a: 1.0,
      };
    }
    if (hex.length === 8) {
      const num = parseInt(hex, 16);
      return {
        r: (num >> 24) & 255,
        g: (num >> 16) & 255,
        b: (num >> 8) & 255,
        a: (num & 255) / 255,
      };
    }
  }

  const rgbaMatch = str.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1], 10),
      g: parseInt(rgbaMatch[2], 10),
      b: parseInt(rgbaMatch[3], 10),
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1.0,
    };
  }

  return null;
}

export function interpolateColor(c1: string, c2: string, progress: number): string {
  const col1 = parseColor(c1);
  const col2 = parseColor(c2);

  if (!col1 || !col2) {
    return progress >= 1.0 ? c2 : c1;
  }

  const r = Math.round(Math.max(0, Math.min(255, col1.r + (col2.r - col1.r) * progress)));
  const g = Math.round(Math.max(0, Math.min(255, col1.g + (col2.g - col1.g) * progress)));
  const b = Math.round(Math.max(0, Math.min(255, col1.b + (col2.b - col1.b) * progress)));
  const a = Math.max(0, Math.min(1, col1.a + (col2.a - col1.a) * progress));

  if (a >= 0.999) {
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}
