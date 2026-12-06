import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  CanvasSpy,
  Canvas2DRenderer,
  createDefaultProject,
  createDefaultTransform,
  createDefaultStyle,
  evaluateTransform,
  Mat3,
  vec2,
  LayerDefinition,
  PathCommand,
  TextLayout,
  StyleDefinition,
  EvaluatedGlyphTransform,
} from '../src/index';

describe('Adversarial Compatibility & Type Contract Test Suite — Challenger 2 (S2-M1)', () => {
  let spy: CanvasSpy;

  beforeEach(() => {
    spy = new CanvasSpy();
  });

  // ==========================================================================
  // 1. Backward Compatibility of Transform Evaluation & Layer Extensions
  // ==========================================================================
  describe('1. Transform Evaluation & Model Extensions Compatibility', () => {
    it('evaluates transforms identically whether parentId and text are defined or omitted', () => {
      const transform = createDefaultTransform({
        position: vec2(250, 180),
        scale: vec2(1.5, 0.8),
        rotation: Math.PI / 4,
        pivot: vec2(50, 50),
      });

      const baseLayer: LayerDefinition = {
        id: 'layer-base',
        name: 'Base Layer',
        type: 'shape',
        startFrame: 0,
        endFrame: 100,
        visible: true,
        transform,
        shape: { type: 'rectangle', width: 100, height: 100 },
        style: createDefaultStyle(),
      };

      const extendedLayer: LayerDefinition = {
        ...baseLayer,
        id: 'layer-extended',
        parentId: 'parent-alpha',
        text: {
          text: 'Extended',
          fontFamily: 'Inter',
          fontSize: 24,
          tracking: 1.5,
          leading: 1.2,
          align: 'center',
        },
      };

      const resolvedBase = evaluateTransform(baseLayer.transform, 30);
      const resolvedExtended = evaluateTransform(extendedLayer.transform, 30);

      expect(resolvedBase.position.x).toBe(resolvedExtended.position.x);
      expect(resolvedBase.position.y).toBe(resolvedExtended.position.y);
      expect(resolvedBase.scale.x).toBe(resolvedExtended.scale.x);
      expect(resolvedBase.scale.y).toBe(resolvedExtended.scale.y);
      expect(resolvedBase.rotation).toBe(resolvedExtended.rotation);
      expect(resolvedBase.opacity).toBe(resolvedExtended.opacity);
      expect(resolvedBase.matrix.equals(resolvedExtended.matrix)).toBe(true);
    });

    it('handles projects with arbitrary parentId relationships without throwing or stalling', () => {
      const project = createDefaultProject();

      // Setup cyclic and invalid parentId configurations
      project.layers[0].parentId = 'layer-nonexistent-999';
      project.layers[1].parentId = project.layers[2].id;
      project.layers[2].parentId = project.layers[1].id; // Direct cycle

      expect(() => {
        spy.renderProjectAtFrame(project, 0);
      }).not.toThrow();

      // All 3 layers must still be processed and rendered at baseline
      expect(spy.countCalls('clear')).toBe(1);
      expect(spy.countCalls('drawCircle')).toBe(1);
      expect(spy.countCalls('drawStar')).toBe(1);
      expect(spy.countCalls('drawRectangle')).toBe(1);
    });
  });

  // ==========================================================================
  // 2. Extended Style Properties (miterLimit, dashArray, dashOffset)
  // ==========================================================================
  describe('2. Extended Style Properties Propagation', () => {
    it('captures miterLimit, dashArray, and dashOffset accurately in CanvasSpy', () => {
      const style: StyleDefinition = {
        fill: '#ffffff',
        stroke: '#ff0055',
        strokeWidth: 4,
        lineCap: 'round',
        lineJoin: 'miter',
        miterLimit: 8.5,
        dashArray: [10, 5, 2, 5],
        dashOffset: 3,
      };

      spy.drawRectangle(0, 0, 100, 100, style, 4);

      const call = spy.getLastCall('drawRectangle');
      expect(call).toBeDefined();
      expect(call?.args.style.miterLimit).toBe(8.5);
      expect(call?.args.style.dashArray).toEqual([10, 5, 2, 5]);
      expect(call?.args.style.dashOffset).toBe(3);
      expect(call?.args.style.lineCap).toBe('round');
      expect(call?.args.style.lineJoin).toBe('miter');
    });

    it('Canvas2DRenderer sets line dash and miter limit on context with fallbacks', () => {
      const setLineDashSpy = vi.fn();
      let assignedMiterLimit = 0;
      let assignedDashOffset = 0;

      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        rect: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        setLineDash: setLineDashSpy,
        get miterLimit() {
          return assignedMiterLimit;
        },
        set miterLimit(val: number) {
          assignedMiterLimit = val;
        },
        get lineDashOffset() {
          return assignedDashOffset;
        },
        set lineDashOffset(val: number) {
          assignedDashOffset = val;
        },
        lineWidth: 1,
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);
      const style: StyleDefinition = {
        fill: null,
        stroke: '#00ffff',
        strokeWidth: 2,
        miterLimit: 5,
        dashArray: [12, 6],
        dashOffset: 4,
      };

      renderer.drawRectangle(0, 0, 50, 50, style);

      expect(setLineDashSpy).toHaveBeenCalledWith([12, 6]);
      expect(assignedMiterLimit).toBe(5);
      expect(assignedDashOffset).toBe(4);
    });

    it('Canvas2DRenderer safely executes when context lacks setLineDash', () => {
      const mockCtxNoDash = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        rect: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        // setLineDash is undefined (legacy/restricted canvas)
        lineWidth: 1,
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtxNoDash, 800, 600);
      const style: StyleDefinition = {
        fill: '#ff0000',
        stroke: null,
        strokeWidth: 0,
        dashArray: [5, 5],
      };

      expect(() => {
        renderer.drawRectangle(0, 0, 100, 100, style);
      }).not.toThrow();
    });
  });

  // ==========================================================================
  // 3. PathShapeDefinition & drawPath Robustness
  // ==========================================================================
  describe('3. PathShapeDefinition & drawPath Subsystem', () => {
    it('records drawPath in CanvasSpy with cloned commands and style', () => {
      const commands: PathCommand[] = [
        { type: 'M', points: [vec2(0, 0)] },
        { type: 'L', points: [vec2(100, 0)] },
        { type: 'Q', points: [vec2(150, 50), vec2(100, 100)] },
        { type: 'C', points: [vec2(80, 120), vec2(40, 120), vec2(0, 100)] },
        { type: 'Z', points: [] },
      ];

      const style = createDefaultStyle({ fill: '#ff5500', stroke: '#ffffff', strokeWidth: 2 });
      spy.drawPath(commands, style);

      expect(spy.countCalls('drawPath')).toBe(1);
      const call = spy.getLastCall('drawPath')!;
      expect(call.args.commands).toHaveLength(5);
      expect(call.args.commands[0].type).toBe('M');
      expect(call.args.commands[1].type).toBe('L');
      expect(call.args.commands[2].type).toBe('Q');
      expect(call.args.commands[3].type).toBe('C');
      expect(call.args.commands[4].type).toBe('Z');

      // Assert cloning: caller array mutation does not corrupt recorded args
      commands.push({ type: 'L', points: [vec2(999, 999)] });
      expect(call.args.commands).toHaveLength(5);
    });

    it('CanvasSpy dispatches path shape correctly in renderLayer', () => {
      const commands: PathCommand[] = [
        { type: 'M', points: [vec2(10, 10)] },
        { type: 'L', points: [vec2(50, 50)] },
        { type: 'Z', points: [] },
      ];

      const pathLayer: LayerDefinition = {
        id: 'layer-vector-path',
        name: 'Vector Path Layer',
        type: 'shape',
        startFrame: 0,
        endFrame: 60,
        visible: true,
        transform: createDefaultTransform({ position: vec2(300, 200) }),
        shape: {
          type: 'path',
          commands,
          closed: true,
        },
        style: createDefaultStyle({ stroke: '#00ff88', strokeWidth: 3 }),
      };

      spy.renderLayer(pathLayer, 0);

      expect(spy.countCalls('drawPath')).toBe(1);
      const call = spy.getLastCall('drawPath')!;
      expect(call.matrix.e).toBe(300);
      expect(call.matrix.f).toBe(200);
      expect(call.args.commands).toHaveLength(3);
    });

    it('Canvas2DRenderer.drawPath correctly calls canvas context path primitives', () => {
      const moveToSpy = vi.fn();
      const lineToSpy = vi.fn();
      const bezierCurveToSpy = vi.fn();
      const quadraticCurveToSpy = vi.fn();
      const closePathSpy = vi.fn();

      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        closePath: closePathSpy,
        moveTo: moveToSpy,
        lineTo: lineToSpy,
        bezierCurveTo: bezierCurveToSpy,
        quadraticCurveTo: quadraticCurveToSpy,
        fill: vi.fn(),
        stroke: vi.fn(),
        lineWidth: 1,
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);

      const commands: PathCommand[] = [
        { type: 'M', points: [vec2(10, 20)] },
        { type: 'L', points: [vec2(30, 40)] },
        { type: 'Q', points: [vec2(50, 60), vec2(70, 80)] },
        { type: 'C', points: [vec2(90, 100), vec2(110, 120), vec2(130, 140)] },
        { type: 'Z', points: [] },
      ];

      renderer.drawPath(commands, createDefaultStyle({ fill: '#fff' }));

      expect(moveToSpy).toHaveBeenCalledWith(10, 20);
      expect(lineToSpy).toHaveBeenCalledWith(30, 40);
      expect(quadraticCurveToSpy).toHaveBeenCalledWith(50, 60, 70, 80);
      expect(bezierCurveToSpy).toHaveBeenCalledWith(90, 100, 110, 120, 130, 140);
      expect(closePathSpy).toHaveBeenCalledTimes(1);
    });

    it('Canvas2DRenderer.drawPath gracefully survives empty and malformed commands', () => {
      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        bezierCurveTo: vi.fn(),
        quadraticCurveTo: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        lineWidth: 1,
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);
      const style = createDefaultStyle();

      // Empty commands array
      expect(() => renderer.drawPath([], style)).not.toThrow();

      // Malformed commands with missing/empty points arrays
      const malformed: PathCommand[] = [
        { type: 'M', points: [] }, // Missing point
        { type: 'L', points: [] }, // Missing point
        { type: 'Q', points: [vec2(10, 10)] }, // Needs 2 points, only 1 provided
        { type: 'C', points: [vec2(10, 10), vec2(20, 20)] }, // Needs 3 points, only 2 provided
        { type: 'UNKNOWN' as any, points: [vec2(0, 0)] }, // Unknown type
      ];

      expect(() => renderer.drawPath(malformed, style)).not.toThrow();
    });
  });

  // ==========================================================================
  // 4. TextDefinition, TextLayout & drawText Robustness
  // ==========================================================================
  describe('4. Typography & drawText Subsystem', () => {
    it('records drawText in CanvasSpy with layout and cloned style', () => {
      const layout: TextLayout = {
        lines: ['HELLO', 'WORLD'],
        glyphs: [
          {
            char: 'H',
            index: 0,
            lineIndex: 0,
            basePosition: vec2(0, 0),
            matrix: Mat3.identity(),
            opacity: 1,
          },
          {
            char: 'E',
            index: 1,
            lineIndex: 0,
            basePosition: vec2(20, 0),
            matrix: Mat3.identity(),
            opacity: 0.8,
          },
        ],
        width: 120,
        height: 60,
        bounds: { min: vec2(0, 0), max: vec2(120, 60) },
      };

      const style = createDefaultStyle({ fill: '#ffffff', stroke: '#000000', strokeWidth: 1 });
      spy.drawText(layout, style);

      expect(spy.countCalls('drawText')).toBe(1);
      const call = spy.getLastCall('drawText')!;
      expect(call.args.layout.glyphs).toHaveLength(2);
      expect(call.args.style.fill).toBe('#ffffff');
    });

    it('Canvas2DRenderer.drawText performs per-glyph transform, opacity, fill, and stroke', () => {
      const fillTextSpy = vi.fn();
      const strokeTextSpy = vi.fn();
      const transformSpy = vi.fn();
      const saveSpy = vi.fn();
      const restoreSpy = vi.fn();

      const mockCtx = {
        save: saveSpy,
        restore: restoreSpy,
        transform: transformSpy,
        fillText: fillTextSpy,
        strokeText: strokeTextSpy,
        globalAlpha: 1.0,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);

      const glyphMatrix = Mat3.translation(10, 5);
      const glyphs: EvaluatedGlyphTransform[] = [
        {
          char: 'A',
          index: 0,
          lineIndex: 0,
          basePosition: vec2(100, 150),
          matrix: glyphMatrix,
          opacity: 0.75,
        },
      ];

      const layout: TextLayout = {
        lines: ['A'],
        glyphs,
        width: 20,
        height: 24,
        bounds: { min: vec2(100, 150), max: vec2(120, 174) },
      };

      const style: StyleDefinition = {
        fill: '#ffff00',
        stroke: '#ff0000',
        strokeWidth: 2,
        lineCap: 'square',
        lineJoin: 'bevel',
        miterLimit: 4,
      };

      renderer.drawText(layout, style);

      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(restoreSpy).toHaveBeenCalledTimes(1);
      expect(transformSpy).toHaveBeenCalledWith(
        glyphMatrix.a,
        glyphMatrix.b,
        glyphMatrix.c,
        glyphMatrix.d,
        glyphMatrix.e,
        glyphMatrix.f
      );
      expect(fillTextSpy).toHaveBeenCalledWith('A', 100, 150);
      expect(strokeTextSpy).toHaveBeenCalledWith('A', 100, 150);
    });

    it('Canvas2DRenderer.drawText skips fill/stroke when disabled and handles empty glyphs', () => {
      const fillTextSpy = vi.fn();
      const strokeTextSpy = vi.fn();

      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        transform: vi.fn(),
        fillText: fillTextSpy,
        strokeText: strokeTextSpy,
        globalAlpha: 1.0,
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);

      // 1. Empty layout
      const emptyLayout: TextLayout = {
        lines: [],
        glyphs: [],
        width: 0,
        height: 0,
        bounds: { min: vec2(0, 0), max: vec2(0, 0) },
      };

      expect(() => {
        renderer.drawText(emptyLayout, createDefaultStyle());
      }).not.toThrow();
      expect(fillTextSpy).not.toHaveBeenCalled();
      expect(strokeTextSpy).not.toHaveBeenCalled();

      // 2. StrokeWidth = 0 and fill = null
      const glyphs: EvaluatedGlyphTransform[] = [
        {
          char: 'Z',
          index: 0,
          lineIndex: 0,
          basePosition: vec2(0, 0),
          matrix: Mat3.identity(),
          opacity: 1,
        },
      ];

      const singleLayout: TextLayout = {
        lines: ['Z'],
        glyphs,
        width: 10,
        height: 10,
        bounds: { min: vec2(0, 0), max: vec2(10, 10) },
      };

      renderer.drawText(singleLayout, {
        fill: null,
        stroke: '#ffffff',
        strokeWidth: 0, // strokeWidth is 0 -> do not stroke
      });

      expect(fillTextSpy).not.toHaveBeenCalled();
      expect(strokeTextSpy).not.toHaveBeenCalled();
    });

    it('Canvas2DRenderer.drawText bounds glyph opacity strictly within [0, 1]', () => {
      let alphaRecorded = 1.0;
      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        transform: vi.fn(),
        fillText: vi.fn(),
        get globalAlpha() {
          return alphaRecorded;
        },
        set globalAlpha(v: number) {
          alphaRecorded = v;
        },
      } as unknown as CanvasRenderingContext2D;

      const renderer = new Canvas2DRenderer(mockCtx, 800, 600);

      const glyphs: EvaluatedGlyphTransform[] = [
        {
          char: 'X',
          index: 0,
          lineIndex: 0,
          basePosition: vec2(0, 0),
          matrix: Mat3.identity(),
          opacity: 999, // Extreme positive
        },
        {
          char: 'Y',
          index: 1,
          lineIndex: 0,
          basePosition: vec2(0, 0),
          matrix: Mat3.identity(),
          opacity: -50, // Extreme negative
        },
      ];

      const layout: TextLayout = {
        lines: ['XY'],
        glyphs,
        width: 20,
        height: 10,
        bounds: { min: vec2(0, 0), max: vec2(20, 10) },
      };

      renderer.drawText(layout, { fill: '#fff', stroke: null, strokeWidth: 0 });

      // After rendering X (opacity 999), globalAlpha must have clamped to <= 1.0
      // After rendering Y (opacity -50), globalAlpha must have clamped to >= 0.0
      expect(alphaRecorded).toBeGreaterThanOrEqual(0.0);
      expect(alphaRecorded).toBeLessThanOrEqual(1.0);
    });
  });

  // ==========================================================================
  // 5. CanvasSpy State Machine Invariants Under Hostile Conditions
  // ==========================================================================
  describe('5. CanvasSpy State Machine Invariants', () => {
    it('survives excess restore() calls without throwing and restores identity matrix', () => {
      expect(spy.currentMatrix.equals(Mat3.identity())).toBe(true);
      expect(spy.currentOpacity).toBe(1.0);

      // Excess restore calls past empty stack
      spy.restore();
      spy.restore();
      spy.restore();

      expect(spy.currentMatrix.equals(Mat3.identity())).toBe(true);
      expect(spy.currentOpacity).toBe(1.0);
      expect(spy.countCalls('restore')).toBe(3);
    });

    it('clamps currentOpacity within [0, 1] on non-standard inputs', () => {
      spy.setOpacity(2.5);
      expect(spy.currentOpacity).toBe(1.0);

      spy.setOpacity(-1.0);
      expect(spy.currentOpacity).toBe(0.0);

      spy.setOpacity(0.42);
      expect(spy.currentOpacity).toBe(0.42);
    });

    it('reset() cleanly clears call history and restores identity transform', () => {
      spy.save();
      spy.applyTransform(Mat3.translation(500, 200));
      spy.setOpacity(0.3);
      spy.drawRectangle(0, 0, 50, 50, createDefaultStyle());

      expect(spy.calls.length).toBeGreaterThan(0);
      expect(spy.currentOpacity).toBe(0.3);

      spy.reset();

      expect(spy.calls).toHaveLength(0);
      expect(spy.currentOpacity).toBe(1.0);
      expect(spy.currentMatrix.equals(Mat3.identity())).toBe(true);
    });
  });
});
