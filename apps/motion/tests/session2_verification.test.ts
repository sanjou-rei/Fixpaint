import { describe, it, expect } from 'vitest';
import { parseSvgPath } from '@studio/core/vector/parser';
import { interpolateVectorPath } from '@studio/core/vector/morph';
import { layoutText } from '../src/core/text/layout';
import { calculateRangeWeight } from '../src/core/text/animator';
import { computeWorldTransforms, hasCircularParenting } from '@studio/core/parenting/cascade';
import { vec2 } from '@studio/core/math/vec2';
import { LayerDefinition } from '@studio/core/model/types';

describe('Session 2 Comprehensive Verification', () => {
  it('R1: parses SVG path commands and computes interpolation', () => {
    const pathA = parseSvgPath('M 0 0 L 100 0 L 100 100 Z');
    const pathB = parseSvgPath('M 0 0 L 200 0 L 200 200 Z');
    expect(pathA.commands.length).toBeGreaterThan(0);
    expect(pathB.commands.length).toBeGreaterThan(0);

    const morphed = interpolateVectorPath(pathA, pathB, 0.5);
    expect(morphed.commands.length).toBeGreaterThan(0);
  });

  it('R2: computes typography layout and per-character animator ranges', () => {
    const layout = layoutText({
      text: 'ALIGHT',
      fontFamily: 'sans-serif',
      fontSize: 24,
      tracking: 2,
      leading: 1.2,
      align: 'center',
    });
    expect(layout.glyphs.length).toBe(6);

    const weight0 = calculateRangeWeight(0, 6, {
      id: 'anim1',
      start: 0,
      end: 0.5,
      offset: 0,
      shape: 'square',
      transform: {},
    });
    expect(weight0).toBe(1.0);
  });

  it('R3: computes hierarchical parenting world transform and detects cycles', () => {
    const parent: LayerDefinition = {
      id: 'parent',
      name: 'Parent',
      type: 'shape',
      startFrame: 0,
      endFrame: 150,
      visible: true,
      startTime: 0,
      endTime: 5,
      transform: {
        position: { value: vec2(100, 50), keyframes: [{ frame: 0, value: vec2(100, 50) }] },
        rotation: { value: 0, keyframes: [{ frame: 0, value: 0 }] },
        scale: { value: vec2(1, 1), keyframes: [{ frame: 0, value: vec2(1, 1) }] },
        pivot: { value: vec2(0, 0), keyframes: [{ frame: 0, value: vec2(0, 0) }] },
        opacity: { value: 1, keyframes: [{ frame: 0, value: 1 }] },
      },
      opacity: { value: 1, keyframes: [{ frame: 0, value: 1 }] },
      blendMode: 'normal',
      style: { fill: '#fff', stroke: '#000', strokeWidth: 1 },
    };

    const child: LayerDefinition = {
      id: 'child',
      name: 'Child',
      type: 'shape',
      parentId: 'parent',
      startFrame: 0,
      endFrame: 150,
      visible: true,
      startTime: 0,
      endTime: 5,
      transform: {
        position: { value: vec2(20, 30), keyframes: [{ frame: 0, value: vec2(20, 30) }] },
        rotation: { value: 0, keyframes: [{ frame: 0, value: 0 }] },
        scale: { value: vec2(1, 1), keyframes: [{ frame: 0, value: vec2(1, 1) }] },
        pivot: { value: vec2(0, 0), keyframes: [{ frame: 0, value: vec2(0, 0) }] },
        opacity: { value: 1, keyframes: [{ frame: 0, value: 1 }] },
      },
      opacity: { value: 1, keyframes: [{ frame: 0, value: 1 }] },
      blendMode: 'normal',
      style: { fill: '#fff', stroke: '#000', strokeWidth: 1 },
    };

    const circularLayer: LayerDefinition = {
      ...parent,
      parentId: 'child',
    };

    expect(hasCircularParenting([parent, child])).toBe(false);
    expect(hasCircularParenting([circularLayer, child])).toBe(true);

    const transforms = computeWorldTransforms([parent, child], 0);
    const childWorld = transforms.get('child')!;
    const pos = childWorld.transformPoint(vec2(0, 0));
    expect(pos.x).toBeCloseTo(120);
    expect(pos.y).toBeCloseTo(80);
  });
});
