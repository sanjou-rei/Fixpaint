import { Vec2 } from '../math/vec2';
import { Mat3 } from '../math/mat3';

/**
 * Easing Curve Specification
 */
export type EasingType = 'linear' | 'step' | 'cubicBezier';

export interface EasingCurve {
  type: EasingType;
  params?: [number, number, number, number]; // [x1, y1, x2, y2]
}

/**
 * Keyframe Definition
 * Target-keyframe easing model: easing specified on keyframe k_{i+1} dictates
 * the transition interpolation curve from keyframe k_i to k_{i+1}.
 */
export interface Keyframe<T> {
  frame: number;
  time?: number; // optional timestamp in seconds
  value: T;
  easing?: EasingCurve;
}

/**
 * Animatable Property
 * Can hold a static baseline value and an optional sequence of keyframes.
 */
export interface AnimatedProperty<T> {
  value: T;
  keyframes?: Keyframe<T>[];
}

/**
 * Layer 2D Transform Properties
 */
export interface TransformDefinition {
  position: AnimatedProperty<Vec2>;
  scale: AnimatedProperty<Vec2>;
  rotation: AnimatedProperty<number>; // in radians
  pivot: AnimatedProperty<Vec2>;
  opacity: AnimatedProperty<number>; // range [0, 1]
}

/**
 * Evaluated transform at a specific frame
 */
export interface ResolvedTransform {
  position: Vec2;
  scale: Vec2;
  rotation: number;
  pivot: Vec2;
  opacity: number;
  matrix: Mat3;
}

/**
 * Styling for Vector Elements
 */
export interface StyleDefinition {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  lineCap?: CanvasLineCap;
  lineJoin?: CanvasLineJoin;
  miterLimit?: number;
  dashArray?: number[];
  dashOffset?: number;
}

/**
 * 12 Industry-Standard Alight Motion Blend Modes
 */
export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

/**
 * Matte Masking Modes
 */
export type MatteType = 'none' | 'alpha' | 'alpha-inverted' | 'luma' | 'luma-inverted';

export interface MatteDefinition {
  type: MatteType;
  matteLayerId?: string;
}
