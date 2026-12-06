import { Vec2, vec2 } from '../math/vec2';
import {
  TransformDefinition,
  StyleDefinition,
  AnimatedProperty,
  Keyframe,
} from './types';

export { EASE_BOUNCE, EASE_IN_OUT, EASE_OUT, createDefaultProject } from './defaultProject';

export function createAnimatedProperty<T>(value: T, keyframes?: Keyframe<T>[]): AnimatedProperty<T> {
  return {
    value,
    keyframes: keyframes ? [...keyframes] : undefined,
  };
}

export function createDefaultTransform(overrides?: Partial<{
  position: Vec2;
  scale: Vec2;
  rotation: number;
  pivot: Vec2;
  opacity: number;
}>): TransformDefinition {
  return {
    position: createAnimatedProperty(overrides?.position ?? vec2(0, 0)),
    scale: createAnimatedProperty(overrides?.scale ?? vec2(1, 1)),
    rotation: createAnimatedProperty(overrides?.rotation ?? 0),
    pivot: createAnimatedProperty(overrides?.pivot ?? vec2(0, 0)),
    opacity: createAnimatedProperty(overrides?.opacity ?? 1.0),
  };
}

export function createDefaultStyle(overrides?: Partial<StyleDefinition>): StyleDefinition {
  return {
    fill: overrides?.fill !== undefined ? overrides.fill : '#00f0ff',
    stroke: overrides?.stroke !== undefined ? overrides.stroke : '#ffffff',
    strokeWidth: overrides?.strokeWidth !== undefined ? overrides.strokeWidth : 2,
    lineCap: overrides?.lineCap ?? 'round',
    lineJoin: overrides?.lineJoin ?? 'round',
  };
}
