import { describe, it, expect, beforeEach } from 'vitest';
import { CanvasSpy } from '../src/core/renderer/spy';
import { createDefaultProject, createDefaultTransform, createDefaultStyle } from '@studio/core/model/defaults';
import { LayerDefinition } from '@studio/core/model/types';
import { vec2 } from '@studio/core/math/vec2';
import { Mat3 } from '@studio/core/math/mat3';

describe('Renderer & CanvasSpy (Headless Rasterizer)', () => {
  let spy: CanvasSpy;

  beforeEach(() => {
    spy = new CanvasSpy();
  });

  it('records clear operation with background color', () => {
    spy.clear('#121316');
    expect(spy.countCalls('clear')).toBe(1);
    expect(spy.getLastCall('clear')?.args.color).toBe('#121316');
  });

  it('tracks save, restore, and matrix stack correctly', () => {
    expect(spy.currentMatrix.equals(Mat3.identity())).toBe(true);

    spy.save();
    spy.applyTransform(Mat3.translation(50, 100));
    expect(spy.currentMatrix.e).toBe(50);
    expect(spy.currentMatrix.f).toBe(100);

    spy.save();
    spy.applyTransform(Mat3.scaling(2, 2));
    expect(spy.currentMatrix.a).toBe(2);

    spy.restore();
    expect(spy.currentMatrix.a).toBe(1);
    expect(spy.currentMatrix.e).toBe(50);

    spy.restore();
    expect(spy.currentMatrix.equals(Mat3.identity())).toBe(true);
  });

  it('draws vector primitives: rectangle, circle, star, polygon', () => {
    const style = createDefaultStyle({ fill: '#ff0055', stroke: '#ffffff', strokeWidth: 2 });

    spy.drawRectangle(0, 0, 100, 80, style, 10);
    expect(spy.countCalls('drawRectangle')).toBe(1);
    const rectCall = spy.getLastCall('drawRectangle');
    expect(rectCall?.args.w).toBe(100);
    expect(rectCall?.args.cornerRadius).toBe(10);

    spy.drawCircle(50, 50, 40, style);
    expect(spy.countCalls('drawCircle')).toBe(1);
    expect(spy.getLastCall('drawCircle')?.args.r).toBe(40);

    spy.drawStar(0, 0, 5, 90, 45, style);
    expect(spy.countCalls('drawStar')).toBe(1);
    expect(spy.getLastCall('drawStar')?.args.points).toBe(5);

    spy.drawPolygon(0, 0, 6, 60, style);
    expect(spy.countCalls('drawPolygon')).toBe(1);
    expect(spy.getLastCall('drawPolygon')?.args.points).toBe(6);
  });

  it('filters invisible and inactive layers during renderLayer', () => {
    const hiddenLayer: LayerDefinition = {
      id: 'l-hidden',
      name: 'Hidden',
      type: 'shape',
      startFrame: 0,
      endFrame: 100,
      visible: false, // Hidden
      transform: createDefaultTransform(),
      shape: { type: 'circle', radius: 50 },
      style: createDefaultStyle(),
    };

    spy.renderLayer(hiddenLayer, 10);
    expect(spy.countCalls('drawCircle')).toBe(0);

    const timingLayer: LayerDefinition = {
      id: 'l-timing',
      name: 'Timing',
      type: 'shape',
      startFrame: 30,
      endFrame: 60,
      visible: true,
      transform: createDefaultTransform(),
      shape: { type: 'circle', radius: 50 },
      style: createDefaultStyle(),
    };

    // Frame 10 is before startFrame 30 -> should not render
    spy.renderLayer(timingLayer, 10);
    expect(spy.countCalls('drawCircle')).toBe(0);

    // Frame 45 is inside [30, 60] -> should render
    spy.renderLayer(timingLayer, 45);
    expect(spy.countCalls('drawCircle')).toBe(1);

    // Frame 70 is after endFrame 60 -> should not render
    spy.renderLayer(timingLayer, 70);
    expect(spy.countCalls('drawCircle')).toBe(1);
  });

  it('applies layer transformation matrix to canvas before drawing', () => {
    const layer: LayerDefinition = {
      id: 'l-active',
      name: 'Active Layer',
      type: 'shape',
      startFrame: 0,
      endFrame: 100,
      visible: true,
      transform: createDefaultTransform({
        position: vec2(400, 300),
        scale: vec2(2, 2),
      }),
      shape: { type: 'rectangle', width: 80, height: 80 },
      style: createDefaultStyle(),
    };

    spy.renderLayer(layer, 0);

    const drawCall = spy.getLastCall('drawRectangle');
    expect(drawCall).toBeDefined();

    // Verify matrix state during draw operation
    expect(drawCall?.matrix.e).toBe(400); // translation X
    expect(drawCall?.matrix.f).toBe(300); // translation Y
    expect(drawCall?.matrix.a).toBe(2);   // scale X
    expect(drawCall?.matrix.d).toBe(2);   // scale Y
  });

  it('renders default project composition cleanly', () => {
    const project = createDefaultProject();
    spy.renderProjectAtFrame(project, 60);

    expect(spy.countCalls('clear')).toBe(1);
    expect(spy.getLastCall('clear')?.args.color).toBe(project.backgroundColor);

    // Project has 3 layers (circle, star, rect)
    expect(spy.countCalls('drawCircle')).toBe(1);
    expect(spy.countCalls('drawStar')).toBe(1);
    expect(spy.countCalls('drawRectangle')).toBe(1);
  });
});
