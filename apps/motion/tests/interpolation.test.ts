import { describe, it, expect } from 'vitest';
import { vec2 } from '@studio/core/math/vec2';
import {
  interpolateProperty,
  evaluateTransform,
  interpolateColor,
} from '@studio/core/animation/interpolator';
import {
  AnimatedProperty,
  TransformDefinition,
  EasingCurve,
} from '@studio/core/model/types';
import { EASING_PRESETS } from '../src/core/animation/presets';

describe('Animation & Keyframe Interpolator', () => {
  it('returns baseline value when property has no keyframes', () => {
    const prop: AnimatedProperty<number> = { value: 42 };
    expect(interpolateProperty(prop, 0)).toBe(42);
    expect(interpolateProperty(prop, 100)).toBe(42);
  });

  it('returns single keyframe value across all frames', () => {
    const prop: AnimatedProperty<number> = {
      value: 10,
      keyframes: [{ frame: 30, value: 99 }],
    };
    expect(interpolateProperty(prop, 0)).toBe(99);
    expect(interpolateProperty(prop, 30)).toBe(99);
    expect(interpolateProperty(prop, 60)).toBe(99);
  });

  it('holds boundary values before first and after last keyframe', () => {
    const prop: AnimatedProperty<number> = {
      value: 0,
      keyframes: [
        { frame: 20, value: 100 },
        { frame: 50, value: 500 },
      ],
    };

    // Before first keyframe
    expect(interpolateProperty(prop, 0)).toBe(100);
    expect(interpolateProperty(prop, 19)).toBe(100);

    // After last keyframe
    expect(interpolateProperty(prop, 50)).toBe(500);
    expect(interpolateProperty(prop, 100)).toBe(500);
  });

  it('interpolates linearly between keyframes by default', () => {
    const prop: AnimatedProperty<number> = {
      value: 0,
      keyframes: [
        { frame: 0, value: 0 },
        { frame: 100, value: 200, easing: { type: 'linear' } },
      ],
    };

    expect(interpolateProperty(prop, 25)).toBe(50);
    expect(interpolateProperty(prop, 50)).toBe(100);
    expect(interpolateProperty(prop, 75)).toBe(150);
  });

  it('adheres to target-keyframe easing convention', () => {
    // Easing defined on destination keyframe k1 controls interval [k0, k1]
    const prop: AnimatedProperty<number> = {
      value: 0,
      keyframes: [
        { frame: 0, value: 0 },
        { frame: 100, value: 100, easing: EASING_PRESETS.easeIn },
      ],
    };

    // easeIn starts slow
    const valAtMid = interpolateProperty(prop, 50);
    expect(valAtMid).toBeLessThan(50);
  });

  it('evaluates step interpolation', () => {
    const stepEasing: EasingCurve = { type: 'step' };
    const prop: AnimatedProperty<number> = {
      value: 0,
      keyframes: [
        { frame: 0, value: 10 },
        { frame: 40, value: 50, easing: stepEasing },
      ],
    };

    expect(interpolateProperty(prop, 0)).toBe(10);
    expect(interpolateProperty(prop, 20)).toBe(10);
    expect(interpolateProperty(prop, 39)).toBe(10);
    expect(interpolateProperty(prop, 40)).toBe(50);
  });

  it('supports overshoot in animated Vec2 coordinates', () => {
    const prop: AnimatedProperty<{ x: number; y: number }> = {
      value: vec2(0, 0),
      keyframes: [
        { frame: 0, value: vec2(100, 100) },
        { frame: 60, value: vec2(200, 200), easing: EASING_PRESETS.bounce },
      ],
    };

    // During bounce easing, value should overshoot target 200
    const midVal = interpolateProperty(prop, 45);
    expect(midVal.x).toBeGreaterThan(200);
    expect(midVal.y).toBeGreaterThan(200);

    // At frame 60, settles to exact target
    const finalVal = interpolateProperty(prop, 60);
    expect(finalVal.x).toBeCloseTo(200, 5);
    expect(finalVal.y).toBeCloseTo(200, 5);
  });

  it('interpolates hex and rgba colors smoothly', () => {
    const c1 = '#000000';
    const c2 = '#ffffff';
    const mid = interpolateColor(c1, c2, 0.5);
    expect(mid).toBe('#808080');

    const rgba1 = 'rgba(0, 100, 200, 0.2)';
    const rgba2 = 'rgba(200, 100, 0, 0.8)';
    const midRgba = interpolateColor(rgba1, rgba2, 0.5);
    expect(midRgba).toContain('rgba(100, 100, 100,');
  });

  it('evaluates complete layer transform and generates affine matrix', () => {
    const transform: TransformDefinition = {
      position: {
        value: vec2(500, 500),
        keyframes: [
          { frame: 0, value: vec2(100, 100) },
          { frame: 100, value: vec2(500, 500), easing: { type: 'linear' } },
        ],
      },
      scale: {
        value: vec2(1, 1),
        keyframes: [
          { frame: 0, value: vec2(1, 1) },
          { frame: 100, value: vec2(2, 2), easing: { type: 'linear' } },
        ],
      },
      rotation: {
        value: 0,
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 100, value: Math.PI, easing: { type: 'linear' } },
        ],
      },
      pivot: { value: vec2(25, 25) },
      opacity: {
        value: 1.0,
        keyframes: [
          { frame: 0, value: 0.0 },
          { frame: 100, value: 1.0, easing: { type: 'linear' } },
        ],
      },
    };

    const resolved50 = evaluateTransform(transform, 50);
    expect(resolved50.position).toEqual({ x: 300, y: 300 });
    expect(resolved50.scale).toEqual({ x: 1.5, y: 1.5 });
    expect(resolved50.rotation).toBeCloseTo(Math.PI / 2, 5);
    expect(resolved50.opacity).toBeCloseTo(0.5, 5);

    // Transforming pivot point via matrix yields position (300, 300)
    const transformedPivot = resolved50.matrix.transformPoint(vec2(25, 25));
    expect(transformedPivot.x).toBeCloseTo(300, 4);
    expect(transformedPivot.y).toBeCloseTo(300, 4);
  });
});
